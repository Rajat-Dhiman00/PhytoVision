/* =========================================================================
   PhytoVision PRO — Live Webcam Capture & Reticle Controller
   ========================================================================= */

let activeWebcamStream = null;
let currentCameraFacing = 'environment';

async function startWebcam(facing = 'environment') {
  currentCameraFacing = facing;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Webcam API unavailable in this browser context.');
    }

    if (activeWebcamStream) {
      activeWebcamStream.getTracks().forEach(t => t.stop());
      activeWebcamStream = null;
    }

    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: currentCameraFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ video: true });
    }

    activeWebcamStream = stream;
    const video = document.getElementById('webcamVideo');
    if (video) {
      video.srcObject = activeWebcamStream;
      await video.play();
    }

    document.getElementById('uploadPrompt')?.classList.add('hidden');
    document.getElementById('previewContainer')?.classList.add('hidden');
    document.getElementById('webcamContainer')?.classList.remove('hidden');

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter(d => d.kind === 'videoinput');
        const flipBtn = document.getElementById('flipCameraBtn');
        if (flipBtn) {
          flipBtn.style.display = videoInputs.length > 1 ? 'inline-flex' : 'none';
        }
      }
    } catch (_) {}
  } catch (err) {
    showToast('Webcam error: ' + (err.message || 'Unable to access camera. Check browser permissions.'));
  }
}

async function flipCamera() {
  const nextFacing = currentCameraFacing === 'environment' ? 'user' : 'environment';
  await startWebcam(nextFacing);
}

function stopWebcam() {
  if (activeWebcamStream) {
    activeWebcamStream.getTracks().forEach(t => t.stop());
    activeWebcamStream = null;
  }
  const video = document.getElementById('webcamVideo');
  if (video) {
    video.pause();
    video.srcObject = null;
  }
  document.getElementById('webcamContainer')?.classList.add('hidden');
  if (!state.currentImageLoaded) {
    document.getElementById('uploadPrompt')?.classList.remove('hidden');
  }
}

function captureWebcamPhoto() {
  const video = document.getElementById('webcamVideo');
  if (!video || !video.videoWidth) {
    showToast('Camera is still initializing, please try again in a moment...');
    return;
  }

  const leafCanvas = document.getElementById('leafCanvas');
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const ctx = leafCanvas.getContext('2d');
  leafCanvas.width = vw;
  leafCanvas.height = vh;
  ctx.drawImage(video, 0, 0, vw, vh);
  state.drawRect = { dx: 0, dy: 0, drawW: vw, drawH: vh };

  stopWebcam();
  if (typeof highlightDemoButton === 'function') highlightDemoButton(null);

  state.currentImageLoaded = true;
  state.currentSampleType = 'custom';
  state.uploadedBlob = null;
  state.currentHotspots = typeof detectUploadedHotspots === 'function' ? detectUploadedHotspots(leafCanvas) : [];
  state.gradCamVisible = false;
  state.lastPrediction = null;
  state.lastPredictionSaved = false;

  document.getElementById('uploadPrompt')?.classList.add('hidden');
  document.getElementById('previewContainer')?.classList.remove('hidden');
  if (typeof applyGradCamVisualState === 'function') applyGradCamVisualState();
  const gcBar = document.getElementById('gradcamControls');
  if (gcBar) {
    gcBar.classList.add('hidden');
    gcBar.classList.remove('flex');
  }
  const badge = document.getElementById('sampleBadge');
  if (badge) badge.textContent = 'Camera Snapshot';
  const analyzeBtn = document.getElementById('analyzeBtn');
  if (analyzeBtn) analyzeBtn.disabled = false;

  if (typeof analyzeLeaf === 'function') analyzeLeaf();
}
