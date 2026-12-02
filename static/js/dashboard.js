/* =========================================================================
   PhytoVision PRO — Farm Dashboard (KPIs, Chart.js, History & Plot Modal)
   ========================================================================= */

function animateKpiValue(el, targetVal, suffix = '') {
  if (!el) return;
  const numTarget = Number(targetVal);
  if (!Number.isFinite(numTarget)) {
    el.textContent = `${targetVal}${suffix}`;
    return;
  }
  const duration = 360;
  const start = performance.now();
  const isFloat = !Number.isInteger(numTarget);

  function step(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = numTarget * eased;
    el.textContent = isFloat
      ? `${current.toFixed(1)}${suffix}`
      : `${Math.round(current)}${suffix}`;
    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      el.textContent = isFloat ? `${numTarget.toFixed(1)}${suffix}` : `${numTarget}${suffix}`;
    }
  }
  requestAnimationFrame(step);
}

function renderDashboard() {
  const logs = state.logs;
  const total = logs.length;
  const countsMap = {};
  let healthyCount = 0;
  let alertCount = 0;
  let severeCount = 0;

  logs.forEach(item => {
    const cls = (item.predictedClass || '').toLowerCase();
    countsMap[cls] = (countsMap[cls] || 0) + 1;
    if (cls.includes('healthy')) {
      healthyCount++;
    } else {
      alertCount++;
      if (
        cls.includes('blight') ||
        cls.includes('scab') ||
        cls.includes('sigatoka') ||
        cls.includes('rot') ||
        cls.includes('rust') ||
        cls.includes('virus')
      ) {
        severeCount++;
      }
    }
  });

  const healthyPct = total > 0 ? Math.round((healthyCount / total) * 100) : 0;

  animateKpiValue(document.getElementById('kpiTotalVal'), total);
  animateKpiValue(document.getElementById('kpiHealthyVal'), total > 0 ? healthyPct : 0, '%');
  animateKpiValue(document.getElementById('kpiAlertsVal'), alertCount);

  const accKpi = document.getElementById('kpiAccuracyVal');
  if (accKpi) {
    if (total > 0) {
      animateKpiValue(accKpi, severeCount);
    } else if (state.modelMetrics && state.modelMetrics.summary) {
      animateKpiValue(accKpi, Number((state.modelMetrics.summary.Accuracy * 100).toFixed(1)), '%');
    } else {
      accKpi.textContent = '0';
    }
  }

  renderDiseaseChart(countsMap);
  updateHistoryFilterBar();
  renderHistoryList();
}

function renderDiseaseChart(countsMap) {
  const ctx = document.getElementById('diseaseChart');
  if (!ctx || typeof Chart === 'undefined') return;

  const lang = state.lang;
  const isDark = state.theme === 'dark';
  const entries = Object.entries(countsMap || {}).filter(([, cnt]) => cnt > 0);

  let labels = [];
  let dataValues = [];
  let colors = [];

  if (entries.length > 0) {
    entries.sort((a, b) => b[1] - a[1]);
    const topEntries = entries.slice(0, 8);
    labels = topEntries.map(([cls]) => getDiseaseInfo(cls).name[lang]);
    dataValues = topEntries.map(([, cnt]) => cnt);
    colors = topEntries.map(([cls]) => getDiseaseInfo(cls).chartColor);
    const sub = document.getElementById('chartSubText');
    if (sub) sub.textContent = lang === 'hi' ? 'सहेजे गए स्कैन का वितरण' : 'Distribution across logged plant leaf scans';
  } else if (state.datasetClassCounts) {
    const topDataset = Object.entries(state.datasetClassCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    labels = topDataset.map(([cls]) => getDiseaseInfo(cls).name[lang]);
    dataValues = topDataset.map(([, cnt]) => cnt);
    colors = topDataset.map(([cls]) => getDiseaseInfo(cls).chartColor);
    const sub = document.getElementById('chartSubText');
    if (sub) sub.textContent = lang === 'hi' ? 'प्रशिक्षण डेटासेट वर्ग वितरण (शीर्ष 8 वर्ग)' : 'PlantVillage Training Dataset (Top 8 classes by image count)';
  } else {
    const defaultKeys = ['Tomato___Early_blight', 'Tomato___healthy', 'Grape___Black_rot', 'Potato___Late_blight'];
    labels = defaultKeys.map(k => getDiseaseInfo(k).name[lang]);
    dataValues = [0, 0, 0, 0];
    colors = defaultKeys.map(k => getDiseaseInfo(k).chartColor);
  }

  const tickY = isDark ? '#9BB8A8' : '#4B5563';
  const tickX = isDark ? '#ECFDF5' : '#1B4332';
  const gridY = isDark ? 'rgba(52, 211, 153, 0.10)' : '#EEF3EF';

  if (diseaseChartInstance) {
    diseaseChartInstance.data.labels = labels;
    diseaseChartInstance.data.datasets[0].data = dataValues;
    diseaseChartInstance.data.datasets[0].backgroundColor = colors;
    diseaseChartInstance.options.scales.y.ticks.color = tickY;
    diseaseChartInstance.options.scales.y.ticks.stepSize = entries.length > 0 ? 1 : undefined;
    diseaseChartInstance.options.scales.y.grid.color = gridY;
    diseaseChartInstance.options.scales.x.ticks.color = tickX;
    diseaseChartInstance.update();
    return;
  }

  diseaseChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Count',
        data: dataValues,
        backgroundColor: colors,
        borderRadius: 12,
        maxBarThickness: 52
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? '#0B261C' : '#071A12',
          borderColor: 'rgba(52, 211, 153, 0.3)',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 10
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            precision: 0,
            stepSize: entries.length > 0 ? 1 : undefined,
            color: tickY,
            font: { weight: '600' }
          },
          grid: { color: gridY }
        },
        x: {
          ticks: { color: tickX, font: { weight: '700' } },
          grid: { display: false }
        }
      }
    }
  });
}

function updateHistoryFilterBar() {
  const bar = document.getElementById('historyFilterBar');
  if (!bar) return;
  const lang = state.lang;
  const loggedClasses = Array.from(new Set(state.logs.map(l => (l.predictedClass || '').toLowerCase()))).filter(Boolean);

  let html = `
    <button type="button" onclick="setHistoryFilter('all')" data-filter="all" class="filter-pill px-3 py-1.5 rounded-xl text-xs font-bold ${state.historyFilter === 'all' ? 'bg-foliage-900 text-white shadow-xs' : 'bg-foliage-50 text-foliage-900 hover:bg-foliage-100'} transition">${I18N[lang].allFilterLabel}</button>
  `;

  loggedClasses.forEach(cls => {
    const info = getDiseaseInfo(cls);
    const isActive = state.historyFilter === cls;
    const safeCls = escapeHtml(cls);
    html += `
      <button type="button" onclick="setHistoryFilter('${safeCls}')" data-filter="${safeCls}" class="filter-pill px-3 py-1.5 rounded-xl text-xs font-bold ${isActive ? 'bg-foliage-900 text-white shadow-xs' : 'bg-foliage-50 text-foliage-900 hover:bg-foliage-100'} transition">${escapeHtml(info.name[lang])}</button>
    `;
  });

  html += `<button type="button" onclick="clearAllLogs()" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-50 text-red-700 hover:bg-red-100 transition">${I18N[lang].clearAllLabel}</button>`;
  bar.innerHTML = html;
}

function setHistoryFilter(filterKey) {
  state.historyFilter = filterKey;
  updateHistoryFilterBar();
  renderHistoryList();
}

function renderHistoryList() {
  const container = document.getElementById('historyList');
  if (!container) return;
  const lang = state.lang;
  const filtered = state.historyFilter === 'all'
    ? state.logs
    : state.logs.filter(l => (l.predictedClass || '').toLowerCase() === state.historyFilter);

  if (filtered.length === 0) {
    container.innerHTML = `<div class="py-10 text-center text-sm text-gray-500 font-medium">${I18N[lang].noLogsEmpty}</div>`;
    return;
  }

  container.innerHTML = filtered.map(item => {
    const info = getDiseaseInfo(item.predictedClass);
    const dateStr = new Date(item.timestamp).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    });

    return `
      <div class="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-foliage-50/50 px-2.5 rounded-2xl transition">
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-extrabold text-white text-sm shadow-xs" style="background-color: ${info.chartColor}">
            ${escapeHtml(info.name.en.charAt(0))}
          </div>
          <div class="min-w-0">
            <div class="flex items-center flex-wrap gap-2">
              <p class="font-extrabold text-foliage-900 text-sm sm:text-base">${escapeHtml(info.name[lang])}</p>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${info.badgeClass}">${escapeHtml(info.severity[lang])}</span>
            </div>
            <p class="text-xs text-gray-500 mt-0.5 truncate">${escapeHtml(item.plot)} • ${escapeHtml(dateStr)}</p>
          </div>
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-4 pl-14 sm:pl-0">
          <div class="text-left sm:text-right">
            <span class="text-xs text-gray-400 font-semibold block">${I18N[lang].confidence}</span>
            <span class="text-sm font-extrabold tabular-nums ${item.confidence < 60 ? 'text-amber-600' : 'text-foliage-900'}">${Number(item.confidence).toFixed(1)}%</span>
          </div>
          <button type="button" onclick="deleteHistoryLog('${escapeHtml(item.id)}')" class="p-2 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition" title="${I18N[lang].deleteLabel}" aria-label="Delete log">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
            </svg>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function deleteHistoryLog(id) {
  state.logs = state.logs.filter(item => item.id !== id);
  saveLogsToStorage();
  renderDashboard();
  showToast(state.lang === 'hi' ? 'रिकॉर्ड हटाया गया' : 'Scan entry removed.');
}

function clearAllLogs() {
  state.logs = [];
  state.historyFilter = 'all';
  saveLogsToStorage();
  renderDashboard();
  showToast(state.lang === 'hi' ? 'स्कैन इतिहास साफ़ किया गया' : 'Scan history cleared');
}

function openPlotModal(src, title) {
  const modal = document.getElementById('plotModal');
  const img = document.getElementById('plotModalImg');
  const titleEl = document.getElementById('plotModalTitle');
  if (!modal || !img) {
    window.open(src);
    return;
  }
  img.src = src;
  if (titleEl) titleEl.textContent = title || 'Evaluation Plot';
  modal.classList.remove('hidden');
}

function closePlotModal() {
  document.getElementById('plotModal')?.classList.add('hidden');
}

function triggerBlobDownload(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 100);
}

function exportLogsCsv() {
  if (!state.logs || state.logs.length === 0) {
    showToast(state.lang === 'hi' ? 'निर्यात करने के लिए कोई स्कैन लॉग नहीं है।' : 'No scan logs to export yet.');
    return;
  }
  const csvEsc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['id', 'timestamp', 'plot', 'predicted_class', 'confidence_pct', 'source'].join(',');
  const rows = state.logs.map(l => [l.id, l.timestamp, l.plot, l.predictedClass, Number(l.confidence).toFixed(1), l.source].map(csvEsc).join(','));
  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  triggerBlobDownload(blob, 'phytovision-farm-logs.csv');
  showToast(state.lang === 'hi' ? 'फार्म लॉग CSV निर्यात हो गया!' : 'Farm logs exported as CSV!');
}

function exportLogsJson() {
  if (!state.logs || state.logs.length === 0) {
    showToast(state.lang === 'hi' ? 'निर्यात करने के लिए कोई स्कैन लॉग नहीं है।' : 'No scan logs to export yet.');
    return;
  }
  const blob = new Blob([JSON.stringify(state.logs, null, 2)], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, 'phytovision-farm-logs.json');
  showToast(state.lang === 'hi' ? 'फार्म लॉग JSON निर्यात हो गया!' : 'Farm logs exported as JSON!');
}

function downloadDiagnosisReport() {
  if (!state.lastPrediction || state.lastPrediction.no_plant) return;
  const pred = state.lastPrediction;
  const info = getDiseaseInfo(pred.primary);
  const lang = state.lang;
  const plotName = (document.getElementById('plotNameInput')?.value || '').trim() || 'Leaf Scan';
  const leafCanvas = document.getElementById('leafCanvas');
  const imgDataUrl = leafCanvas ? leafCanvas.toDataURL('image/jpeg', 0.9) : '';
  const ts = new Date().toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN');

  const top3Rows = (pred.top3 || []).map((item, i) => `<tr><td>#${i + 1}</td><td>${escapeHtml(getDiseaseInfo(item.cls).name[lang])}</td><td>${Number(item.prob).toFixed(1)}%</td></tr>`).join('');
  const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>PhytoVision PRO Report</title>
<style>body{font-family:Segoe UI,system-ui,sans-serif;max-width:720px;margin:28px auto;padding:0 16px;color:#112419}h1{color:#1B4332;margin-bottom:4px}.meta{color:#556;font-size:13px;margin-bottom:18px}.card{border:1px solid #d4e4d9;border-radius:14px;padding:16px;margin-bottom:16px;background:#f8fbf9}img{max-width:100%;border-radius:10px;display:block;margin:0 auto}table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:8px;border-bottom:1px solid #e5efe8;text-align:left}</style></head>
<body><h1>PhytoVision PRO — Plant Pathology Report</h1><div class="meta">Plot/Field: <strong>${escapeHtml(plotName)}</strong> • Timestamp: ${escapeHtml(ts)} • Source: ${escapeHtml(pred.source || 'Local MobileNetV2')}</div>
${imgDataUrl ? `<div class="card"><img src="${imgDataUrl}" alt="Leaf Specimen"></div>` : ''}
<div class="card"><h2>${escapeHtml(info.name[lang])} (${pred.confidence.toFixed(1)}%)</h2><p><strong>Severity:</strong> ${escapeHtml(info.severity[lang])}</p><p><strong>Symptoms:</strong> ${escapeHtml(info.symptoms[lang])}</p><p><strong>Recommended Field Action:</strong> ${escapeHtml(info.action[lang])}</p></div>
<div class="card"><h3>Top-3 Model Predictions</h3><table><thead><tr><th>Rank</th><th>Class</th><th>Confidence</th></tr></thead><tbody>${top3Rows}</tbody></table></div>
<p style="font-size:12px;color:#667">${escapeHtml(I18N[lang].disclaimer)}</p></body></html>`;

  triggerBlobDownload(new Blob([htmlDoc], { type: 'text/html;charset=utf-8' }), `phytovision-report-${Date.now()}.html`);
  showToast(lang === 'hi' ? 'निदान रिपोर्ट डाउनलोड हो गई!' : 'Diagnosis report downloaded!');
}
