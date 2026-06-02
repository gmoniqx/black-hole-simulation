// =====================================================
// BLACK HOLE GROWTH SIMULATOR
// Euler's Method + Stochastic Gaussian Accretion
// CN101 Midterm — La Torre, Jerry Yan Ken
// =====================================================

// --- PHYSICAL CONSTANTS ---
const G = 6.67430e-11;           // Gravitational constant (m³ kg⁻¹ s⁻²)
const c = 2.99792458e8;          // Speed of light (m/s)
const SOLAR_MASS = 1.989e30;     // 1 solar mass in kg

/**
 * Calculates the Schwarzschild Radius in km for a given mass in solar masses.
 * Formula: r_s = 2GM / c²
 */
function calcRadius(massSuns) {
  const massKg = massSuns * SOLAR_MASS;
  const rsMeters = (2 * G * massKg) / (c * c);
  return rsMeters / 1000.0; // convert to km
}

// --- SEEDED PSEUDO-RANDOM NUMBER GENERATOR (Park-Miller) ---
function seededRng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return function () {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Box-Muller transform to generate a standard normal sample.
 * Returns a Gaussian-distributed random number with mean=0, std=1.
 */
function gaussRng(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Core simulation using Euler's Method with stochastic accretion.
 *
 * Euler update:
 *   M[t+1] = M[t] + dt * max(0, base_rate + Normal(0, noise_sigma))
 *
 * @param {number} initMass   - Initial mass in solar masses
 * @param {number} rate       - Base accretion rate (M☉/step)
 * @param {number} noise      - Gaussian noise sigma
 * @param {number} steps      - Number of time steps
 * @param {number} seed       - Random seed for reproducibility
 * @param {number} dt         - Time step size (default 1.0)
 * @returns {{ mass: number[], radius: number[], rates: number[] }}
 */
function simulate(initMass, rate, noise, steps, seed = 42, dt = 1.0) {
  const rng = seededRng(seed);
  const mass = [initMass];
  const radius = [calcRadius(initMass)];
  const rates = [];

  for (let t = 0; t < steps; t++) {
    const n = gaussRng(rng) * noise;
    const effectiveRate = Math.max(0, rate + n);
    rates.push(effectiveRate);
    mass.push(mass[t] + dt * effectiveRate);
    radius.push(calcRadius(mass[t + 1]));
  }

  return { mass, radius, rates };
}

// =====================================================
// CHART MANAGEMENT
// =====================================================

const charts = {};

function getChartColors() {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return {
    text: dark ? '#a0a09a' : '#888780',
    grid: dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)',
  };
}

function baseChartOptions() {
  const { text, grid } = getChartColors();
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(3)}`,
        },
      },
    },
    scales: {
      x: {
        ticks: { color: text, font: { size: 10 }, maxTicksLimit: 8, autoSkip: true },
        grid: { color: grid },
      },
      y: {
        ticks: { color: text, font: { size: 10 } },
        grid: { color: grid },
      },
    },
  };
}

function makeChart(id, type, labels, datasets, extraOptions = {}) {
  if (charts[id]) charts[id].destroy();
  const ctx = document.getElementById(id).getContext('2d');
  const options = baseChartOptions();

  // Merge extra options
  if (extraOptions.scales) {
    Object.assign(options.scales, extraOptions.scales);
  }

  charts[id] = new Chart(ctx, {
    type,
    data: { labels, datasets },
    options,
  });
  return charts[id];
}

// =====================================================
// UTILITY HELPERS
// =====================================================

function syncVal(rangeId, displayId) {
  document.getElementById(displayId).textContent = document.getElementById(rangeId).value;
}

function syncValF(rangeId, displayId) {
  document.getElementById(displayId).textContent = parseFloat(
    document.getElementById(rangeId).value
  ).toFixed(2);
}

function metricHTML(label, value, sub) {
  return `
    <div class="metric">
      <div class="metric-label">${label}</div>
      <div class="metric-val">${value}</div>
      <div class="metric-sub">${sub}</div>
    </div>`;
}

// =====================================================
// TAB 1 — SINGLE RUN
// =====================================================

function runSim() {
  const initMass = +document.getElementById('r-mass').value;
  const rate = +document.getElementById('r-rate').value;
  const noise = +document.getElementById('r-noise').value;
  const steps = +document.getElementById('r-steps').value;

  const { mass, radius, rates } = simulate(initMass, rate, noise, steps);
  const labels = mass.map((_, i) => i);

  // Metric cards
  const finalMass = mass[mass.length - 1];
  const finalRadius = radius[radius.length - 1];
  const growthFactor = (finalRadius / radius[0]).toFixed(1);

  document.getElementById('metrics-row').innerHTML =
    metricHTML('Initial mass', initMass.toFixed(0) + ' M☉', 'solar masses') +
    metricHTML('Final mass', finalMass.toFixed(2) + ' M☉', 'Δ ' + (finalMass - initMass).toFixed(2)) +
    metricHTML('Initial radius', radius[0].toFixed(2) + ' km', 'Schwarzschild r_s') +
    metricHTML('Final radius', finalRadius.toFixed(2) + ' km', '×' + growthFactor + ' growth');

  // Mass chart
  makeChart('chart-mass', 'line', labels, [{
    label: 'Mass',
    data: mass,
    borderColor: '#378ADD',
    backgroundColor: 'rgba(55,138,221,0.08)',
    borderWidth: 2,
    pointRadius: 0,
    fill: true,
    tension: 0.3,
  }]);

  // Radius chart
  makeChart('chart-radius', 'line', labels, [{
    label: 'Radius',
    data: radius,
    borderColor: '#1D9E75',
    backgroundColor: 'rgba(29,158,117,0.08)',
    borderWidth: 2,
    pointRadius: 0,
    fill: true,
    tension: 0.3,
  }]);

  // Accretion rate chart
  makeChart('chart-rate', 'line', labels.slice(0, -1), [{
    label: 'Rate',
    data: rates,
    borderColor: '#EF9F27',
    backgroundColor: 'rgba(239,159,39,0.06)',
    borderWidth: 1.5,
    pointRadius: 0,
    fill: true,
    tension: 0.1,
  }]);
}

// =====================================================
// TAB 2 — MONTE CARLO
// =====================================================

function runMC() {
  const initMass = +document.getElementById('mr-mass').value;
  const rate = +document.getElementById('mr-rate').value;
  const noise = +document.getElementById('mr-noise').value;
  const trials = +document.getElementById('mr-trials').value;

  // Run all trials with different seeds
  const allRadii = [];
  for (let i = 0; i < trials; i++) {
    const { radius } = simulate(initMass, rate, noise, 120, 100 + i);
    allRadii.push(radius);
  }

  const steps = allRadii[0].length;
  const labels = Array.from({ length: steps }, (_, i) => i);

  // Compute mean and std deviation across trials at each step
  const mean = labels.map((_, i) =>
    allRadii.reduce((sum, r) => sum + r[i], 0) / trials
  );
  const std = labels.map((_, i) => {
    const avg = mean[i];
    return Math.sqrt(allRadii.reduce((sum, r) => sum + (r[i] - avg) ** 2, 0) / trials);
  });

  // Trial line colors (blue family)
  const trialColors = [
    '#B5D4F4', '#85B7EB', '#378ADD', '#185FA5',
    '#0C447C', '#9FE1CB', '#5DCAA5', '#1D9E75',
  ];

  // Build datasets: sample trial lines + bold mean
  const datasets = allRadii.slice(0, Math.min(8, trials)).map((r, i) => ({
    label: `Trial ${i + 1}`,
    data: r,
    borderColor: trialColors[i % trialColors.length] + '99',
    borderWidth: 1,
    pointRadius: 0,
    tension: 0.2,
  }));

  datasets.push({
    label: 'Mean',
    data: mean,
    borderColor: '#E24B4A',
    borderWidth: 2.5,
    pointRadius: 0,
    tension: 0.3,
  });

  // Summary statistics on final step
  const finalRadii = allRadii.map((r) => r[r.length - 1]);
  const meanFinal = finalRadii.reduce((a, b) => a + b) / trials;
  const stdFinal = Math.sqrt(
    finalRadii.reduce((s, r) => s + (r - meanFinal) ** 2, 0) / trials
  );
  const minFinal = Math.min(...finalRadii);
  const maxFinal = Math.max(...finalRadii);

  // Metric cards
  document.getElementById('mc-metrics-row').innerHTML =
    metricHTML('Mean final radius', meanFinal.toFixed(2) + ' km', 'across ' + trials + ' trials') +
    metricHTML('Std deviation', '±' + stdFinal.toFixed(2) + ' km', 'spread') +
    metricHTML('Range', minFinal.toFixed(2) + ' – ' + maxFinal.toFixed(2) + ' km', 'min – max');

  // Legend
  document.getElementById('mc-legend').innerHTML = `
    <span><span class="legend-dot" style="background:#378ADD99;"></span>Sample trials</span>
    <span><span class="legend-dot" style="background:#E24B4A;"></span>Mean across all trials</span>`;

  // Main MC chart
  makeChart('chart-mc', 'line', labels, datasets);

  // Histogram of final radii
  const bins = 10;
  const binW = (maxFinal - minFinal) / bins || 0.01;
  const hist = Array(bins).fill(0);
  finalRadii.forEach((r) => {
    const b = Math.min(Math.floor((r - minFinal) / binW), bins - 1);
    hist[b]++;
  });
  const histLabels = Array.from({ length: bins }, (_, i) =>
    (minFinal + i * binW).toFixed(2)
  );

  makeChart('chart-hist', 'bar', histLabels, [{
    label: 'Count',
    data: hist,
    backgroundColor: 'rgba(55,138,221,0.55)',
    borderColor: '#378ADD',
    borderWidth: 1,
  }]);
}

// =====================================================
// TAB 3 — ANIMATED
// =====================================================

let animState = {
  running: false,
  frame: 0,
  timer: null,
  data: null,
};

let animChart = null;

function buildAnimData() {
  const initMass = +document.getElementById('ar-mass').value;
  const rate = +document.getElementById('ar-rate').value;
  const noise = +document.getElementById('ar-noise').value;
  return simulate(initMass, rate, noise, 80, 7);
}

function updateAnimMetrics(frame, data) {
  const m = data.mass[frame];
  const r = data.radius[frame];
  document.getElementById('anim-metrics').innerHTML =
    metricHTML('Step', frame, 'of ' + (data.mass.length - 1)) +
    metricHTML('Mass', m.toFixed(2) + ' M☉', 'solar masses') +
    metricHTML('Radius', r.toFixed(2) + ' km', 'Schwarzschild');
}

function initAnimChart(data) {
  if (animChart) animChart.destroy();
  const ctx = document.getElementById('chart-anim').getContext('2d');
  const options = baseChartOptions();

  animChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.mass.map((_, i) => i),
      datasets: [{
        label: 'Radius',
        data: Array(data.radius.length).fill(null),
        borderColor: '#1D9E75',
        backgroundColor: 'rgba(29,158,117,0.10)',
        borderWidth: 2,
        pointRadius: 0,
        tension: 0.3,
        fill: true,
      }],
    },
    options,
  });
}

function startAnim() {
  // Rebuild data if starting fresh
  if (!animState.data) {
    animState.data = buildAnimData();
    initAnimChart(animState.data);
    animState.frame = 0;
  }
  if (animState.running) return;
  animState.running = true;

  const fps = +document.getElementById('ar-fps').value;

  animState.timer = setInterval(() => {
    if (animState.frame >= animState.data.radius.length) {
      clearInterval(animState.timer);
      animState.running = false;
      return;
    }
    // Reveal one more data point
    animChart.data.datasets[0].data[animState.frame] = animState.data.radius[animState.frame];
    animChart.update('none');
    updateAnimMetrics(animState.frame, animState.data);
    animState.frame++;
  }, 1000 / fps);
}

function pauseAnim() {
  clearInterval(animState.timer);
  animState.running = false;
}

function resetAnim() {
  clearInterval(animState.timer);
  animState.running = false;
  animState.frame = 0;
  animState.data = null;
  if (animChart) { animChart.destroy(); animChart = null; }
  document.getElementById('anim-metrics').innerHTML = '';
}

// =====================================================
// TAB SWITCHING
// =====================================================

function switchTab(name, clickedBtn) {
  // Hide all sections, deactivate all tabs
  document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
  document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));

  // Show selected section, activate clicked tab
  document.getElementById('tab-' + name).classList.add('active');
  clickedBtn.classList.add('active');

  // Initialize the newly visible tab
  if (name === 'monte') runMC();
  if (name === 'anim') {
    animState.data = buildAnimData();
    animState.frame = 0;
    animState.running = false;
    document.getElementById('anim-metrics').innerHTML = '';
    initAnimChart(animState.data);
    updateAnimMetrics(0, animState.data);
  }
}

// =====================================================
// INIT — run single sim on page load
// =====================================================
document.addEventListener('DOMContentLoaded', () => {
  runSim();
});