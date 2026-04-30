from flask import Flask, jsonify, request, send_from_directory, send_file
from flask_cors import CORS
import pandas as pd
import numpy as np
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from data_processor import DataProcessor
from ml_models import WeatherMLModels

app = Flask(__name__, static_folder=None)
CORS(app)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(BASE_DIR, 'frontend')

# NaN-safe jsonify helper
def safe_jsonify(data):
    """Convert data to JSON, replacing NaN/Inf with None"""
    import json, math
    def clean(obj):
        if isinstance(obj, float):
            return None if (math.isnan(obj) or math.isinf(obj)) else obj
        if isinstance(obj, dict):
            return {k: clean(v) for k, v in obj.items()}
        if isinstance(obj, list):
            return [clean(i) for i in obj]
        return obj
    cleaned = clean(data)
    return app.response_class(
        response=json.dumps(cleaned),
        status=200,
        mimetype='application/json'
    )



# Initialize processors
processor = DataProcessor(BASE_DIR)
ml = WeatherMLModels(BASE_DIR)

# ---- Serve Frontend ----
@app.route('/')
@app.route('/index.html')
def index():
    return send_file(os.path.join(FRONTEND_DIR, 'index.html'))

@app.route('/state.html')
def state_page():
    return send_file(os.path.join(FRONTEND_DIR, 'state.html'))

@app.route('/css/<path:filename>')
def serve_css(filename):
    return send_from_directory(os.path.join(FRONTEND_DIR, 'css'), filename)

@app.route('/js/<path:filename>')
def serve_js(filename):
    return send_from_directory(os.path.join(FRONTEND_DIR, 'js'), filename)


@app.route('/api/states', methods=['GET'])
def get_states():
    """Return list of all states with summary AQI data"""
    try:
        states = processor.get_all_states_summary()
        return safe_jsonify({"success": True, "data": states})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/state/<state_name>', methods=['GET'])
def get_state(state_name):
    """Return full state data including AQI, pollutants, predictions"""
    try:
        state_data = processor.get_state_data(state_name)
        if not state_data:
            return jsonify({"success": False, "error": "State not found"}), 404
        
        # Get ML predictions
        temp_forecast = ml.predict_temperature(state_name, state_data)
        rain_pred = ml.predict_rain(state_name, state_data)
        severity = ml.compute_severity(state_data, rain_pred)
        
        state_data['temperature_forecast'] = temp_forecast
        state_data['rain_prediction'] = rain_pred
        state_data['severity'] = severity
        
        return safe_jsonify({"success": True, "data": state_data})
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/locate', methods=['GET'])
def locate_state():
    """Map lat/lon to nearest Indian state"""
    try:
        lat = float(request.args.get('lat', 0))
        lon = float(request.args.get('lon', 0))
        state = processor.find_nearest_state(lat, lon)
        return jsonify({"success": True, "state": state})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == '__main__':
    print("[OK] Weather Risk Prediction API starting on http://localhost:5000")
    app.run(debug=True, port=5000, host='0.0.0.0')
