/* =========================================================================
   PhytoVision PRO — Shared State, PlantVillage Knowledge Base & Utilities
   ========================================================================= */

const API_BASE = window.location.protocol === 'file:' ? 'http://127.0.0.1:8000' : '';
const STORAGE_LOGS_KEY = 'phytovision_logs_v1';
const STORAGE_LANG_KEY = 'phytovision_lang';
const STORAGE_THEME_KEY = 'phytovision_theme';
const STORAGE_THRESHOLD_KEY = 'phytovision_threshold';

let state = {
  lang: 'en',
  theme: 'light',
  activeTab: 'scan',
  historyFilter: 'all',
  confidenceThreshold: 0.60,
  currentImageLoaded: false,
  currentSampleType: null,
  uploadedBlob: null,
  drawRect: { dx: 0, dy: 0, drawW: 640, drawH: 480 },
  currentHotspots: [],
  gradCamVisible: false,
  gradCamMode: 'overlay',
  gradCamOpacity: 0.85,
  gradCamSplitPct: 55,
  lastPrediction: null,
  lastPredictionSaved: false,
  logs: [],
  activeClasses: [],
  guideCropFilter: 'all',
  guideSearchQuery: '',
  datasetClassCounts: null,
  modelMetrics: null,
  healthStatus: { ready: false, classCount: 38, checked: false }
};

window.AppState = state;
let diseaseChartInstance = null;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatClassName(raw) {
  if (!raw) return 'Unknown';
  return raw.replace(/___/g, ' - ').replace(/_/g, ' ').replace(/\s+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim();
}

function getDiseaseInfo(key) {
  const safeKey = key || 'Tomato___healthy';
  const lower = safeKey.toLowerCase();
  const formatted = formatClassName(safeKey);
  const isHealthy = lower.includes('healthy');
  const isHighRisk = lower.includes('blight') || lower.includes('scab') || lower.includes('rust') || lower.includes('rot') || lower.includes('virus');

  return {
    id: lower,
    name: {
      en: formatted,
      hi: isHealthy ? `${formatted} (स्वस्थ)` : formatted
    },
    severity: isHealthy
      ? { en: 'Healthy / No Disease', hi: 'स्वस्थ / कोई रोग नहीं' }
      : isHighRisk
        ? { en: 'Potentially Significant', hi: 'संभावित रूप से गंभीर' }
        : { en: 'Variable Severity', hi: 'परिवर्तनशील गंभीरता' },
    badgeClass: isHealthy
      ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
      : isHighRisk
        ? 'bg-red-100 text-red-900 border border-red-300'
        : 'bg-amber-100 text-amber-900 border border-amber-300',
    chartColor: isHealthy ? '#059669' : isHighRisk ? '#DC2626' : '#D97706',
    symptoms: {
      en: isHealthy ? 'Leaf displays features of healthy foliage without evident lesions.' : `Leaf features correspond to ${formatted} symptoms.`,
      hi: isHealthy ? 'पत्ती बिना किसी धब्बे के स्वस्थ दिखती है।' : `पत्ती पर ${formatted} के लक्षण दिखाई देते हैं।`
    },
    action: {
      en: isHealthy ? 'Continue regular crop monitoring, balanced fertilization, and irrigation.' : `Inspect crop for ${formatted}, isolate diseased foliage, and consult local extension guidance.`,
      hi: isHealthy ? 'नियमित फसल निगरानी, संतुलित उर्वरक और सिंचाई जारी रखें।' : `${formatted} के लिए प्रभावित पौधों की जांच करें और स्थानीय कृषि विशेषज्ञ से उचित उपचार लें।`
    }
  };
}

function loadPersistedState() {
  try {
    const savedLogs = localStorage.getItem(STORAGE_LOGS_KEY);
    state.logs = savedLogs ? JSON.parse(savedLogs) : [];

    const savedLang = localStorage.getItem(STORAGE_LANG_KEY);
    if (savedLang === 'hi' || savedLang === 'en') state.lang = savedLang;

    const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
    if (savedTheme === 'dark' || savedTheme === 'light') state.theme = savedTheme;

    const savedThreshold = parseFloat(localStorage.getItem(STORAGE_THRESHOLD_KEY));
    if (Number.isFinite(savedThreshold) && savedThreshold >= 0.40 && savedThreshold <= 0.85) {
      state.confidenceThreshold = savedThreshold;
    }
  } catch (err) {
    console.error('Storage load error:', err);
    state.logs = [];
  }
}

function saveLogsToStorage() {
  try {
    localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(state.logs));
  } catch (err) {
    console.error('Storage save error:', err);
  }
}

function saveConfigToStorage() {
  try {
    localStorage.setItem(STORAGE_LANG_KEY, state.lang);
    localStorage.setItem(STORAGE_THEME_KEY, state.theme);
    localStorage.setItem(STORAGE_THRESHOLD_KEY, String(state.confidenceThreshold.toFixed(2)));
  } catch (err) {
    console.error('Config save error:', err);
  }
}

let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  const msgEl = document.getElementById('toastMsg');
  if (!toast || !msgEl) return;

  msgEl.textContent = message;
  toast.classList.remove('translate-y-[-140%]', 'opacity-0');
  toast.classList.add('translate-y-0', 'opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('translate-y-[-140%]', 'opacity-0');
    toast.classList.remove('translate-y-0', 'opacity-100');
  }, 2900);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
