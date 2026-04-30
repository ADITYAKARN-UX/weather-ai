
const API = 'http://localhost:5000/api';

// Get state name from URL
const urlParams = new URLSearchParams(window.location.search);
const stateName = urlParams.get('state') || 'Delhi';

// Weather condition icons based on AQI
function getWeatherIcon(aqi, rain) {
  if (rain && rain.label === 'Rain') return '🌧️';
  if (aqi > 300) return '🌫️';
  if (aqi > 150) return '🌥️';
  return '🌤️';
}

// Create background particles
function createParticles() {
  const container = document.getElementById('bgParticles');
  const colors = ['#60a5fa', '#a78bfa', '#22d3ee'];
  for (let i = 0; i < 20; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 3 + 2;
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      width: ${size}px; height: ${size}px;
      background: ${colors[i % colors.length]};
      animation-duration: ${Math.random() * 20 + 15}s;
      animation-delay: ${Math.random() * 10}s;
    `;
    container.appendChild(p);
  }
}

function showLoader(msg) {
  document.getElementById('loaderSub').textContent = msg;
  document.getElementById('loadingOverlay').classList.remove('hidden');
}

function hideLoader() {
  document.getElementById('loadingOverlay').classList.add('hidden');
}

async function loadStateData() {
  showLoader('Fetching climate data...');

  try {
    // Animate loader steps
    const steps = [
      'Loading AQI data from CSV...',
      'Running ML temperature model...',
      'Classifying rain probability...',
      'Computing severity index...',
    ];
    let step = 0;
    const loaderInterval = setInterval(() => {
      if (step < steps.length) {
        document.getElementById('loaderSub').textContent = steps[step++];
      }
    }, 400);

    const res = await fetch(`${API}/state/${encodeURIComponent(stateName)}`);
    clearInterval(loaderInterval);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const result = await res.json();

    if (!result.success) throw new Error(result.error || 'Unknown error');

    renderDashboard(result.data);
    hideLoader();
  } catch (e) {
    hideLoader();
    renderError(e.message);
  }
}

function renderDashboard(data) {
  const state = data;
  const rain = state.rain_prediction || {};
  const severity = state.severity || {};
  const pollutants = state.pollutants || {};
  const cat = state.aqi_category || { label: 'N/A', color: '#94a3b8', who: 'Unknown' };
  const temp = state.temperature || 28;
  const aqi = state.aqi || 0;

  document.title = `${state.display_name} — WeatherRisk India`;

  // Update state header
  const weatherIcon = getWeatherIcon(aqi, rain);
  document.getElementById('stateBadge').textContent = weatherIcon;
  document.getElementById('stateName').textContent = state.display_name;
  document.getElementById('stateSubtitle').textContent =
    `${(state.cities || []).slice(0, 3).join(' · ')} · Real-time data`;
  document.getElementById('headerTemp').textContent = `${temp}°C`;

  const aqiBadge = document.getElementById('headerAqi');
  aqiBadge.textContent = `AQI ${aqi} · ${cat.label}`;
  aqiBadge.style.background = cat.color + '22';
  aqiBadge.style.border = `1px solid ${cat.color}55`;
  aqiBadge.style.color = cat.color;

  // Quick Stats
  document.getElementById('currentTemp').textContent = `${temp}°C`;
  document.getElementById('tempRange').textContent = `Source: ${state.has_csv_data ? 'Real CSV Data' : 'Synthetic (ML)'}`;

  document.getElementById('aqiValue').textContent = aqi;
  document.getElementById('aqiLabel').textContent = cat.label;
  const aqiCard = document.getElementById('aqiCard');
  aqiCard.style.borderColor = cat.color + '55';
  aqiCard.querySelector('.stat-value').style.color = cat.color;

  document.getElementById('rainProb').textContent = `${rain.probability || '--'}%`;
  document.getElementById('rainLabel').textContent = rain.label || 'Analyzing...';
  document.getElementById('rainIcon').textContent = rain.icon || '🌦️';

  document.getElementById('severityScore').textContent = `${severity.score || '--'}/100`;
  document.getElementById('severityLabel').textContent = severity.category || '--';
  document.getElementById('severityEmoji').textContent = severity.emoji || '⚡';

  // CSV badge
  document.getElementById('csvBadge').textContent = state.has_csv_data
    ? '📊 Real CSV Data (1990–2022)'
    : '🤖 ML Synthetic Data';

  // Temperature chart
  if (state.temperature_forecast && state.temperature_forecast.length > 0) {
    renderTempChart(state.temperature_forecast);
  }

  // Severity gauge
  if (severity.score !== undefined) {
    renderSeverityGauge(severity.score, severity.color);
    document.getElementById('gaugeNumber').textContent = severity.score;
    document.getElementById('gaugeCat').textContent = severity.category;
    document.getElementById('gaugeNumber').style.color = severity.color;

    // Breakdown bars
    const comp = severity.components || {};
    const total = severity.score || 1;
    const aqiContrib = comp.aqi_contribution || 0;
    const rainContrib = comp.rain_contribution || 0;
    const tempContrib = comp.temp_contribution || 0;

    animateBar('aqiBreakBar', (aqiContrib / 40) * 100);
    animateBar('rainBreakBar', (rainContrib / 35) * 100);
    animateBar('tempBreakBar', (tempContrib / 25) * 100);

    document.getElementById('aqiBreakVal').textContent = `${aqiContrib.toFixed(1)}`;
    document.getElementById('rainBreakVal').textContent = `${rainContrib.toFixed(1)}`;
    document.getElementById('tempBreakVal').textContent = `${tempContrib.toFixed(1)}`;
  }

  // Pollution chart
  if (Object.keys(pollutants).length > 0) {
    renderPollutionChart(pollutants);
  }

  // AQI badge detail
  const aqiBadgeDetail = document.getElementById('aqiBadgeDetail');
  aqiBadgeDetail.textContent = `AQI ${aqi} · ${cat.label}`;
  aqiBadgeDetail.style.color = cat.color;
  aqiBadgeDetail.style.border = `1px solid ${cat.color}44`;

  document.getElementById('whoNote').textContent = `WHO Classification: ${cat.who || 'Assessing...'}`;

  // Rain result
  document.getElementById('rainBigIcon').textContent = rain.icon || '🌦️';
  document.getElementById('rainVerdict').textContent = rain.label || 'Analyzing...';
  document.getElementById('rainVerdict').style.color = rain.label === 'Rain' ? '#38bdf8' : '#fbbf24';
  document.getElementById('rainProbNum').textContent = `${rain.probability || 0}%`;
  document.getElementById('rainConf').textContent = `${rain.confidence || 0}%`;

  // Animate rain probability bar
  setTimeout(() => {
    document.getElementById('rainProbFill').style.width = `${rain.probability || 0}%`;
  }, 300);

  // Historical prcp chart
  if (state.temp_history && state.temp_history.length > 0) {
    renderPrcpChart(state.temp_history);
  }

  // Data source note
  document.getElementById('dataSourceNote').textContent = state.has_csv_data
    ? `Temperature data: Real historical records (1990–2022) · AQI: CPCB Real-time Network · ML: Linear + Logistic Regression`
    : `Temperature: ML-generated (latitude-based climate model) · AQI: CPCB Real-time Network · ${state.display_name} state`;
}

function animateBar(id, percent) {
  setTimeout(() => {
    document.getElementById(id).style.width = `${Math.min(100, percent)}%`;
  }, 400);
}

function renderError(msg) {
  document.getElementById('stateName').textContent = 'Failed to load';
  document.getElementById('stateSubtitle').textContent = msg;
  document.getElementById('dashboard').innerHTML = `
    <div style="text-align:center;padding:4rem;color:var(--text-secondary)">
      <div style="font-size:4rem;margin-bottom:1rem">⚠️</div>
      <h2 style="margin-bottom:0.5rem">Could not load state data</h2>
      <p style="color:var(--text-muted);margin-bottom:1.5rem">${msg}</p>
      <p style="color:var(--text-muted);font-size:0.85rem">Make sure the backend is running: <code style="color:#60a5fa">python backend/app.py</code></p>
      <button onclick="loadStateData()" style="margin-top:1.5rem;background:linear-gradient(135deg,#60a5fa,#a78bfa);border:none;border-radius:999px;padding:0.6rem 1.5rem;color:#fff;font-family:var(--font);font-size:0.9rem;cursor:pointer;font-weight:600">
        ↻ Retry
      </button>
    </div>
  `;
}

// Init
createParticles();
document.getElementById('refreshBtn').addEventListener('click', () => {
  document.getElementById('refreshBtn').querySelector('.refresh-icon').style.transform = 'rotate(360deg)';
  setTimeout(() => {
    document.getElementById('refreshBtn').querySelector('.refresh-icon').style.transform = '';
  }, 500);
  loadStateData();
});

loadStateData();
