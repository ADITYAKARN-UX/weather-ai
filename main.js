// ============================================
// main.js — Home Page Logic
// ============================================
const API = 'http://localhost:5000/api';
let allStates = [];
let currentFilter = 'all';

// Create background particles
function createParticles() {
  const container = document.getElementById('bgParticles');
  const colors = ['#60a5fa', '#a78bfa', '#22d3ee', '#818cf8'];
  for (let i = 0; i < 25; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 4 + 2;
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      width: ${size}px; height: ${size}px;
      background: ${colors[Math.floor(Math.random() * colors.length)]};
      animation-duration: ${Math.random() * 20 + 15}s;
      animation-delay: ${Math.random() * 10}s;
    `;
    container.appendChild(p);
  }
}

// Load all states
async function loadStates() {
  document.getElementById('statesGrid').innerHTML = Array(6).fill(
    '<div class="state-card shimmer-card"><div class="shimmer"></div></div>'
  ).join('');
  document.getElementById('errorBanner').classList.add('hidden');

  try {
    const res = await fetch(`${API}/states`);
    const data = await res.json();

    if (!data.success) throw new Error(data.error);
    allStates = data.data;

    updateHeroStats(allStates);
    renderStates(allStates);
    document.getElementById('statesCount').textContent = `${allStates.length} states`;
  } catch (e) {
    console.error('Load error:', e);
    document.getElementById('statesGrid').innerHTML = '';
    document.getElementById('errorBanner').classList.remove('hidden');
  }
}

function updateHeroStats(states) {
  const totalStates = states.length;
  const avgAqi = Math.round(states.reduce((s, st) => s + (st.aqi || 0), 0) / states.length);
  const highRisk = states.filter(s => (s.severity_score || computeSeverity(s)) > 70).length;

  document.getElementById('heroStats').innerHTML = `
    <div class="hero-stat">
      <div class="stat-num">${totalStates}</div>
      <div class="stat-lab">States Monitored</div>
    </div>
    <div class="hero-stat">
      <div class="stat-num">${avgAqi}</div>
      <div class="stat-lab">Avg AQI Score</div>
    </div>
    <div class="hero-stat">
      <div class="stat-num">${highRisk}</div>
      <div class="stat-lab">High Risk States</div>
    </div>
  `;
}

function computeSeverity(state) {
  const aqi = state.aqi || 50;
  return Math.min(100, Math.round(aqi / 5));
}

function renderStates(states) {
  const grid = document.getElementById('statesGrid');
  const filtered = filterStates(states);

  if (filtered.length === 0) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:3rem">No states match your filter.</div>';
    return;
  }

  grid.innerHTML = filtered.map((state, i) => createStateCard(state, i)).join('');
}

function filterStates(states) {
  let list = states;
  const q = document.getElementById('searchInput').value.toLowerCase();
  if (q) {
    list = list.filter(s =>
      s.display_name.toLowerCase().includes(q) ||
      (s.cities || []).some(c => c.toLowerCase().includes(q))
    );
  }
  if (currentFilter === 'high') list = list.filter(s => computeSeverityScore(s) > 70);
  else if (currentFilter === 'moderate') list = list.filter(s => { const v = computeSeverityScore(s); return v > 30 && v <= 70; });
  else if (currentFilter === 'low') list = list.filter(s => computeSeverityScore(s) <= 30);
  return list;
}

function computeSeverityScore(state) {
  const aqi = state.aqi || 50;
  const aqi_norm = Math.min(100, aqi / 5);
  return Math.round(0.65 * aqi_norm + 0.35 * 20); // simplified for home
}

function createStateCard(state, idx) {
  const aqi = state.aqi || 0;
  const cat = state.aqi_category || { label: 'N/A', color: '#94a3b8' };
  const temp = state.temperature || '--';
  const sevScore = computeSeverityScore(state);
  const sevCat = sevScore <= 30 ? 'Low Risk' : sevScore <= 70 ? 'Moderate' : 'High Risk';
  const sevColor = sevScore <= 30 ? '#4ade80' : sevScore <= 70 ? '#fbbf24' : '#f87171';

  const pollutants = state.pollutants || {};
  const pm25 = pollutants['PM2.5'] ? `${pollutants['PM2.5']}` : '--';
  const pm10 = pollutants['PM10'] ? `${pollutants['PM10']}` : '--';
  const no2 = pollutants['NO2'] ? `${pollutants['NO2']}` : '--';

  const cities = (state.cities || []).slice(0, 3).join(', ') || 'Multiple cities';

  // SVG ring
  const r = 28; const circ = 2 * Math.PI * r;
  const offset = circ - (sevScore / 100) * circ;
  const ringEmojiMap = ['✅', '⚠️', '🔴'];
  const ringEmoji = sevScore <= 30 ? ringEmojiMap[0] : sevScore <= 70 ? ringEmojiMap[1] : ringEmojiMap[2];

  return `
    <a class="state-card" href="/state.html?state=${encodeURIComponent(state.state)}" style="animation-delay:${idx * 0.04}s">
      <div class="card-top">
        <div>
          <div class="card-state-name">${state.display_name}</div>
          <div class="card-cities">${cities}</div>
        </div>
        <div class="aqi-pill" style="color:${cat.color};border:1px solid ${cat.color}30;background:${cat.color}15">
          AQI ${aqi} · ${cat.label}
        </div>
      </div>
      <div class="card-stats">
        <div class="card-stat">
          <div class="cs-val" style="color:#60a5fa">${temp}°</div>
          <div class="cs-lab">Temp</div>
        </div>
        <div class="card-stat">
          <div class="cs-val" style="color:#a78bfa">${pm25}</div>
          <div class="cs-lab">PM2.5</div>
        </div>
        <div class="card-stat">
          <div class="cs-val" style="color:#22d3ee">${no2}</div>
          <div class="cs-lab">NO₂</div>
        </div>
      </div>
      <div class="severity-ring-wrap">
        <div class="severity-ring-mini">
          <svg width="64" height="64" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="${r}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="5"/>
            <circle cx="32" cy="32" r="${r}" fill="none" stroke="${sevColor}" stroke-width="5"
              stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
              stroke-linecap="round" transform="rotate(-90 32 32)"
              style="transition:stroke-dashoffset 1s ease"/>
          </svg>
          <div class="ring-text" style="color:${sevColor}">${sevScore}</div>
        </div>
        <div class="severity-info-mini">
          <div class="sev-cat" style="color:${sevColor}">${ringEmoji} ${sevCat}</div>
          <div class="sev-score">Risk Score: ${sevScore}/100</div>
        </div>
        <button class="visit-btn">View Details →</button>
      </div>
    </a>
  `;
}

// Geolocation
async function detectLocation() {
  if (!navigator.geolocation) {
    document.getElementById('locationText').textContent = 'Location unavailable';
    return;
  }
  document.getElementById('locationText').textContent = 'Detecting...';
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      const { latitude, longitude } = pos.coords;
      const res = await fetch(`${API}/locate?lat=${latitude}&lon=${longitude}`);
      const data = await res.json();
      if (data.success) {
        const name = data.state.replace('_', ' ');
        document.getElementById('locationText').textContent = name;
        // Highlight the state card
        highlightState(data.state);
      }
    } catch (e) {
      document.getElementById('locationText').textContent = 'Location detected';
    }
  }, () => {
    document.getElementById('locationText').textContent = 'Location blocked';
  });
}

function highlightState(stateName) {
  // Scroll to the state card after a short delay
  setTimeout(() => {
    const cards = document.querySelectorAll('.state-card');
    cards.forEach(card => {
      if (card.href && card.href.includes(encodeURIComponent(stateName))) {
        card.style.borderColor = '#60a5fa';
        card.style.boxShadow = '0 0 30px rgba(96,165,250,0.3)';
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, 500);
}

// Event listeners
document.getElementById('refreshBtn').addEventListener('click', loadStates);

document.getElementById('searchInput').addEventListener('input', () => {
  renderStates(allStates);
  const q = document.getElementById('searchInput').value;
  document.getElementById('clearSearch').style.display = q ? 'block' : 'none';
});
document.getElementById('clearSearch').style.display = 'none';
document.getElementById('clearSearch').addEventListener('click', () => {
  document.getElementById('searchInput').value = '';
  document.getElementById('clearSearch').style.display = 'none';
  renderStates(allStates);
});

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentFilter = chip.dataset.filter;
    renderStates(allStates);
  });
});

// Init
createParticles();
loadStates();
detectLocation();
