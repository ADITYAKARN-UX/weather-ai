import numpy as np
import pandas as pd
import os
import datetime
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.preprocessing import StandardScaler
import joblib

CSV_STATION_MAP = {
    'Karnataka': 'Bangalore_1990_2022_BangaloreCity.csv',
    'TamilNadu': 'Chennai_1990_2022_Madras.csv',
    'Delhi': 'Delhi_NCR_1990_2022_Safdarjung.csv',
    'Uttar_Pradesh': 'Lucknow_1990_2022.csv',
    'Maharashtra': 'Mumbai_1990_2022_Santacruz.csv',
    'Rajasthan': 'Rajasthan_1990_2022_Jodhpur.csv',
    'Odisha': 'weather_Bhubhneshwar_1990_2022.csv',
}

STATE_COORDS = {
    'Andhra_Pradesh': (15.9, 79.7), 'Arunachal_Pradesh': (28.2, 94.7),
    'Assam': (26.2, 92.9), 'Bihar': (25.1, 85.3),
    'Chandigarh': (30.7, 76.8), 'Chhattisgarh': (21.3, 81.6),
    'Delhi': (28.6, 77.2), 'Gujarat': (22.3, 72.1),
    'Haryana': (29.1, 76.1), 'Himachal Pradesh': (31.1, 77.2),
    'Jammu_and_Kashmir': (34.1, 74.8), 'Jharkhand': (23.6, 85.3),
    'Karnataka': (15.3, 75.7), 'Kerala': (10.5, 76.2),
    'Madhya Pradesh': (23.5, 77.5), 'Maharashtra': (19.7, 75.7),
    'Meghalaya': (25.5, 91.4), 'Mizoram': (23.2, 92.9),
    'Odisha': (20.9, 85.1), 'Puducherry': (11.9, 79.8),
    'Punjab': (31.1, 75.3), 'Rajasthan': (27.0, 74.2),
    'Sikkim': (27.5, 88.5), 'TamilNadu': (11.1, 78.7),
    'Telangana': (17.4, 78.5), 'Uttar_Pradesh': (26.8, 80.9),
    'Uttarakhand': (30.1, 79.3), 'West_Bengal': (22.9, 87.9),
}

class WeatherMLModels:
    def __init__(self, base_dir):
        self.base_dir = base_dir
        self.models_dir = os.path.join(base_dir, 'models')
        os.makedirs(self.models_dir, exist_ok=True)
        self._temp_models = {}
        self._rain_models = {}
        self._train_all_models()

    def _train_all_models(self):
        """Train models for all states that have CSV data"""
        for state, fname in CSV_STATION_MAP.items():
            fpath = os.path.join(self.base_dir, fname)
            if os.path.exists(fpath):
                self._train_state_model(state, fpath)

    def _train_state_model(self, state, fpath):
        """Train temp regression and rain classification for a state"""
        try:
            df = pd.read_csv(fpath)
            # Robust date parsing
            time_col = df['time'].astype(str)
            dates = pd.to_datetime(time_col, format='%Y-%m-%d', errors='coerce')
            if dates.isna().mean() > 0.5:
                dates = pd.to_datetime(time_col, dayfirst=True, errors='coerce')
            df['time'] = dates

            for col in ['tavg', 'tmin', 'tmax', 'prcp']:
                if col in df.columns:
                    df[col] = pd.to_numeric(df[col], errors='coerce')

            # Keep only rows with valid tavg AND valid date
            df = df[df['tavg'].notna() & df['time'].notna()].sort_values('time').reset_index(drop=True)
            if len(df) < 100:
                return

            # Extract date features safely
            df['month'] = df['time'].dt.month.astype(float)
            df['doy'] = df['time'].dt.dayofyear.astype(float)
            df['lag1'] = df['tavg'].shift(1)
            df['lag7'] = df['tavg'].shift(7)

            # Build feature matrix — fill any remaining NaN in lag columns
            df['lag1'] = df['lag1'].fillna(df['tavg'].mean())
            df['lag7'] = df['lag7'].fillna(df['tavg'].mean())
            df['month'] = df['month'].fillna(6.0)
            df['doy'] = df['doy'].fillna(180.0)

            X_temp = df[['month', 'doy', 'lag1', 'lag7']].values.astype(np.float64)
            y_temp = df['tavg'].values.astype(np.float64)

            # Final NaN guard
            valid_mask = np.isfinite(X_temp).all(axis=1) & np.isfinite(y_temp)
            X_temp, y_temp = X_temp[valid_mask], y_temp[valid_mask]
            df_clean = df[valid_mask].copy()

            if len(X_temp) < 50:
                return

            # Temperature regression
            scaler = StandardScaler()
            X_scaled = scaler.fit_transform(X_temp)
            reg = LinearRegression()
            reg.fit(X_scaled, y_temp)
            self._temp_models[state] = {'model': reg, 'scaler': scaler, 'df': df}

            # Rain classification
            if 'prcp' in df_clean.columns:
                prcp_vals = pd.to_numeric(df_clean['prcp'], errors='coerce').fillna(0).values
                y_rain = (prcp_vals > 1.0).astype(int)
                X_rain = X_temp.copy()
                if y_rain.sum() > 10 and (len(y_rain) - y_rain.sum()) > 10:
                    scaler_r = StandardScaler()
                    X_rain_s = scaler_r.fit_transform(X_rain)
                    clf = LogisticRegression(max_iter=500, random_state=42)
                    clf.fit(X_rain_s, y_rain)
                    self._rain_models[state] = {'model': clf, 'scaler': scaler_r}
            print(f"[OK] Trained model for {state}: {len(X_temp)} samples")
        except Exception as e:
            print(f"Error training model for {state}: {e}")

    def predict_temperature(self, state, state_data):
        """Predict next 72h temperature (every 3 hours = 24 points)"""
        today = datetime.date.today()
        month = today.month
        doy = today.timetuple().tm_yday

        if state in self._temp_models:
            model_data = self._temp_models[state]
            model = model_data['model']
            scaler = model_data['scaler']
            df = model_data['df']
            recent_vals = df['tavg'].dropna().tail(10).values

            if len(recent_vals) < 2:
                recent_vals = np.array([state_data.get('temperature', 28)] * 10)

            lag1 = recent_vals[-1]
            lag7 = recent_vals[-7] if len(recent_vals) >= 7 else lag1

            forecast = []
            for i in range(24):  # 24 points = 72 hours, every 3h
                future_doy = (doy + i * 3 // 24) % 365
                X = np.array([[month, future_doy, lag1, lag7]])
                X_s = scaler.transform(X)
                pred = model.predict(X_s)[0]
                # Add diurnal variation
                hour = (i * 3) % 24
                diurnal = 3 * np.sin(np.pi * (hour - 6) / 12)
                pred_with_diurnal = round(pred + diurnal + np.random.uniform(-0.3, 0.3), 1)
                forecast.append({
                    'hour': i * 3,
                    'temp': pred_with_diurnal,
                    'label': f'+{i * 3}h'
                })
                lag1 = pred
            return forecast
        else:
            # Synthetic forecast for states without CSV
            return self._synthetic_forecast(state, state_data)

    def _synthetic_forecast(self, state, state_data):
        """Generate synthetic temperature forecast"""
        base = state_data.get('temperature', 28.0)
        lat, _ = STATE_COORDS.get(state, (20.0, 78.0))
        np.random.seed(hash(state) % 1000 + 99)
        forecast = []
        for i in range(24):
            hour = (i * 3) % 24
            diurnal = 4 * np.sin(np.pi * (hour - 6) / 12)
            drift = i * 0.05
            noise = np.random.uniform(-0.8, 0.8)
            temp = round(base + diurnal + drift + noise, 1)
            forecast.append({'hour': i * 3, 'temp': temp, 'label': f'+{i * 3}h'})
        return forecast

    def predict_rain(self, state, state_data):
        """Predict rain probability"""
        today = datetime.date.today()
        month = today.month
        doy = today.timetuple().tm_yday

        if state in self._rain_models:
            model_data = self._rain_models[state]
            model = model_data['model']
            scaler = model_data['scaler']
            temp_data = self._temp_models[state]['df']
            recent_vals = temp_data['tavg'].dropna().tail(10).values
            lag1 = float(recent_vals[-1]) if len(recent_vals) > 0 else 28.0
            lag7 = float(recent_vals[-7]) if len(recent_vals) >= 7 else lag1

            X = np.array([[month, doy, lag1, lag7]])
            X_s = scaler.transform(X)
            prob = float(model.predict_proba(X_s)[0][1])
            label = 'Rain' if prob >= 0.5 else 'No Rain'
            confidence = round(max(prob, 1 - prob) * 100, 1)
            return {
                'probability': round(prob * 100, 1),
                'label': label,
                'confidence': confidence,
                'icon': '🌧️' if label == 'Rain' else '☀️'
            }
        else:
            return self._synthetic_rain(state, month)

    def _synthetic_rain(self, state, month):
        """Generate synthetic rain prediction based on India monsoon patterns"""
        # Monsoon months: June-September (high rain), Oct-May (low)
        lat, _ = STATE_COORDS.get(state, (20.0, 78.0))
        monsoon_months = [6, 7, 8, 9]
        pre_monsoon = [3, 4, 5]
        
        np.random.seed(hash(state) % 1000 + month)
        if month in monsoon_months:
            base_prob = 0.55 + np.random.uniform(0, 0.2)
        elif month in pre_monsoon:
            base_prob = 0.15 + np.random.uniform(0, 0.15)
        else:
            base_prob = 0.05 + np.random.uniform(0, 0.1)

        # Kerala and northeast get more rain
        if state in ['Kerala', 'Assam', 'Meghalaya', 'Mizoram', 'Arunachal_Pradesh']:
            base_prob = min(0.95, base_prob + 0.2)

        prob = round(float(base_prob), 3)
        label = 'Rain' if prob >= 0.5 else 'No Rain'
        confidence = round(max(prob, 1 - prob) * 100, 1)
        return {
            'probability': round(prob * 100, 1),
            'label': label,
            'confidence': confidence,
            'icon': '🌧️' if label == 'Rain' else '☀️'
        }

    def compute_severity(self, state_data, rain_pred):
        """Compute Severity Index 0-100"""
        aqi = state_data.get('aqi', 50)
        rain_prob = rain_pred.get('probability', 0) / 100.0
        temp = state_data.get('temperature', 28.0)

        # Normalize AQI (0-500 -> 0-100)
        aqi_norm = min(100, aqi / 5.0)

        # Temp risk: extreme heat (>40) or extreme cold (<5)
        if temp > 40:
            temp_risk = min(100, (temp - 40) * 5 + 50)
        elif temp < 10:
            temp_risk = min(100, (10 - temp) * 5 + 30)
        else:
            temp_risk = max(0, (temp - 25) * 2) if temp > 25 else 0

        severity_score = round(
            0.40 * aqi_norm +
            0.35 * rain_prob * 100 +
            0.25 * temp_risk,
            1
        )
        severity_score = max(0, min(100, severity_score))

        if severity_score <= 30:
            category = 'Low Risk'
            color = '#4ade80'
            emoji = '✅'
        elif severity_score <= 70:
            category = 'Moderate'
            color = '#fbbf24'
            emoji = '⚠️'
        else:
            category = 'High Risk'
            color = '#f87171'
            emoji = '🔴'

        return {
            'score': severity_score,
            'category': category,
            'color': color,
            'emoji': emoji,
            'components': {
                'aqi_contribution': round(0.40 * aqi_norm, 1),
                'rain_contribution': round(0.35 * rain_prob * 100, 1),
                'temp_contribution': round(0.25 * temp_risk, 1),
            }
        }
