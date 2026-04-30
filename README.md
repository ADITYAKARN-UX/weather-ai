🌦️ WeatherRisk India — AI Weather Intelligence System

A full-stack AI-powered weather risk prediction platform combining AQI analysis, ML forecasting, and real-time insights across Indian states.

🚀 Overview

WeatherRisk India is an advanced weather intelligence system that goes beyond basic forecasts by integrating:

🌫️ Air Quality Index (AQI) analysis
🌡️ Machine Learning-based temperature forecasting
🌧️ Rain prediction using classification models
⚡ Unified Severity Index for real-world risk assessment

This project transforms raw environmental data into actionable insights, helping users understand weather risks, not just weather conditions.

🧠 Key Features
📊 State-wise Dashboard
Real-time AQI + pollution breakdown
Temperature & weather insights
🤖 ML-Based Forecasting
Temperature prediction using Linear Regression
Rain prediction using Logistic Regression
⚡ Severity Index (0–100)
Combines AQI + Temperature + Rain probability
Categorized into Low / Moderate / High Risk
📍 Geo-location Support
Detects nearest state using latitude/longitude
📈 Historical + Real-Time Data
30+ years of weather data (1990–2022)
Real-time AQI dataset integration
🎨 Modern UI Dashboard
Interactive charts (Chart.js)
Glassmorphism + animated UI
🛠️ Tech Stack
🔹 Backend
Python
Flask API
Pandas, NumPy (data processing)
🔹 Machine Learning
Scikit-learn
Linear Regression (temperature forecasting)
Logistic Regression (rain prediction)
🔹 Frontend
HTML, CSS, JavaScript
Chart.js for data visualization
🔹 Data
Historical weather datasets (1990–2022)
CPCB AQI real-time data
⚙️ System Architecture
User → Frontend Dashboard → Flask API → Data Processor → ML Models → Predictions → UI
📂 Project Structure
weather-ai/
│── app.py                # Flask backend API
│── data_processor.py     # Data cleaning & AQI computation
│── ml_models.py          # ML training & predictions
│── *.csv                 # Historical weather datasets
│
├── frontend/
│   ├── index.html        # Main dashboard
│   ├── state.html        # Detailed state view
│   ├── css/
│   └── js/
🔬 How It Works
1. Data Processing
Loads AQI + weather datasets
Cleans and normalizes data
Computes pollutant averages
2. Machine Learning
Extracts features: month, day-of-year, lag values
Trains models per state
Generates:
72-hour temperature forecast
Rain probability
3. Risk Calculation
AQI normalized (0–500 → 0–100)
Temperature risk evaluation
Rain probability weighting

➡️ Final output: Severity Score (0–100)

▶️ Running the Project
# Clone repository
git clone https://github.com/ADITYAKARN-UX/weather-ai.git

# Navigate into project
cd weather-ai

# Install dependencies
pip install -r requirements.txt

# Run server
python app.py

👉 Open in browser:
http://localhost:5000

📊 API Endpoints
/api/states → Get all states summary
/api/state/<state> → Detailed state data + predictions
/api/locate?lat=..&lon=.. → Detect nearest state
🚀 Future Improvements
🔮 Deep Learning models (LSTM for time series)
🌍 Live weather API integration
📱 Mobile optimization
🗺️ Interactive map visualization
🔔 Smart alerts system
💡 Why This Project Stands Out

✔ Combines AI + Real Data + Visualization
✔ Not just weather → Risk Intelligence System
✔ Full-stack implementation
✔ Practical real-world use case
