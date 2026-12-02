/* =========================================================================
   PhytoVision PRO — App Bootstrap, Partial Loader, Router & Backend Health
   ========================================================================= */

async function loadPagePartials() {
  const mounts = [
    { id: 'page-scan', url: '/static/pages/scan.html?v=9' },
    { id: 'page-dashboard', url: '/static/pages/dashboard.html?v=9' },
    { id: 'page-guide', url: '/static/pages/guide.html?v=9' }
  ];

  await Promise.all(
    mounts.map(async ({ id, url }) => {
      const target = document.getElementById(id);
      if (!target) return;
      const res = await fetch(`${API_BASE}${url}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);
      target.innerHTML = await res.text();
    })
  );
}

function getTabFromPathname() {
  const p = (window.location.pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  if (p.endsWith('/dashboard')) return 'dashboard';
  if (p.endsWith('/guide')) return 'guide';
  return 'scan';
}

function updateHeaderTitles() {
  const lang = state.lang;
  const titleMap = {
    scan: ['scanTitle', 'scanSubtitle'],
    dashboard: ['dashTitle', 'dashSubtitle'],
    guide: ['guideTitle', 'guideSubtitle']
  };
  const [tKey, sKey] = titleMap[state.activeTab] || titleMap.scan;
  const titleEl = document.getElementById('headerTitle');
  const subEl = document.getElementById('headerSubtitle');
  if (titleEl) titleEl.textContent = I18N[lang][tKey];
  if (subEl) subEl.textContent = I18N[lang][sKey];
}

function updateModeUI() {
  const { ready, classCount, checked } = state.healthStatus;
  const lang = state.lang;

  const headerDot = document.getElementById('headerHealthDot');
  const headerText = document.getElementById('headerHealthText');
  const sidebarDot = document.getElementById('sidebarHealthDot');
  const sidebarText = document.getElementById('sidebarHealthText');
  const sidebarDetail = document.getElementById('sidebarModelDetail');

  let text = '';
  let dotClass = '';

  if (!checked) {
    text = lang === 'hi' ? 'लोकल MobileNetV2 • जांच जारी...' : 'Local MobileNetV2 • Checking...';
    dotClass = 'status-beacon w-2 h-2 rounded-full bg-amber-400 text-amber-400 shrink-0';
  } else if (ready) {
    text = lang === 'hi'
      ? `लोकल MobileNetV2 • ${classCount} श्रेणियां तैयार`
      : `Local MobileNetV2 • ${classCount} Classes Ready`;
    dotClass = 'status-beacon w-2 h-2 rounded-full bg-emerald-500 text-emerald-500 shrink-0';
  } else {
    text = lang === 'hi' ? 'लोकल इंजन ऑफलाइन (डेमो मोड)' : 'Local Engine Offline (Demo Mode)';
    dotClass = 'status-beacon w-2 h-2 rounded-full bg-amber-500 text-amber-500 shrink-0';
  }

  if (headerDot) headerDot.className = dotClass;
  if (headerText) headerText.textContent = text;
  if (sidebarDot) sidebarDot.className = dotClass.replace('w-2 h-2', 'w-2.5 h-2.5');
  if (sidebarText) sidebarText.textContent = text;
  if (sidebarDetail) {
    sidebarDetail.textContent = lang === 'hi'
      ? '224×224 RGB • Grad-CAM सक्रिय'
      : '224×224 RGB • Grad-CAM Active';
  }
}

function switchTab(tabId, updateUrl = true) {
  const validTab = ['scan', 'dashboard', 'guide'].includes(tabId) ? tabId : 'scan';
  state.activeTab = validTab;

  document.querySelectorAll('.tab-section').forEach(sec => sec.classList.add('hidden'));
  const activeSec = document.getElementById(`section-${validTab}`);
  if (activeSec) {
    activeSec.classList.remove('hidden');
    activeSec.classList.remove('animate-fade-in');
    void activeSec.offsetWidth;
    activeSec.classList.add('animate-fade-in');
  }

  document.querySelectorAll('.nav-btn').forEach(btn => {
    const isCurrent = btn.getAttribute('data-nav') === validTab;
    btn.className = isCurrent
      ? 'nav-btn w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl text-left font-semibold transition-all duration-200 bg-white/15 text-white shadow-sm border border-white/15'
      : 'nav-btn w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl text-left font-semibold transition-all duration-200 text-foliage-100/80 hover:bg-white/10 hover:text-white border border-transparent';
  });

  document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
    const isCurrent = btn.getAttribute('data-mobile-nav') === validTab;
    btn.className = isCurrent
      ? 'mobile-nav-btn flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-foliage-900 bg-foliage-100 font-bold min-w-[68px]'
      : 'mobile-nav-btn flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-gray-500 font-semibold min-w-[68px]';
  });

  if (updateUrl && window.location.protocol !== 'file:' && window.history && window.history.replaceState) {
    const targetPath = validTab === 'scan' ? '/' : `/${validTab}`;
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(null, '', targetPath);
    }
  }

  updateHeaderTitles();
  if (validTab === 'dashboard') renderDashboard();
  else if (validTab === 'guide') renderDiseaseGuide();
}

function bindScannerDropZone() {
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('leafFileInput');
  if (!dropZone || !fileInput) return;

  dropZone.addEventListener('click', () => {
    if (!state.currentImageLoaded) fileInput.click();
  });
  fileInput.addEventListener('change', e => {
    if (e.target.files && e.target.files[0]) handleUploadedFile(e.target.files[0]);
  });
  dropZone.addEventListener('dragover', e => {
    e.preventDefault();
    dropZone.classList.add('border-foliage-800', 'bg-foliage-100/60');
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('border-foliage-800', 'bg-foliage-100/60');
  });
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('border-foliage-800', 'bg-foliage-100/60');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleUploadedFile(e.dataTransfer.files[0]);
  });
}

function checkBackendHealth() {
  fetch(`${API_BASE}/api/health`)
    .then(r => r.json())
    .then(data => {
      const classes = (data && Array.isArray(data.classes)) ? data.classes : [];
      state.healthStatus = {
        ready: Boolean(data && data.model_ready),
        classCount: classes.length || 38,
        checked: true
      };
      if (data && data.model_ready) {
        // Local FastAPI MobileNetV2 active
      }
      if (classes.length > 0) {
        state.activeClasses = classes;
        renderGuideCropPills();
        renderDiseaseGuide();
      }
      updateModeUI();
    })
    .catch(() => {
      state.healthStatus = { ready: false, classCount: 38, checked: true };
      updateModeUI();
    });
}

function fetchDatasetStats() {
  fetch(`${API_BASE}/api/dataset-stats`)
    .then(r => r.json())
    .then(stats => {
      if (!stats) return;
      state.datasetClassCounts = stats.class_counts || null;
      state.modelMetrics = stats.metrics || null;
      if (stats.metrics && stats.metrics.summary) {
        const acc = stats.metrics.summary.Accuracy;
        const badge = document.getElementById('valAccuracyBadge');
        if (badge && acc) badge.textContent = `${(acc * 100).toFixed(2)}% Val Accuracy`;
      }
      renderDashboard();
    })
    .catch(() => {});
}

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') closePlotModal();
});

window.addEventListener('popstate', () => {
  switchTab(getTabFromPathname(), false);
});

window.addEventListener('DOMContentLoaded', async () => {
  loadPersistedState();

  try {
    await loadPagePartials();
  } catch (err) {
    console.error('Partial load error:', err);
    showToast('Failed to load page modules. Refresh to retry.');
    return;
  }

  bindScannerDropZone();
  initTheme();
  setLanguage(state.lang);
  if (typeof updateConfidenceThreshold === 'function') {
    updateConfidenceThreshold(Math.round(state.confidenceThreshold * 100));
  }
  updateModeUI();
  renderGuideCropPills();
  renderDiseaseGuide();
  renderDashboard();

  const initialTab = getTabFromPathname();
  switchTab(initialTab, false);

  checkBackendHealth();
  fetchDatasetStats();
});
