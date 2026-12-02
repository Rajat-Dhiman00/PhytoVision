/* =========================================================================
   PhytoVision PRO — Specimen Canvas Framing & Grad-CAM Heatmap / Split Compare
   ========================================================================= */

function drawSpecimenImageOnCanvas(canvas, img) {
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');

  // Blurred ambient backdrop so square photos never show harsh side pillarbars
  const coverScale = Math.max(canvas.width / img.width, canvas.height / img.height);
  const bgW = img.width * coverScale;
  const bgH = img.height * coverScale;
  ctx.save();
  ctx.filter = 'blur(22px) brightness(0.45) saturate(1.15)';
  ctx.drawImage(img, (canvas.width - bgW) / 2 - 16, (canvas.height - bgH) / 2 - 16, bgW + 32, bgH + 32);
  ctx.restore();

  ctx.fillStyle = 'rgba(7, 26, 18, 0.24)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
  const drawW = Math.round(img.width * scale);
  const drawH = Math.round(img.height * scale);
  const dx = Math.round((canvas.width - drawW) / 2);
  const dy = Math.round((canvas.height - drawH) / 2);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 24;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();

  ctx.strokeStyle = 'rgba(167, 243, 208, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(dx + 0.5, dy + 0.5, drawW - 1, drawH - 1);
  state.drawRect = { dx, dy, drawW, drawH };
}

function drawStylizedBananaLeaf(canvas, type, width = 640, height = 480) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const hotspots = [];
  state.drawRect = { dx: 0, dy: 0, drawW: width, drawH: height };

  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, type === 'low_confidence' ? '#1d241f' : '#163427');
  bgGrad.addColorStop(1, type === 'low_confidence' ? '#101512' : '#0C2118');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  if (type === 'low_confidence') ctx.filter = 'blur(7px) brightness(0.65)';

  ctx.beginPath();
  ctx.moveTo(width * 0.1, height * 0.52);
  ctx.bezierCurveTo(width * 0.22, height * 0.14, width * 0.72, height * 0.12, width * 0.92, height * 0.48);
  ctx.bezierCurveTo(width * 0.75, height * 0.88, width * 0.22, height * 0.86, width * 0.1, height * 0.52);
  ctx.closePath();

  const leafGrad = ctx.createLinearGradient(width * 0.1, height * 0.2, width * 0.9, height * 0.8);
  leafGrad.addColorStop(0, '#2D6A4F');
  leafGrad.addColorStop(0.5, '#40916C');
  leafGrad.addColorStop(1, '#52B788');
  ctx.fillStyle = leafGrad;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(216, 243, 220, 0.22)';
  ctx.lineWidth = 1.6;
  for (let x = width * 0.14; x < width * 0.9; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, height * 0.5);
    ctx.lineTo(x + 26, height * 0.12);
    ctx.moveTo(x, height * 0.5);
    ctx.lineTo(x + 26, height * 0.88);
    ctx.stroke();
  }

  ctx.strokeStyle = '#B7E4C7';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(width * 0.08, height * 0.52);
  ctx.quadraticCurveTo(width * 0.5, height * 0.49, width * 0.91, height * 0.48);
  ctx.stroke();

  if (type === 'cordana') {
    [{ x: 0.36, y: 0.34, rx: 34, ry: 20, rot: -0.25 }, { x: 0.58, y: 0.64, rx: 40, ry: 22, rot: 0.2 }, { x: 0.70, y: 0.37, rx: 28, ry: 17, rot: -0.15 }].forEach(s => {
      ctx.save();
      ctx.translate(width * s.x, height * s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = 'rgba(233, 196, 106, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, 0, s.rx + 8, s.ry + 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5C3A21';
      ctx.beginPath();
      ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A89F91';
      ctx.beginPath();
      ctx.ellipse(0, 0, s.rx * 0.64, s.ry * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      hotspots.push({ x: s.x, y: s.y, r: 0.14, intensity: 0.95 });
    });
  } else if (type === 'sigatoka') {
    [{ x: 0.34, y: 0.34, w: 72, h: 13, rot: -0.15 }, { x: 0.56, y: 0.32, w: 80, h: 15, rot: -0.10 }, { x: 0.52, y: 0.64, w: 88, h: 17, rot: 0.14 }].forEach(st => {
      ctx.save();
      ctx.translate(width * st.x, height * st.y);
      ctx.rotate(st.rot);
      ctx.fillStyle = 'rgba(244, 162, 97, 0.65)';
      ctx.fillRect(-st.w / 2 - 4, -st.h / 2 - 3, st.w + 8, st.h + 6);
      ctx.fillStyle = '#2B1B17';
      ctx.fillRect(-st.w / 2, -st.h / 2, st.w, st.h);
      ctx.restore();
      hotspots.push({ x: st.x, y: st.y, r: 0.15, intensity: 1.0 });
    });
  } else if (type === 'pestalotiopsis') {
    [{ x: 0.30, y: 0.40, r: 24 }, { x: 0.62, y: 0.30, r: 30 }, { x: 0.72, y: 0.60, r: 32 }].forEach(p => {
      ctx.fillStyle = 'rgba(138, 90, 68, 0.85)';
      ctx.beginPath();
      ctx.arc(width * p.x, height * p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C4B7A6';
      ctx.beginPath();
      ctx.arc(width * p.x + 3, height * p.y - 2, p.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      hotspots.push({ x: p.x, y: p.y, r: 0.14, intensity: 0.9 });
    });
  } else if (type === 'low_confidence') {
    ctx.fillStyle = 'rgba(70, 50, 35, 0.55)';
    ctx.beginPath();
    ctx.arc(width * 0.56, height * 0.45, 25, 0, Math.PI * 2);
    ctx.fill();
    hotspots.push({ x: 0.56, y: 0.45, r: 0.18, intensity: 0.6 });
  } else {
    hotspots.push({ x: 0.5, y: 0.5, r: 0.22, intensity: 0.55 });
  }

  ctx.restore();
  ctx.restore();
  return hotspots;
}

function renderGradCamHeatmap(hotspots) {
  const leafCanvas = document.getElementById('leafCanvas');
  const gradCanvas = document.getElementById('gradcamCanvas');
  if (!leafCanvas || !gradCanvas) return;

  gradCanvas.width = leafCanvas.width;
  gradCanvas.height = leafCanvas.height;
  const ctx = gradCanvas.getContext('2d');
  ctx.clearRect(0, 0, gradCanvas.width, gradCanvas.height);

  const { dx, dy, drawW, drawH } = state.drawRect || { dx: 0, dy: 0, drawW: gradCanvas.width, drawH: gradCanvas.height };
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, drawW, drawH);
  ctx.clip();

  const baseGrad = ctx.createRadialGradient(dx + drawW * 0.5, dy + drawH * 0.5, drawW * 0.05, dx + drawW * 0.5, dy + drawH * 0.5, drawW * 0.48);
  baseGrad.addColorStop(0, 'rgba(37, 99, 235, 0.22)');
  baseGrad.addColorStop(1, 'rgba(30, 58, 138, 0.06)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(dx, dy, drawW, drawH);

  ctx.globalCompositeOperation = 'lighter';
  (hotspots || []).forEach(spot => {
    const cx = spot.x * gradCanvas.width;
    const cy = spot.y * gradCanvas.height;
    const radius = spot.r * Math.max(drawW, drawH);
    const alpha = spot.intensity || 0.9;
    const g = ctx.createRadialGradient(cx, cy, radius * 0.08, cx, cy, radius);
    g.addColorStop(0, `rgba(239, 68, 68, ${0.85 * alpha})`);
    g.addColorStop(0.32, `rgba(249, 115, 22, ${0.68 * alpha})`);
    g.addColorStop(0.62, `rgba(250, 204, 21, ${0.45 * alpha})`);
    g.addColorStop(0.85, `rgba(34, 211, 238, ${0.22 * alpha})`);
    g.addColorStop(1, 'rgba(37, 99, 235, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

function drawGradCamDataUrl(dataUrl) {
  return new Promise(resolve => {
    const leafCanvas = document.getElementById('leafCanvas');
    const gradCanvas = document.getElementById('gradcamCanvas');
    const ctx = gradCanvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      gradCanvas.width = leafCanvas.width || 640;
      gradCanvas.height = leafCanvas.height || 480;
      ctx.clearRect(0, 0, gradCanvas.width, gradCanvas.height);
      const { dx, dy, drawW, drawH } = state.drawRect || { dx: 0, dy: 0, drawW: gradCanvas.width, drawH: gradCanvas.height };
      ctx.globalAlpha = 0.88;
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.globalAlpha = 1.0;
      resolve();
    };
    img.onerror = resolve;
    img.src = dataUrl;
  });
}

function applyGradCamVisualState() {
  const gradCanvas = document.getElementById('gradcamCanvas');
  const btn = document.getElementById('gradcamToggleBtn');
  const label = document.getElementById('gradcamBtnLabel');
  const opacityControl = document.getElementById('gradcamOpacityControl');
  const modeSwitch = document.getElementById('gradcamModeSwitch');
  const splitControl = document.getElementById('gradcamSplitControl');
  const splitLine = document.getElementById('gradcamSplitLine');
  const overlayBtn = document.getElementById('gcModeOverlayBtn');
  const splitBtn = document.getElementById('gcModeSplitBtn');
  if (!gradCanvas || !btn || !label) return;

  if (state.gradCamVisible) {
    gradCanvas.classList.remove('opacity-0');
    gradCanvas.style.opacity = String(state.gradCamOpacity);
    btn.classList.remove('bg-white', 'text-foliage-900', 'border-foliage-900/20');
    btn.classList.add('bg-foliage-900', 'text-white', 'border-foliage-900');
    label.textContent = I18N[state.lang].hideGradCam;
    opacityControl?.classList.remove('hidden');
    opacityControl?.classList.add('flex');
    modeSwitch?.classList.remove('hidden');
    modeSwitch?.classList.add('inline-flex');

    if (state.gradCamMode === 'split') {
      const rightInset = Math.max(0, Math.min(100, 100 - state.gradCamSplitPct));
      gradCanvas.style.clipPath = `inset(0 ${rightInset}% 0 0)`;
      if (splitLine) {
        splitLine.classList.remove('hidden');
        splitLine.style.left = `${state.gradCamSplitPct}%`;
      }
      splitControl?.classList.remove('hidden');
      splitControl?.classList.add('flex');
      if (overlayBtn && splitBtn) {
        splitBtn.className = 'px-2.5 py-1 rounded-lg bg-foliage-900 text-white transition';
        overlayBtn.className = 'px-2.5 py-1 rounded-lg text-foliage-900 hover:bg-foliage-100 transition';
      }
    } else {
      gradCanvas.style.clipPath = '';
      splitLine?.classList.add('hidden');
      splitControl?.classList.add('hidden');
      splitControl?.classList.remove('flex');
      if (overlayBtn && splitBtn) {
        overlayBtn.className = 'px-2.5 py-1 rounded-lg bg-foliage-900 text-white transition';
        splitBtn.className = 'px-2.5 py-1 rounded-lg text-foliage-900 hover:bg-foliage-100 transition';
      }
    }
  } else {
    gradCanvas.style.opacity = '';
    gradCanvas.style.clipPath = '';
    gradCanvas.classList.add('opacity-0');
    btn.classList.add('bg-white', 'text-foliage-900', 'border-foliage-900/20');
    btn.classList.remove('bg-foliage-900', 'text-white', 'border-foliage-900');
    label.textContent = I18N[state.lang].showGradCam;
    opacityControl?.classList.add('hidden');
    opacityControl?.classList.remove('flex');
    modeSwitch?.classList.add('hidden');
    modeSwitch?.classList.remove('inline-flex');
    splitControl?.classList.add('hidden');
    splitControl?.classList.remove('flex');
    splitLine?.classList.add('hidden');
  }
}

function toggleGradCam() {
  state.gradCamVisible = !state.gradCamVisible;
  applyGradCamVisualState();
}

function setGradCamMode(mode) {
  state.gradCamMode = mode === 'split' ? 'split' : 'overlay';
  applyGradCamVisualState();
}

function updateGradCamOpacity(val) {
  const pct = Math.max(15, Math.min(100, Number(val) || 85));
  state.gradCamOpacity = pct / 100;
  const valEl = document.getElementById('gradcamOpacityVal');
  if (valEl) valEl.textContent = `${pct}%`;
  if (state.gradCamVisible) {
    const gradCanvas = document.getElementById('gradcamCanvas');
    if (gradCanvas) gradCanvas.style.opacity = String(state.gradCamOpacity);
  }
}

function updateGradCamSplit(val) {
  const pct = Math.max(10, Math.min(90, Number(val) || 55));
  state.gradCamSplitPct = pct;
  const valEl = document.getElementById('gradcamSplitVal');
  if (valEl) valEl.textContent = `${pct}%`;
  applyGradCamVisualState();
}
