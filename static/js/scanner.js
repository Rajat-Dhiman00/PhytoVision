/* =========================================================================
   PhytoVision PRO — Leaf Scanner Upload, Inference, Threshold & Report UI
   ========================================================================= */

function highlightDemoButton(type) {
  document.querySelectorAll('.demo-chip').forEach(btn => btn.classList.toggle('is-selected', btn.getAttribute('data-demo') === type));
}

function updateConfidenceThreshold(val) {
  const pct = Math.max(40, Math.min(85, Number(val) || 60));
  state.confidenceThreshold = pct / 100;
  saveConfigToStorage();

  const slider = document.getElementById('thresholdSlider');
  const label = document.getElementById('thresholdValLabel');
  const readyTitle = document.getElementById('readyThresholdTitle');
  if (slider) slider.value = String(pct);
  if (label) label.textContent = `${pct}%`;
  if (readyTitle) readyTitle.textContent = state.lang === 'hi' ? `${pct}% सीमा` : `${pct}% Threshold`;

  if (state.lastPrediction && !state.lastPrediction.no_plant) {
    displayPredictionResult(state.lastPrediction);
  }
}

async function loadDemoLeaf(rawType) {
  const type = rawType === 'grape_black_rot' ? 'Grape___Black_rot' : rawType;
  if (typeof stopWebcam === 'function') stopWebcam();
  const leafCanvas = document.getElementById('leafCanvas');

  state.currentImageLoaded = true;
  state.currentSampleType = type;
  state.uploadedBlob = null;
  state.gradCamVisible = false;
  state.lastPrediction = null;
  state.lastPredictionSaved = false;
  highlightDemoButton(type);

  if (type !== 'low_confidence') {
    try {
      const res = await fetch(`${API_BASE}/api/sample/${encodeURIComponent(type)}`);
      if (res.ok) {
        const blob = await res.blob();
        state.uploadedBlob = blob;
        await new Promise(resolve => {
          const img = new Image();
          img.onload = () => { drawSpecimenImageOnCanvas(leafCanvas, img); URL.revokeObjectURL(img.src); resolve(); };
          img.onerror = resolve;
          img.src = URL.createObjectURL(blob);
        });
        state.currentHotspots = detectUploadedHotspots(leafCanvas);
      } else {
        state.currentHotspots = drawStylizedBananaLeaf(leafCanvas, type);
      }
    } catch {
      state.currentHotspots = drawStylizedBananaLeaf(leafCanvas, type);
    }
  } else {
    state.currentHotspots = drawStylizedBananaLeaf(leafCanvas, type);
  }

  document.getElementById('uploadPrompt')?.classList.add('hidden');
  document.getElementById('previewContainer')?.classList.remove('hidden');
  applyGradCamVisualState();
  const gcBar = document.getElementById('gradcamControls');
  gcBar?.classList.add('hidden');
  gcBar?.classList.remove('flex');
  document.getElementById('resultCard')?.classList.add('hidden');
  document.getElementById('resultPlaceholder')?.classList.remove('hidden');
  const analyzeBtn = document.getElementById('analyzeBtn');
  if (analyzeBtn) analyzeBtn.disabled = false;
  const badge = document.getElementById('sampleBadge');
  if (badge) badge.textContent = type === 'low_confidence' ? 'Demo: Blurry / Low-Light' : `Dataset Sample: ${getDiseaseInfo(type).name.en}`;
}

function handleUploadedFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast(state.lang === 'hi' ? 'कृपया एक मान्य छवि फ़ाइल (JPG या PNG) चुनें।' : 'Please select a valid image file (JPG or PNG).');
    return;
  }
  if (typeof stopWebcam === 'function') stopWebcam();
  highlightDemoButton(null);

  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const leafCanvas = document.getElementById('leafCanvas');
      drawSpecimenImageOnCanvas(leafCanvas, img);

      state.currentImageLoaded = true;
      state.currentSampleType = 'upload';
      state.uploadedBlob = file;
      state.currentHotspots = detectUploadedHotspots(leafCanvas);
      state.gradCamVisible = false;
      state.lastPrediction = null;
      state.lastPredictionSaved = false;

      document.getElementById('uploadPrompt')?.classList.add('hidden');
      document.getElementById('previewContainer')?.classList.remove('hidden');
      applyGradCamVisualState();
      const gcBar = document.getElementById('gradcamControls');
      gcBar?.classList.add('hidden');
      gcBar?.classList.remove('flex');
      document.getElementById('resultCard')?.classList.add('hidden');
      document.getElementById('resultPlaceholder')?.classList.remove('hidden');
      document.getElementById('analyzeBtn').disabled = false;
      document.getElementById('sampleBadge').textContent = file.name.slice(0, 26);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function detectUploadedHotspots(canvas) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  const spots = [];
  for (let y = Math.floor(height * 0.15); y < height * 0.85; y += 24) {
    for (let x = Math.floor(width * 0.15); x < width * 0.85; x += 24) {
      const idx = (y * width + x) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];
      if (!(g > r * 1.05 && g > b * 1.05 && g > 55) && r > b * 1.15 && r < 170 && g < 145) {
        if (spots.length < 5 && Math.random() > 0.55) spots.push({ x: x / width, y: y / height, r: 0.15, intensity: 0.9 });
      }
    }
  }
  if (spots.length === 0) spots.push({ x: 0.48, y: 0.5, r: 0.2, intensity: 0.7 });
  return spots;
}

function resetScanner() {
  state.currentImageLoaded = false;
  state.currentSampleType = null;
  state.uploadedBlob = null;
  state.lastPrediction = null;
  state.gradCamVisible = false;
  highlightDemoButton(null);

  const input = document.getElementById('leafFileInput');
  if (input) input.value = '';
  document.getElementById('uploadPrompt')?.classList.remove('hidden');
  document.getElementById('previewContainer')?.classList.add('hidden');
  const gcBar = document.getElementById('gradcamControls');
  gcBar?.classList.add('hidden');
  gcBar?.classList.remove('flex');
  document.getElementById('resultCard')?.classList.add('hidden');
  document.getElementById('resultPlaceholder')?.classList.remove('hidden');
  document.getElementById('analyzeBtn').disabled = true;
  applyGradCamVisualState();
}

async function analyzeLeaf() {
  if (!state.currentImageLoaded) return;
  const analyzeBtn = document.getElementById('analyzeBtn');
  const loadingOverlay = document.getElementById('loadingOverlay');
  const scanLaser = document.getElementById('scanLaser');
  const stepText = document.getElementById('loadingStepText');

  analyzeBtn.disabled = true;
  loadingOverlay.classList.remove('hidden');
  scanLaser.classList.remove('hidden');

  try {
    let prediction = null;
    if (state.currentSampleType === 'low_confidence') {
      stepText.textContent = I18N[state.lang].analyzingStep1;
      await sleep(220);
      stepText.textContent = I18N[state.lang].analyzingStep2;
      await sleep(280);
      stepText.textContent = I18N[state.lang].analyzingStep3;
      await sleep(200);
      prediction = runSimulatedLowConfidenceDemo();
    } else {
      stepText.textContent = I18N[state.lang].analyzingStep1;
      prediction = await callLocalFastApi();
    }

    state.lastPrediction = prediction;
    state.lastPredictionSaved = false;

    if (prediction.gradcamDataUrl) await drawGradCamDataUrl(prediction.gradcamDataUrl);
    else if (!prediction.no_plant) renderGradCamHeatmap(state.currentHotspots);

    const gcBar = document.getElementById('gradcamControls');
    if (prediction.no_plant) {
      gcBar.classList.add('hidden');
      gcBar.classList.remove('flex');
    } else {
      gcBar.classList.remove('hidden');
      gcBar.classList.add('flex');
    }

    state.gradCamVisible = false;
    applyGradCamVisualState();
    displayPredictionResult(prediction);
  } catch (err) {
    console.error(err);
    showToast(`Local system response error: ${err.message || 'Server unreachable'}`);
  } finally {
    loadingOverlay.classList.add('hidden');
    scanLaser.classList.add('hidden');
    analyzeBtn.disabled = false;
  }
}

function runSimulatedLowConfidenceDemo() {
  const jitter = () => (Math.random() * 3 - 1.5);
  const scores = {
    'tomato___septoria_leaf_spot': 46.8 + jitter(),
    'tomato___early_blight': 29.6,
    'potato___early_blight': 15.2,
    'tomato___healthy': 8.4
  };
  const total = Object.values(scores).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(scores)
    .map(([cls, val]) => ({ cls, prob: Number(((val / total) * 100).toFixed(1)) }))
    .sort((a, b) => b.prob - a.prob);
  return { primary: sorted[0].cls, confidence: sorted[0].prob, top3: sorted.slice(0, 3), source: 'MobileNetV2 (Low-Light Demo)', gradcamDataUrl: null };
}

async function callLocalFastApi() {
  const leafCanvas = document.getElementById('leafCanvas');
  const blob = state.uploadedBlob || await new Promise((resolve, reject) => {
    try {
      leafCanvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas image conversion failed')), 'image/jpeg', 0.92);
    } catch (e) {
      reject(e);
    }
  });

  const form = new FormData();
  form.append('file', blob, 'leaf.jpg');

  const thresholdParam = state.confidenceThreshold.toFixed(2);
  const response = await fetch(`${API_BASE}/api/predict?threshold=${thresholdParam}`, { method: 'POST', body: form });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.detail || `Local API responded with status ${response.status}`);
  }

  const data = await response.json();
  if (data.no_plant) {
    return { no_plant: true, no_plant_reason: data.no_plant_reason || 'No plant foliage detected in image.', primary: 'tomato___healthy', confidence: 0, top3: [], source: 'Local MobileNetV2', gradcamDataUrl: null };
  }

  const sorted = Object.entries(data.all_scores || {})
    .map(([cls, pct]) => ({ cls: cls.toLowerCase(), prob: Number(pct) }))
    .sort((a, b) => b.prob - a.prob);

  return { primary: (data.predicted_class || (sorted[0] ? sorted[0].cls : 'tomato___healthy')).toLowerCase(), confidence: Number(data.confidence_pct), top3: sorted.slice(0, 3), source: 'Local MobileNetV2', gradcamDataUrl: data.gradcam_image || null };
}

function updateConfidenceGauge(pct, startColor, endColor) {
  const circle = document.getElementById('confidenceGaugeCircle');
  const stopStart = document.getElementById('gaugeGradStart');
  const stopEnd = document.getElementById('gaugeGradEnd');
  if (!circle) return;

  if (stopStart && startColor) stopStart.setAttribute('stop-color', startColor);
  if (stopEnd && endColor) stopEnd.setAttribute('stop-color', endColor);

  const circumference = 2 * Math.PI * 33;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = circumference - (clamped / 100) * circumference;
  circle.style.strokeDasharray = String(circumference.toFixed(2));
  requestAnimationFrame(() => { circle.style.strokeDashoffset = String(offset.toFixed(2)); });
}

function displayPredictionResult(pred) {
  const info = getDiseaseInfo(pred.primary);
  const lang = state.lang;
  const thresholdPct = Math.round(state.confidenceThreshold * 100);

  document.getElementById('resultPlaceholder')?.classList.add('hidden');
  document.getElementById('resultCard')?.classList.remove('hidden');

  const noPlantBox = document.getElementById('noPlantAlert');
  const lowConfBox = document.getElementById('lowConfidenceAlert');
  const downloadBtn = document.getElementById('downloadReportBtn');

  if (pred.no_plant) {
    lowConfBox?.classList.add('hidden');
    if (noPlantBox) {
      noPlantBox.classList.remove('hidden');
      document.getElementById('noPlantAlertTitle').textContent = I18N[lang].noPlantTitle;
      document.getElementById('noPlantAlertMsg').textContent = pred.no_plant_reason || I18N[lang].noPlantMsg;
    }

    document.getElementById('resClassName').textContent = I18N[lang].noPlantTitle;
    const sevBadge = document.getElementById('resSeverityBadge');
    sevBadge.textContent = `Guardrail Blocked • ${pred.source || 'System Response'}`;
    sevBadge.className = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-900 border border-rose-300 shadow-xs';

    const confEl = document.getElementById('resConfidence');
    confEl.textContent = '0.0%';
    confEl.className = 'text-base font-extrabold leading-none tabular-nums text-rose-600';
    updateConfidenceGauge(0, '#FB7185', '#E11D48');

    document.getElementById('top3Container').innerHTML =
      `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 font-semibold">${lang === 'hi' ? 'गार्डरेल सक्रिय: कोई पौधे की पत्ती नहीं पहचानी गई। कृपया दिन की रोशनी में असली पत्ती दिखाएं।' : 'Guardrail active: No plant foliage recognized. Point the camera at a real crop leaf in daylight.'}</div>`;

    document.getElementById('resSymptoms').textContent = pred.no_plant_reason || I18N[lang].noPlantMsg;
    document.getElementById('resAction').textContent = lang === 'hi'
      ? 'कैमरे को अच्छी प्राकृतिक रोशनी में फसल की पत्ती से 20–30 सेमी दूर रखें।'
      : 'Hold camera 20–30 cm from a crop leaf under good natural lighting.';
    const gcBar = document.getElementById('gradcamControls');
    gcBar?.classList.add('hidden');
    gcBar?.classList.remove('flex');
    document.getElementById('saveLogBtn').disabled = true;
    if (downloadBtn) downloadBtn.disabled = true;
    return;
  }

  noPlantBox?.classList.add('hidden');
  const isUncertain = pred.confidence < thresholdPct;
  if (isUncertain) {
    lowConfBox?.classList.remove('hidden');
    if (lowConfBox) {
      lowConfBox.querySelector('h4').textContent = lang === 'hi'
        ? `कम विश्वसनीयता (< ${thresholdPct}%) — दोबारा फोटो लें`
        : `Low Confidence (< ${thresholdPct}%) — Retake Photo`;
      lowConfBox.querySelector('p').textContent = lang === 'hi'
        ? `सिस्टम रिस्पॉन्स की विश्वसनीयता ${thresholdPct}% सुरक्षा सीमा से कम है। कृपया प्राकृतिक दिन की रोशनी में एक ही पत्ती पर फोकस करके साफ फोटो दोबारा लें।`
        : `The system response confidence is below the ${thresholdPct}% safety threshold. Please retake a clearer, well-lit photo focusing on a single plant leaf in natural daylight.`;
    }
  } else {
    lowConfBox?.classList.add('hidden');
  }

  document.getElementById('resClassName').textContent = info.name[lang];
  const sevBadge = document.getElementById('resSeverityBadge');
  sevBadge.textContent = `${info.severity[lang]} • ${pred.source || 'System Response'}`;
  sevBadge.className = `inline-flex items-center px-3 py-1 rounded-full text-xs font-bold shadow-xs ${info.badgeClass}`;

  const confEl = document.getElementById('resConfidence');
  confEl.textContent = `${pred.confidence.toFixed(1)}%`;
  const isHealthy = (pred.primary || '').toLowerCase().includes('healthy');
  confEl.className = `text-base font-extrabold leading-none tabular-nums ${isUncertain ? 'text-amber-600' : 'text-foliage-800'}`;
  updateConfidenceGauge(pred.confidence, isUncertain ? '#FBBF24' : isHealthy ? '#34D399' : '#52B788', isUncertain ? '#D97706' : isHealthy ? '#059669' : '#2D6A4F');

  const top3Container = document.getElementById('top3Container');
  top3Container.innerHTML = pred.top3.map((item, idx) => {
    const clsInfo = getDiseaseInfo(item.cls);
    const barColor = idx === 0 ? 'bg-gradient-to-r from-emerald-500 to-foliage-800' : idx === 1 ? 'bg-foliage-600/75' : 'bg-foliage-600/40';
    const pct = Math.min(100, Math.max(0, Number(item.prob) || 0));
    return `
      <div class="space-y-1.5">
        <div class="flex items-center justify-between gap-2 text-xs sm:text-sm font-bold">
          <span class="text-foliage-900 flex items-center gap-1.5 min-w-0 truncate">
            <span class="rank-badge px-1.5 py-0.5 rounded bg-foliage-100 text-foliage-900 text-[10px] font-extrabold shrink-0">#${idx + 1}</span>
            <span class="truncate">${escapeHtml(clsInfo.name[lang])}</span>
          </span>
          <span class="text-gray-700 tabular-nums shrink-0">${pct.toFixed(1)}%</span>
        </div>
        <div class="w-full h-2.5 rounded-full bg-foliage-100/70 overflow-hidden">
          <div class="prob-bar-fill ${barColor} h-full rounded-full" data-target-width="${pct}%" style="width: 0%"></div>
        </div>
      </div>
    `;
  }).join('');

  requestAnimationFrame(() => {
    top3Container.querySelectorAll('.prob-bar-fill').forEach((bar, i) => {
      setTimeout(() => { bar.style.width = bar.getAttribute('data-target-width') || '0%'; }, i * 70);
    });
  });

  document.getElementById('resSymptoms').textContent = info.symptoms[lang];
  document.getElementById('resAction').textContent = info.action[lang];
  const saveBtn = document.getElementById('saveLogBtn');
  saveBtn.disabled = state.lastPredictionSaved;
  saveBtn.querySelector('span').textContent = state.lastPredictionSaved ? I18N[lang].savedLogBtn : I18N[lang].saveLogBtn;
  if (downloadBtn) downloadBtn.disabled = false;
}

function saveCurrentScanToLog() {
  if (!state.lastPrediction || state.lastPredictionSaved || state.lastPrediction.no_plant) return;
  const plotInput = document.getElementById('plotNameInput');
  const plotName = (plotInput && plotInput.value.trim()) ? plotInput.value.trim() : 'Leaf Scan';
  state.logs.unshift({
    id: 'log-' + Date.now(),
    timestamp: new Date().toISOString(),
    plot: plotName,
    predictedClass: state.lastPrediction.primary,
    confidence: state.lastPrediction.confidence,
    source: state.lastPrediction.source
  });
  saveLogsToStorage();
  state.lastPredictionSaved = true;

  const saveBtn = document.getElementById('saveLogBtn');
  saveBtn.disabled = true;
  saveBtn.querySelector('span').textContent = I18N[state.lang].savedLogBtn;
  if (typeof renderDashboard === 'function') renderDashboard();
  showToast(state.lang === 'hi' ? 'स्कैन खेत लॉग में सहेजा गया!' : `Saved to Farm Log (${plotName})!`);
}
