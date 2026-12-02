/* =========================================================================
   PhytoVision PRO — Dual-Theme Controller (Dark Bio-Lab / Daylight Field)
   ========================================================================= */

function applyTheme(theme) {
  state.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', state.theme);

  const sunIcon = document.getElementById('themeIconSun');
  const moonIcon = document.getElementById('themeIconMoon');
  const labelEl = document.getElementById('themeToggleLabel');

  if (state.theme === 'dark') {
    if (sunIcon) sunIcon.classList.remove('hidden');
    if (moonIcon) moonIcon.classList.add('hidden');
    if (labelEl) {
      labelEl.setAttribute('data-i18n', 'themeLightShort');
      labelEl.textContent = I18N[state.lang].themeLightShort;
    }
  } else {
    if (sunIcon) sunIcon.classList.add('hidden');
    if (moonIcon) moonIcon.classList.remove('hidden');
    if (labelEl) {
      labelEl.setAttribute('data-i18n', 'themeDarkShort');
      labelEl.textContent = I18N[state.lang].themeDarkShort;
    }
  }

  // Re-style Chart.js axes/gridlines for active theme
  if (typeof diseaseChartInstance !== 'undefined' && diseaseChartInstance) {
    diseaseChartInstance.destroy();
    diseaseChartInstance = null;
    if (typeof renderDashboard === 'function') {
      renderDashboard();
    }
  }
}

function initTheme() {
  applyTheme(state.theme);
}

function toggleTheme() {
  const next = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  saveConfigToStorage();
}
