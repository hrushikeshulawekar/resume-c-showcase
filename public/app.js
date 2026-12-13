const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('resume-input');
const fileNameEl = document.getElementById('file-name');
const form = document.getElementById('upload-form');
const analyzeBtn = document.getElementById('analyze-btn');
const errorBox = document.getElementById('error-box');
const loading = document.getElementById('loading');
const uploadSection = document.getElementById('upload-section');
const results = document.getElementById('results');
const resetBtn = document.getElementById('reset-btn');

let charts = {};

dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (e.dataTransfer.files.length) {
    fileInput.files = e.dataTransfer.files;
    handleFileSelect();
  }
});
fileInput.addEventListener('change', handleFileSelect);

function handleFileSelect() {
  const file = fileInput.files[0];
  if (file) {
    fileNameEl.textContent = `Selected: ${file.name}`;
    analyzeBtn.disabled = false;
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const file = fileInput.files[0];
  if (!file) return;

  errorBox.classList.add('hidden');
  loading.classList.remove('hidden');
  analyzeBtn.disabled = true;

  const formData = new FormData();
  formData.append('resume', file);

  try {
    const res = await fetch('/api/analyze', { method: 'POST', body: formData });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Something went wrong analyzing your resume.');
    }

    renderResults(data);
    uploadSection.classList.add('hidden');
    results.classList.remove('hidden');
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.classList.remove('hidden');
  } finally {
    loading.classList.add('hidden');
    analyzeBtn.disabled = false;
  }
});

resetBtn.addEventListener('click', () => {
  form.reset();
  fileNameEl.textContent = '';
  analyzeBtn.disabled = true;
  results.classList.add('hidden');
  uploadSection.classList.remove('hidden');
  Object.values(charts).forEach((c) => c.destroy());
  charts = {};
});

function scoreColor(pct) {
  if (pct >= 85) return '#4ade80';
  if (pct >= 70) return '#7ee0c3';
  if (pct >= 50) return '#fbbf24';
  return '#f87171';
}

function renderResults(data) {
  const color = scoreColor(data.percentage);

  document.getElementById('verdict-level').textContent = `${data.verdict.level} (${data.percentage}/100)`;
  document.getElementById('verdict-level').style.color = color;
  document.getElementById('verdict-message').textContent = data.verdict.message;
  document.getElementById('meta-line').textContent =
    `File: ${data.filename} · Format: ${data.format.toUpperCase()} · Word count: ${data.wordCount}`;
  document.getElementById('score-number').textContent = `${data.percentage}%`;
  document.getElementById('score-number').style.color = color;

  // Score ring (doughnut)
  const ringCtx = document.getElementById('scoreRing').getContext('2d');
  charts.ring = new Chart(ringCtx, {
    type: 'doughnut',
    data: {
      datasets: [{
        data: [data.percentage, 100 - data.percentage],
        backgroundColor: [color, '#2a3348'],
        borderWidth: 0,
      }],
    },
    options: {
      cutout: '75%',
      rotation: -90,
      circumference: 360,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      animation: { duration: 800 },
    },
  });

  const labels = data.categories.map((c) => c.label);
  const scores = data.categories.map((c) => c.score);
  const maxes = data.categories.map((c) => c.max);
  const pctPerCat = data.categories.map((c) => Math.round((c.score / c.max) * 100));

  // Bar chart
  const barCtx = document.getElementById('categoryBar').getContext('2d');
  charts.bar = new Chart(barCtx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Score', data: scores, backgroundColor: '#6c8cff', borderRadius: 6 },
        { label: 'Max', data: maxes, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 6 },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: '#2a3348' }, ticks: { color: '#94a0b8' } },
        y: { grid: { display: false }, ticks: { color: '#e8ebf4' } },
      },
    },
  });

  // Radar chart
  const radarCtx = document.getElementById('categoryRadar').getContext('2d');
  charts.radar = new Chart(radarCtx, {
    type: 'radar',
    data: {
      labels,
      datasets: [{
        label: '% of category max',
        data: pctPerCat,
        backgroundColor: 'rgba(108, 140, 255, 0.25)',
        borderColor: '#6c8cff',
        pointBackgroundColor: '#7ee0c3',
      }],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        r: {
          min: 0, max: 100,
          angleLines: { color: '#2a3348' },
          grid: { color: '#2a3348' },
          pointLabels: { color: '#e8ebf4', font: { size: 11 } },
          ticks: { display: false },
        },
      },
    },
  });

  // Found / Missing tags
  const foundList = document.getElementById('found-list');
  const missingList = document.getElementById('missing-list');
  foundList.innerHTML = '';
  missingList.innerHTML = '';

  const d = data.details;
  const foundItems = [
    ...d.contact.found,
    ...d.sections.found,
    ...d.keywords.found.slice(0, 10),
  ];
  const missingItems = [
    ...d.contact.missing,
    ...d.sections.missing,
    ...d.keywords.missing,
  ];

  foundItems.forEach((item) => {
    const span = document.createElement('span');
    span.className = 'tag good';
    span.textContent = item;
    foundList.appendChild(span);
  });
  if (!foundItems.length) foundList.innerHTML = '<span class="tag">Nothing detected</span>';

  missingItems.forEach((item) => {
    const span = document.createElement('span');
    span.className = 'tag bad';
    span.textContent = item;
    missingList.appendChild(span);
  });
  if (!missingItems.length) missingList.innerHTML = '<span class="tag good">Nothing missing 🎉</span>';

  // Suggestions
  const suggestionsList = document.getElementById('suggestions-list');
  suggestionsList.innerHTML = '';
  if (data.suggestions.length) {
    data.suggestions.forEach((s) => {
      const li = document.createElement('li');
      li.textContent = s.replace(/^⚠\s?/, '');
      suggestionsList.appendChild(li);
    });
  } else {
    const li = document.createElement('li');
    li.textContent = 'No major issues found — great job!';
    suggestionsList.appendChild(li);
  }
}
