// ============================================
// charts.js — Chart.js helpers for State Page
// ============================================

// Global Chart defaults
Chart.defaults.color = 'rgba(241,245,249,0.6)';
Chart.defaults.borderColor = 'rgba(255,255,255,0.08)';
Chart.defaults.font.family = 'Poppins';

let tempChartInstance = null;
let pollutionChartInstance = null;
let prcpChartInstance = null;

function renderTempChart(forecast) {
  const ctx = document.getElementById('tempChart').getContext('2d');
  if (tempChartInstance) tempChartInstance.destroy();

  const labels = forecast.map(f => f.label);
  const temps = forecast.map(f => f.temp);
  const minTemp = Math.min(...temps) - 2;
  const maxTemp = Math.max(...temps) + 2;

  // Create gradient fill
  const gradient = ctx.createLinearGradient(0, 0, 0, 240);
  gradient.addColorStop(0, 'rgba(96,165,250,0.4)');
  gradient.addColorStop(1, 'rgba(96,165,250,0.0)');

  tempChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Temperature (°C)',
        data: temps,
        borderColor: '#60a5fa',
        backgroundColor: gradient,
        borderWidth: 2.5,
        fill: true,
        tension: 0.4,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: '#60a5fa',
        pointBorderColor: '#fff',
        pointBorderWidth: 1.5,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { maxTicksLimit: 8, font: { size: 10 } }
        },
        y: {
          min: minTemp, max: maxTemp,
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: {
            font: { size: 10 },
            callback: v => v + '°C'
          }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(15,12,41,0.95)',
          borderColor: 'rgba(96,165,250,0.3)',
          borderWidth: 1,
          callbacks: {
            label: ctx => ` ${ctx.parsed.y}°C`
          }
        }
      },
      animation: { duration: 800, easing: 'easeInOutQuart' }
    }
  });
}

function renderPollutionChart(pollutants) {
  const ctx = document.getElementById('pollutionChart').getContext('2d');
  if (pollutionChartInstance) pollutionChartInstance.destroy();

  const ordered = ['PM2.5', 'PM10', 'CO', 'NO2', 'SO2', 'NH3', 'OZONE'];
  const labels = [], values = [], colors = [];
  const colorMap = {
    'PM2.5': '#f87171', 'PM10': '#fb923c',
    'CO': '#fbbf24', 'NO2': '#a3e635',
    'SO2': '#34d399', 'NH3': '#22d3ee', 'OZONE': '#a78bfa'
  };

  ordered.forEach(p => {
    if (pollutants[p] !== undefined) {
      labels.push(p);
      values.push(pollutants[p]);
      colors.push(colorMap[p] || '#60a5fa');
    }
  });

  pollutionChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Avg (μg/m³)',
        data: values,
        backgroundColor: colors.map(c => c + 'aa'),
        borderColor: colors,
        borderWidth: 1.5,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 } } },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { font: { size: 10 }, callback: v => v + ' μg' }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(15,12,41,0.95)',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          callbacks: { label: ctx => ` ${ctx.parsed.y} μg/m³` }
        }
      },
      animation: { duration: 700, easing: 'easeOutBounce' }
    }
  });
}

function renderPrcpChart(history) {
  const ctx = document.getElementById('prcpChart').getContext('2d');
  if (prcpChartInstance) prcpChartInstance.destroy();

  if (!history || history.length === 0) return;

  const labels = history.slice(-14).map((r, i) => `D-${13 - i}`);
  const prcp = history.slice(-14).map(r => r.prcp || 0);

  const gradient = ctx.createLinearGradient(0, 0, 0, 100);
  gradient.addColorStop(0, 'rgba(34,211,238,0.5)');
  gradient.addColorStop(1, 'rgba(34,211,238,0.0)');

  prcpChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Rainfall (mm)',
        data: prcp,
        backgroundColor: gradient,
        borderColor: '#22d3ee',
        borderWidth: 1,
        borderRadius: 4,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 9 }, maxTicksLimit: 7 } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { font: { size: 9 } } }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: { label: ctx => ` ${ctx.parsed.y} mm` }
        }
      },
      animation: { duration: 500 }
    }
  });
}

function renderSeverityGauge(score, color) {
  const canvas = document.getElementById('severityGauge');
  const ctx = canvas.getContext('2d');

  // Arc gauge (180° half-donut)
  const cx = canvas.width / 2, cy = canvas.height / 2;
  const r = 85;
  const startAngle = Math.PI;
  const endAngle = 2 * Math.PI;
  const filledAngle = startAngle + (score / 100) * Math.PI;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, endAngle);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Score sections: green -> yellow -> red
  const gradient = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  gradient.addColorStop(0, '#4ade80');
  gradient.addColorStop(0.3, '#fbbf24');
  gradient.addColorStop(1, '#f87171');

  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, filledAngle);
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Tick marks
  for (let i = 0; i <= 10; i++) {
    const angle = Math.PI + (i / 10) * Math.PI;
    const x1 = cx + (r - 22) * Math.cos(angle);
    const y1 = cy + (r - 22) * Math.sin(angle);
    const x2 = cx + (r - 28) * Math.cos(angle);
    const y2 = cy + (r - 28) * Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Needle
  const needleAngle = Math.PI + (score / 100) * Math.PI;
  const nx = cx + (r - 30) * Math.cos(needleAngle);
  const ny = cy + (r - 30) * Math.sin(needleAngle);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(nx, ny);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Center dot
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, 2 * Math.PI);
  ctx.fillStyle = '#fff';
  ctx.fill();
}
