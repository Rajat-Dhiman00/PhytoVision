/* =========================================================================
   PhytoVision PRO — Bilingual I18N Dictionary (English / हिन्दी)
   ========================================================================= */

const I18N = {
  en: {
    appSubtitle: 'MobileNetV2 Leaf Doctor',
    navScan: 'Scan Leaf',
    navDashboard: 'Farm Dashboard',
    navGuide: 'Disease Guide',
    navScanShort: 'Scan',
    navDashShort: 'Farm',
    navGuideShort: 'Guide',
    engineStatus: 'System Response Engine',
    themeDarkShort: 'Bio-Lab',
    themeLightShort: 'Daylight',
    workstationLabel: 'Bio-Imaging Specimen Stage',
    scanTitle: 'Scan Plant Leaf',
    scanSubtitle: 'System response leaf disease diagnosis with Grad-CAM attention',
    dashTitle: 'Farm Dashboard',
    dashSubtitle: 'Overview of scanned leaves, disease trends, and field logs',
    guideTitle: 'Disease Guide',
    guideSubtitle: 'Field reference for 38 crop disease symptoms and photography tips',
    uploadHeading: 'Tap to take photo or upload leaf image',
    uploadSub: 'Drag & drop JPG/PNG here, use live camera, or test samples below',
    choosePhotoBtn: 'Choose / Capture Photo',
    useWebcamBtn: 'Use Webcam',
    changePhoto: 'Change',
    showGradCam: 'Show Grad-CAM Heatmap',
    hideGradCam: 'Hide Grad-CAM Heatmap',
    modeOverlay: 'Overlay',
    modeSplit: 'Split Compare',
    heatmapBlend: 'Blend:',
    splitPosition: 'Split:',
    attentionLegend: 'Attention:',
    highFocus: 'High',
    quickDemoTitle: 'Quick-Test Demo Samples',
    testLowConfBtn: 'Test <60% Blurry Photo',
    thresholdLabel: 'Safety Threshold:',
    analyzeBtn: 'Analyze Leaf',
    analyzingStep1: 'Preprocessing 224×224 Leaf...',
    analyzingStep2: 'Running System Response Inference...',
    analyzingStep3: 'Generating Grad-CAM Heatmap...',
    readyTitle: 'Ready for System Response',
    readyDesc: 'Upload a plant leaf photo, use the live camera, or select one of the quick-test samples on the left, then tap Analyze Leaf to view system response predictions, Grad-CAM attention, and field action advice.',
    readyFeat1: 'Auto-warns on unclear photos',
    readyFeat2: 'Highlights leaf lesion zones',
    noPlantTitle: 'No Plant Foliage Detected',
    noPlantMsg: 'The submitted frame does not appear to contain plant foliage. Please point the camera or upload a clear photo of a single crop leaf.',
    lowConfTitle: 'Low Confidence — Retake Photo',
    lowConfMsg: 'The system response confidence is below the safety threshold. Please retake a clearer, well-lit photo focusing on a single plant leaf in natural daylight.',
    primaryDiagnosis: 'Primary Diagnosis',
    confidence: 'Confidence',
    top3Title: 'Top-3 Model Predictions',
    symptomsHeading: 'Symptoms',
    actionHeading: 'Recommended Field Action',
    plotInputPlaceholder: 'Plot / Field Name (e.g. Plot A - North)',
    saveLogBtn: 'Save to Farm Log',
    savedLogBtn: 'Saved to Farm Log',
    downloadReportBtn: 'Download Report',
    disclaimer: 'Educational guidance only. Confirm diagnosis and treatment with a local agricultural specialist.',
    kpiTotal: 'Total Scanned',
    kpiTotalSub: 'Logged leaf inspections',
    kpiHealthy: 'Healthy Plants',
    kpiHealthySub: 'No disease detected',
    kpiAlerts: 'Disease Alerts',
    kpiAlertsSub: 'Active symptomatic leaves',
    kpiHighRisk: 'High-Risk / Blight',
    kpiAccuracySub: 'Blight, Rust & Scab cases',
    chartTitle: 'Disease Distribution',
    chartSub: 'Comparison across logged plant leaf scans',
    newScanShort: 'New Scan',
    weatherTag: 'Fungal Risk Advisory',
    weatherHeadline: 'Elevated Moisture — Watch for Blight & Rust',
    weatherBody: 'Warm temperatures and extended leaf wetness accelerate fungal spore germination (Blight, Rust, Scab & Leaf Spot). Inspect undersides of leaves and avoid evening overhead irrigation.',
    humidity: 'Humidity',
    temp: 'Temp',
    fungalRisk: 'Risk',
    riskElevated: 'High',
    historyTitle: 'Recent Scan History',
    historySub: 'Saved locally on this device',
    exportCsvBtn: 'Export CSV',
    exportJsonBtn: 'Export JSON',
    plotsTitle: 'Training & Evaluation Plots',
    photoTipsTitle: 'How to Take a Good Leaf Photo',
    photoTipsSub: 'Follow these 4 steps for accurate MobileNetV2 predictions above 60% confidence',
    tip1Title: 'Natural Daylight',
    tip1Desc: 'Shoot in bright, even outdoor light. Avoid dark dusk or harsh flash.',
    tip2Title: 'Focus on Single Leaf',
    tip2Desc: 'Fill the frame with one leaf showing the spots or streaks clearly.',
    tip3Title: 'Avoid Harsh Shadows',
    tip3Desc: 'Ensure your hand or phone does not cast a dark shadow on the leaf.',
    tip4Title: 'Keep Camera Steady',
    tip4Desc: 'Hold 20–30 cm away and tap to focus so lesion edges stay sharp.',
    guideCatalogTitle: 'Crop Disease Catalog',
    guideCatalogSub: 'Browse 38 plant diseases across 14 crops with symptoms & field treatment guidance',
    guideSearchPlaceholder: 'Search disease, crop or symptom...',
    noLogsEmpty: 'No scan records match this filter yet.',
    deleteLabel: 'Delete',
    clearAllLabel: 'Clear All',
    allFilterLabel: 'All'
  },
  hi: {
    appSubtitle: 'MobileNetV2 पत्ती रोग सहायक',
    navScan: 'पत्ती स्कैन करें',
    navDashboard: 'खेत डैशबोर्ड',
    navGuide: 'रोग मार्गदर्शिका',
    navScanShort: 'स्कैन',
    navDashShort: 'खेत',
    navGuideShort: 'गाइड',
    engineStatus: 'सिस्टम रिस्पॉन्स इंजन',
    themeDarkShort: 'बायो-लैब',
    themeLightShort: 'दिन का मोड',
    workstationLabel: 'बायो-इमेजिंग नमूना स्टेज',
    scanTitle: 'फसल की पत्ती स्कैन करें',
    scanSubtitle: 'Grad-CAM हीटमैप के साथ सिस्टम रिस्पॉन्स रोग पहचान',
    dashTitle: 'खेत डैशबोर्ड',
    dashSubtitle: 'स्कैन की गई पत्तियों, रोग रुझानों और खेत रिकॉर्ड का सारांश',
    guideTitle: 'रोग मार्गदर्शिका',
    guideSubtitle: '38 फसल रोगों के लक्षण और सही फोटो लेने के टिप्स',
    uploadHeading: 'फोटो लेने या पत्ती की तस्वीर अपलोड करने के लिए टैप करें',
    uploadSub: 'JPG/PNG यहाँ खींचें, लाइव कैमरा खोलें या नीचे दिए नमूने चुनें',
    choosePhotoBtn: 'फोटो चुनें / कैमरा खोलें',
    useWebcamBtn: 'वेबकैम खोलें',
    changePhoto: 'बदलें',
    showGradCam: 'Grad-CAM हीटमैप दिखाएं',
    hideGradCam: 'Grad-CAM हीटमैप छुपाएं',
    modeOverlay: 'ओवरले',
    modeSplit: 'तुलना (Split)',
    heatmapBlend: 'तीव्रता:',
    splitPosition: 'विभाजन:',
    attentionLegend: 'ध्यान क्षेत्र:',
    highFocus: 'उच्च',
    quickDemoTitle: 'त्वरित परीक्षण नमूने (Demo)',
    testLowConfBtn: '<60% धुंधली फोटो जांचें',
    thresholdLabel: 'सुरक्षा सीमा:',
    analyzeBtn: 'पत्ती का विश्लेषण करें',
    analyzingStep1: '224×224 छवि तैयार की जा रही है...',
    analyzingStep2: 'सिस्टम रिस्पॉन्स मॉडल चल रहा है...',
    analyzingStep3: 'Grad-CAM हीटमैप बन रहा है...',
    readyTitle: 'सिस्टम रिस्पॉन्स के लिए तैयार',
    readyDesc: 'फसल की पत्ती की फोटो अपलोड करें, लाइव कैमरा उपयोग करें, या बाईं ओर से कोई नमूना चुनें, फिर सिस्टम रिस्पॉन्स परिणाम और खेत सलाह देखने के लिए "पत्ती का विश्लेषण करें" पर टैप करें।',
    readyFeat1: 'अस्पष्ट फोटो पर स्वतः चेतावनी',
    readyFeat2: 'पत्ती के संक्रमित हिस्से दिखाता है',
    noPlantTitle: 'कोई पौधे की पत्ती नहीं मिली',
    noPlantMsg: 'इस तस्वीर में फसल या पौधे की पत्ती दिखाई नहीं दे रही है। कृपया कैमरे के सामने एक साफ पत्ती रखें या पत्ती की फोटो अपलोड करें।',
    lowConfTitle: 'कम विश्वसनीयता — दोबारा फोटो लें',
    lowConfMsg: 'सिस्टम रिस्पॉन्स की विश्वसनीयता सुरक्षा सीमा से कम है। कृपया प्राकृतिक दिन की रोशनी में एक ही पत्ती पर फोकस करके साफ फोटो दोबारा लें।',
    primaryDiagnosis: 'मुख्य पहचान',
    confidence: 'विश्वसनीयता',
    top3Title: 'शीर्ष-3 मॉडल अनुमान',
    symptomsHeading: 'लक्षण',
    actionHeading: 'अनुशंसित खेत कार्रवाई',
    plotInputPlaceholder: 'खेत / प्लॉट का नाम (जैसे प्लॉट A - उत्तर)',
    saveLogBtn: 'खेत लॉग में सहेजें',
    savedLogBtn: 'खेत लॉग में सहेजा गया',
    downloadReportBtn: 'रिपोर्ट डाउनलोड करें',
    disclaimer: 'केवल शैक्षिक मार्गदर्शन के लिए। निदान और उपचार की पुष्टि स्थानीय कृषि विशेषज्ञ से करें।',
    kpiTotal: 'कुल स्कैन',
    kpiTotalSub: 'दर्ज पत्ती निरीक्षण',
    kpiHealthy: 'स्वस्थ पौधे',
    kpiHealthySub: 'कोई रोग नहीं मिला',
    kpiAlerts: 'रोग अलर्ट',
    kpiAlertsSub: 'लक्षण वाली पत्तियां',
    kpiHighRisk: 'उच्च जोखिम (ब्लाइट/रस्ट)',
    kpiAccuracySub: 'ब्लाइट, रस्ट और स्कैब मामले',
    chartTitle: 'रोग वितरण चार्ट',
    chartSub: 'सभी दर्ज फसल पत्ती स्कैन की तुलना',
    newScanShort: 'नया स्कैन',
    weatherTag: 'फफूंद जोखिम सलाह',
    weatherHeadline: 'अधिक नमी — ब्लाइट और रस्ट से सावधान रहें',
    weatherBody: 'गर्म तापमान और सुबह की ओस फफूंद के फैलाव को बढ़ाती है। पत्तियों के निचले हिस्से की जांच करें और शाम के समय ऊपर से सिंचाई से बचें।',
    humidity: 'नमी',
    temp: 'तापमान',
    fungalRisk: 'जोखिम',
    riskElevated: 'उच्च',
    historyTitle: 'हालिया स्कैन इतिहास',
    historySub: 'इस डिवाइस पर सुरक्षित',
    exportCsvBtn: 'CSV निर्यात',
    exportJsonBtn: 'JSON निर्यात',
    plotsTitle: 'मॉडल प्रशिक्षण और मूल्यांकन ग्राफ़',
    photoTipsTitle: 'पत्ती की अच्छी फोटो कैसे लें',
    photoTipsSub: '60% से अधिक सटीकता के लिए इन 4 चरणों का पालन करें',
    tip1Title: 'प्राकृतिक दिन की रोशनी',
    tip1Desc: 'उज्ज्वल बाहरी रोशनी में फोटो लें। अंधेरे या तेज फ्लैश से बचें।',
    tip2Title: 'एक ही पत्ती पर फोकस',
    tip2Desc: 'फ्रेम में एक पत्ती रखें ताकि धब्बे या धारियां स्पष्ट दिखें।',
    tip3Title: 'गहरी परछाई से बचें',
    tip3Desc: 'ध्यान रखें कि आपके हाथ या फोन की परछाई पत्ती पर न पड़े।',
    tip4Title: 'कैमरा स्थिर रखें',
    tip4Desc: '20–30 सेमी दूरी रखें और साफ फोकस के लिए स्क्रीन पर टैप करें।',
    guideCatalogTitle: 'फसल रोग सूची',
    guideCatalogSub: '14 फसलों में 38 पौधों के रोगों के लक्षण और खेत उपचार मार्गदर्शन देखें',
    guideSearchPlaceholder: 'रोग, फसल या लक्षण खोजें...',
    noLogsEmpty: 'इस फ़िल्टर के लिए अभी कोई स्कैन रिकॉर्ड नहीं है।',
    deleteLabel: 'हटाएं',
    clearAllLabel: 'सभी हटाएं',
    allFilterLabel: 'सभी'
  }
};

function applyTranslations(lang = state.lang) {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (I18N[lang] && I18N[lang][key]) {
      el.textContent = I18N[lang][key];
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (I18N[lang] && I18N[lang][key]) {
      el.setAttribute('placeholder', I18N[lang][key]);
    }
  });
}

function setLanguage(lang) {
  state.lang = lang === 'hi' ? 'hi' : 'en';
  saveConfigToStorage();

  const enBtn = document.getElementById('langEnBtn');
  const hiBtn = document.getElementById('langHiBtn');
  if (enBtn && hiBtn) {
    if (state.lang === 'en') {
      enBtn.className = 'px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all bg-foliage-900 text-white shadow-sm';
      hiBtn.className = 'px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all text-foliage-900 hover:bg-foliage-100';
    } else {
      hiBtn.className = 'px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all bg-foliage-900 text-white shadow-sm';
      enBtn.className = 'px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all text-foliage-900 hover:bg-foliage-100';
    }
  }

  applyTranslations(state.lang);
  if (typeof updateHeaderTitles === 'function') updateHeaderTitles();
  if (typeof updateModeUI === 'function') updateModeUI();
  if (typeof applyGradCamVisualState === 'function') applyGradCamVisualState();
  if (typeof updateConfidenceThreshold === 'function') {
    updateConfidenceThreshold(Math.round((state.confidenceThreshold || 0.60) * 100));
  }

  if (state.lastPrediction && typeof displayPredictionResult === 'function') {
    displayPredictionResult(state.lastPrediction);
  }
  if (typeof renderDashboard === 'function') renderDashboard();
  if (typeof renderGuideCropPills === 'function') renderGuideCropPills();
  if (typeof renderDiseaseGuide === 'function') renderDiseaseGuide();
}
