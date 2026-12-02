/* =========================================================================
   PhytoVision PRO — Dynamic 38-Class Crop Disease Guide
   ========================================================================= */

const FALLBACK_GUIDE_CLASSES = [
  'Apple___Apple_scab', 'Apple___Black_rot', 'Apple___Cedar_apple_rust', 'Apple___healthy',
  'Blueberry___healthy', 'Cherry_(including_sour)___Powdery_mildew', 'Cherry_(including_sour)___healthy',
  'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot', 'Corn_(maize)___Common_rust_', 'Corn_(maize)___Northern_Leaf_Blight', 'Corn_(maize)___healthy',
  'Grape___Black_rot', 'Grape___Esca_(Black_Measles)', 'Grape___Leaf_blight_(Isariopsis_Leaf_Spot)', 'Grape___healthy',
  'Orange___Haunglongbing_(Citrus_greening)', 'Peach___Bacterial_spot', 'Peach___healthy',
  'Pepper,_bell___Bacterial_spot', 'Pepper,_bell___healthy',
  'Potato___Early_blight', 'Potato___Late_blight', 'Potato___healthy',
  'Raspberry___healthy', 'Soybean___healthy', 'Squash___Powdery_mildew',
  'Strawberry___Leaf_scorch', 'Strawberry___healthy',
  'Tomato___Bacterial_spot', 'Tomato___Early_blight', 'Tomato___Late_blight', 'Tomato___Leaf_Mold',
  'Tomato___Septoria_leaf_spot', 'Tomato___Spider_mites Two-spotted_spider_mite', 'Tomato___Target_Spot',
  'Tomato___Tomato_Yellow_Leaf_Curl_Virus', 'Tomato___Tomato_mosaic_virus', 'Tomato___healthy'
];

function getCropFromClass(className) {
  if (!className) return 'Other';
  const lower = className.toLowerCase();
  if (lower.startsWith('apple')) return 'Apple';
  if (lower.startsWith('blueberry')) return 'Blueberry';
  if (lower.startsWith('cherry')) return 'Cherry';
  if (lower.startsWith('corn')) return 'Corn';
  if (lower.startsWith('grape')) return 'Grape';
  if (lower.startsWith('orange')) return 'Orange';
  if (lower.startsWith('peach')) return 'Peach';
  if (lower.startsWith('pepper')) return 'Pepper';
  if (lower.startsWith('potato')) return 'Potato';
  if (lower.startsWith('raspberry')) return 'Raspberry';
  if (lower.startsWith('soybean')) return 'Soybean';
  if (lower.startsWith('squash')) return 'Squash';
  if (lower.startsWith('strawberry')) return 'Strawberry';
  if (lower.startsWith('tomato')) return 'Tomato';
  if (['cordana', 'sigatoka', 'pestalotiopsis'].includes(lower)) return 'Banana';
  return 'Other';
}

function getActiveGuideClasses() {
  return (state.activeClasses && state.activeClasses.length > 0)
    ? state.activeClasses
    : FALLBACK_GUIDE_CLASSES;
}

function filterGuideCards() {
  const input = document.getElementById('guideSearchInput');
  state.guideSearchQuery = (input ? input.value : '').toLowerCase().trim();
  renderDiseaseGuide();
}

function setGuideCropFilter(cropName) {
  state.guideCropFilter = cropName;
  renderGuideCropPills();
  renderDiseaseGuide();
}

function renderGuideCropPills() {
  const bar = document.getElementById('guideCropPills');
  if (!bar) return;

  const allKeys = getActiveGuideClasses();
  const presentCrops = new Set(allKeys.map(getCropFromClass));
  const preferredOrder = ['Tomato', 'Apple', 'Corn', 'Grape', 'Potato', 'Pepper', 'Peach', 'Cherry', 'Strawberry', 'Banana', 'Blueberry', 'Orange', 'Raspberry', 'Soybean', 'Squash', 'Other'];
  const crops = ['all', ...preferredOrder.filter(c => presentCrops.has(c))];

  bar.innerHTML = crops.map(c => {
    const label = c === 'all' ? `All Crops (${allKeys.length})` : c;
    const active = (state.guideCropFilter || 'all').toLowerCase() === c.toLowerCase();
    return `
      <button type="button" onclick="setGuideCropFilter('${c}')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition ${active ? 'bg-foliage-900 text-white shadow-xs' : 'bg-foliage-50 text-foliage-900 hover:bg-foliage-100'}">
        ${escapeHtml(label)}
      </button>
    `;
  }).join('');
}

function renderDiseaseGuide() {
  const grid = document.getElementById('guideCardsGrid');
  if (!grid) return;
  const lang = state.lang;
  const allClassKeys = getActiveGuideClasses();

  const filtered = allClassKeys.filter(k => {
    const crop = getCropFromClass(k);
    if (state.guideCropFilter && state.guideCropFilter !== 'all') {
      if (crop.toLowerCase() !== state.guideCropFilter.toLowerCase()) return false;
    }
    if (state.guideSearchQuery) {
      const info = getDiseaseInfo(k);
      const nameEn = (info.name.en || '').toLowerCase();
      const nameHi = (info.name.hi || '').toLowerCase();
      const symptomsEn = (info.symptoms.en || '').toLowerCase();
      const q = state.guideSearchQuery;
      if (!nameEn.includes(q) && !nameHi.includes(q) && !symptomsEn.includes(q) && !k.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const countBadge = document.getElementById('guideCountBadge');
  if (countBadge) {
    countBadge.textContent = lang === 'hi'
      ? `${filtered.length} / ${allClassKeys.length} श्रेणियां`
      : `${filtered.length} ${filtered.length === 1 ? 'Class' : 'Classes'}`;
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full py-12 text-center text-gray-500 font-semibold text-sm glass-card rounded-3xl">
        No crop diseases found matching "${escapeHtml(state.guideSearchQuery)}".
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(key => {
    const d = getDiseaseInfo(key);
    const crop = getCropFromClass(key);
    const safeId = key.replace(/[^a-zA-Z0-9]/g, '_');
    const encodedKey = encodeURIComponent(key);
    return `
      <article class="glass-card glass-card-interactive rounded-3xl overflow-hidden flex flex-col group">
        <div class="relative h-48 bg-foliage-950/15 border-b border-foliage-900/10 overflow-hidden">
          <img src="${API_BASE}/api/sample/${encodedKey}" alt="${escapeHtml(d.name.en)}" loading="lazy" class="w-full h-full object-cover block group-hover:scale-105 transition-transform duration-500" onerror="this.classList.add('hidden'); const c = this.parentElement.querySelector('canvas'); if(c) { c.classList.remove('hidden'); drawStylizedBananaLeaf(c, '${escapeHtml(key)}', 480, 260); }" />
          <canvas id="guide-canvas-${safeId}" class="w-full h-full object-cover hidden"></canvas>
          <div class="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15 pointer-events-none"></div>
          <span class="absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-bold shadow-xs ${d.badgeClass}">
            ${escapeHtml(d.severity[lang])}
          </span>
          <span class="absolute bottom-2.5 left-3 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-foliage-950/85 text-white backdrop-blur-sm border border-white/15 shadow-xs">
            ${escapeHtml(crop)}
          </span>
        </div>
        <div class="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
          <div class="space-y-3">
            <h4 class="text-base sm:text-lg font-extrabold text-foliage-900 leading-snug">${escapeHtml(d.name[lang])}</h4>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-foliage-800">${I18N[lang].symptomsHeading}</p>
              <p class="text-xs sm:text-sm text-gray-700 mt-1 leading-relaxed">${escapeHtml(d.symptoms[lang])}</p>
            </div>
            <div class="pt-2 border-t border-gray-100">
              <p class="text-xs font-bold uppercase tracking-wider text-foliage-800">${I18N[lang].actionHeading}</p>
              <p class="text-xs sm:text-sm text-gray-800 font-medium mt-1 leading-relaxed">${escapeHtml(d.action[lang])}</p>
            </div>
          </div>
          <button type="button" onclick="tryGuideSample('${escapeHtml(key)}')" class="w-full py-2.5 px-4 rounded-xl bg-foliage-50 hover:bg-foliage-900 hover:text-white text-foliage-900 font-bold text-xs transition border border-foliage-900/15 flex items-center justify-center gap-2">
            <span>${lang === 'hi' ? 'सिस्टम रिस्पॉन्स स्कैनर में इस नमूने का परीक्षण करें →' : 'Test this sample in System Response Scanner →'}</span>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function tryGuideSample(key) {
  switchTab('scan');
  loadDemoLeaf(key);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
