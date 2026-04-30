import pandas as pd
import numpy as np
import os
import re

# Mapping CSV files to states
CSV_STATION_MAP = {
    'Karnataka': 'Bangalore_1990_2022_BangaloreCity.csv',
    'TamilNadu': 'Chennai_1990_2022_Madras.csv',
    'Delhi': 'Delhi_NCR_1990_2022_Safdarjung.csv',
    'Uttar_Pradesh': 'Lucknow_1990_2022.csv',
    'Maharashtra': 'Mumbai_1990_2022_Santacruz.csv',
    'Rajasthan': 'Rajasthan_1990_2022_Jodhpur.csv',
    'Odisha': 'weather_Bhubhneshwar_1990_2022.csv',
}

# State lat/lon centroids for geolocation matching
STATE_COORDS = {
    'Andhra_Pradesh': (15.9, 79.7),
    'Arunachal_Pradesh': (28.2, 94.7),
    'Assam': (26.2, 92.9),
    'Bihar': (25.1, 85.3),
    'Chandigarh': (30.7, 76.8),
    'Chhattisgarh': (21.3, 81.6),
    'Delhi': (28.6, 77.2),
    'Gujarat': (22.3, 72.1),
    'Haryana': (29.1, 76.1),
    'Himachal Pradesh': (31.1, 77.2),
    'Jammu_and_Kashmir': (34.1, 74.8),
    'Jharkhand': (23.6, 85.3),
    'Karnataka': (15.3, 75.7),
    'Kerala': (10.5, 76.2),
    'Madhya Pradesh': (23.5, 77.5),
    'Maharashtra': (19.7, 75.7),
    'Meghalaya': (25.5, 91.4),
    'Mizoram': (23.2, 92.9),
    'Odisha': (20.9, 85.1),
    'Puducherry': (11.9, 79.8),
    'Punjab': (31.1, 75.3),
    'Rajasthan': (27.0, 74.2),
    'Sikkim': (27.5, 88.5),
    'TamilNadu': (11.1, 78.7),
    'Telangana': (17.4, 78.5),
    'Uttar_Pradesh': (26.8, 80.9),
    'Uttarakhand': (30.1, 79.3),
    'West_Bengal': (22.9, 87.9),
    'Andaman and Nicobar': (11.7, 92.7),
}

class DataProcessor:
    def __init__(self, base_dir):
        self.base_dir = base_dir
        self._aqi_cache = None
        self._weather_cache = {}
        self._load_data()

    def _load_data(self):
        """Load and cache all CSV data"""
        aqi_path = os.path.join(self.base_dir, 'realtimeairqualityindex.csv')
        try:
            self._aqi_df = pd.read_csv(aqi_path)
            # Clean numeric columns
            for col in ['pollutant_min', 'pollutant_max', 'pollutant_avg', 'latitude', 'longitude']:
                self._aqi_df[col] = pd.to_numeric(self._aqi_df[col].astype(str).str.strip(), errors='coerce')
        except Exception as e:
            print(f"Error loading AQI CSV: {e}")
            self._aqi_df = pd.DataFrame()

        # Load weather CSVs
        for state, fname in CSV_STATION_MAP.items():
            fpath = os.path.join(self.base_dir, fname)
            try:
                df = pd.read_csv(fpath)
                # Parse dates — try ISO first, then dayfirst
                try:
                    df['time'] = pd.to_datetime(df['time'], format='%Y-%m-%d', errors='coerce')
                    if df['time'].isna().all():
                        df['time'] = pd.to_datetime(df['time'], dayfirst=True, errors='coerce')
                except Exception:
                    df['time'] = pd.to_datetime(df['time'], errors='coerce')
                for col in ['tavg', 'tmin', 'tmax', 'prcp']:
                    if col in df.columns:
                        df[col] = pd.to_numeric(df[col], errors='coerce')
                self._weather_cache[state] = df
            except Exception as e:
                print(f"Error loading {fname}: {e}")

    def get_all_states_summary(self):
        """Return summary for all states"""
        states = sorted(self._aqi_df['state'].dropna().unique().tolist())
        result = []
        for state in states:
            summary = self._compute_state_summary(state)
            if summary:
                result.append(summary)
        return result

    def _compute_state_summary(self, state):
        """Compute per-state AQI summary"""
        df = self._aqi_df[self._aqi_df['state'] == state]
        if df.empty:
            return None

        pollutants = {}
        for pollutant in ['PM2.5', 'PM10', 'CO', 'NO2', 'SO2', 'NH3', 'OZONE']:
            sub = df[df['pollutant_id'] == pollutant]['pollutant_avg'].dropna()
            if not sub.empty:
                pollutants[pollutant] = round(float(sub.mean()), 1)

        aqi = self._compute_aqi(pollutants)
        current_temp = self._get_current_temp(state)

        return {
            'state': state,
            'display_name': state.replace('_', ' '),
            'aqi': aqi,
            'aqi_category': self._aqi_category(aqi),
            'pollutants': pollutants,
            'temperature': current_temp,
            'cities': df['city'].dropna().unique().tolist()[:5],
        }

    def get_state_data(self, state_name):
        """Get full data for a specific state"""
        # Fuzzy match state name
        matched = self._match_state(state_name)
        if not matched:
            return None

        summary = self._compute_state_summary(matched)
        if not summary:
            return None

        # Add historical temperature trend from CSV if available
        history = self._get_temp_history(matched)
        summary['temp_history'] = history
        summary['matched_state'] = matched
        summary['has_csv_data'] = matched in CSV_STATION_MAP

        # Add cities with coords
        df = self._aqi_df[self._aqi_df['state'] == matched]
        cities = df[['city', 'latitude', 'longitude']].drop_duplicates('city').head(5)
        summary['city_coords'] = cities.to_dict('records')

        return summary

    def _match_state(self, name):
        """Fuzzy match a state name"""
        name_clean = name.strip().lower().replace(' ', '_')
        for state in self._aqi_df['state'].dropna().unique():
            if state.lower().replace(' ', '_') == name_clean:
                return state
        # Partial match
        for state in self._aqi_df['state'].dropna().unique():
            if name_clean in state.lower().replace(' ', '_'):
                return state
        return None

    def _get_current_temp(self, state):
        """Get current temperature for a state"""
        if state in self._weather_cache:
            df = self._weather_cache[state]
            valid = df['tavg'].dropna()
            if not valid.empty:
                # Get most recent available
                recent = df.dropna(subset=['tavg']).tail(30)['tavg']
                return round(float(recent.mean()), 1)
        # Generate realistic temperature based on state lat
        return self._synthetic_temp(state)

    def _synthetic_temp(self, state):
        """Generate a realistic temperature for states without CSV data"""
        lat, _ = STATE_COORDS.get(state, (20.0, 78.0))
        # India latitude range ~8 to 37 deg N
        # April temperature model: warmer in north plains, cooler in south
        base = 38 - (lat - 8) * 0.3  # hot april
        np.random.seed(hash(state) % 1000)
        noise = np.random.uniform(-2, 2)
        return round(base + noise, 1)

    def _get_temp_history(self, state):
        """Return last 30 days avg temperature data for a state"""
        if state in self._weather_cache:
            df = self._weather_cache[state].copy()
            df = df.dropna(subset=['tavg'])
            # Get last 30 valid records
            recent = df.tail(30)[['time', 'tavg', 'tmin', 'tmax', 'prcp']].copy()
            recent['time'] = recent['time'].astype(str)
            return recent.to_dict('records')
        else:
            # Generate synthetic 30-day history
            return self._synthetic_history(state)

    def _synthetic_history(self, state):
        """Generate synthetic 30-day temperature history"""
        base_temp = self._synthetic_temp(state)
        np.random.seed(hash(state) % 1000 + 42)
        records = []
        for i in range(30):
            variation = np.random.uniform(-3, 3)
            tavg = round(base_temp + variation, 1)
            tmin = round(tavg - np.random.uniform(3, 6), 1)
            tmax = round(tavg + np.random.uniform(3, 6), 1)
            prcp = round(max(0, np.random.normal(0, 2)), 1)
            import datetime
            d = (datetime.date.today() - datetime.timedelta(days=29 - i)).isoformat()
            records.append({'time': d, 'tavg': tavg, 'tmin': tmin, 'tmax': tmax, 'prcp': prcp})
        return records

    def _compute_aqi(self, pollutants):
        """Compute composite AQI score (0-500 India scale)"""
        # Simplified: use PM2.5 dominant, fallback to PM10
        if 'PM2.5' in pollutants:
            pm25 = pollutants['PM2.5']
            # India AQI breakpoints for PM2.5
            if pm25 <= 30: return round(pm25 * 50 / 30)
            elif pm25 <= 60: return round(50 + (pm25 - 30) * 50 / 30)
            elif pm25 <= 90: return round(100 + (pm25 - 60) * 100 / 30)
            elif pm25 <= 120: return round(200 + (pm25 - 90) * 100 / 30)
            elif pm25 <= 250: return round(300 + (pm25 - 120) * 100 / 130)
            else: return 400
        elif 'PM10' in pollutants:
            pm10 = pollutants['PM10']
            if pm10 <= 50: return round(pm10 * 50 / 50)
            elif pm10 <= 100: return round(50 + (pm10 - 50) * 50 / 50)
            elif pm10 <= 250: return round(100 + (pm10 - 100) * 100 / 150)
            elif pm10 <= 350: return round(200 + (pm10 - 250) * 100 / 100)
            else: return 300
        # Fallback: use NO2
        elif 'NO2' in pollutants:
            no2 = pollutants['NO2']
            return min(400, round(no2 * 2))
        return 50  # default safe

    def _aqi_category(self, aqi):
        if aqi <= 50: return {'label': 'Good', 'color': '#4ade80', 'who': 'Safe'}
        elif aqi <= 100: return {'label': 'Satisfactory', 'color': '#a3e635', 'who': 'Acceptable'}
        elif aqi <= 200: return {'label': 'Moderate', 'color': '#fbbf24', 'who': 'Sensitive groups at risk'}
        elif aqi <= 300: return {'label': 'Poor', 'color': '#fb923c', 'who': 'Everyone affected'}
        elif aqi <= 400: return {'label': 'Very Poor', 'color': '#f87171', 'who': 'Health emergency'}
        else: return {'label': 'Severe', 'color': '#dc2626', 'who': 'Hazardous'}

    def find_nearest_state(self, lat, lon):
        """Find the nearest state to given lat/lon"""
        min_dist = float('inf')
        nearest = 'Delhi'
        for state, (slat, slon) in STATE_COORDS.items():
            dist = ((lat - slat) ** 2 + (lon - slon) ** 2) ** 0.5
            if dist < min_dist:
                min_dist = dist
                nearest = state
        # Map to actual AQI states
        return self._match_state(nearest) or 'Delhi'
