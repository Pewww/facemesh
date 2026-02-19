// App — Bootstrap, state machine, render loop

import { initTracker } from './holistic-tracker.js';
import { GestureDetector } from './gesture-detector.js';
import { SmokeEffect } from './smoke-effect.js';
import { SegmentationProcessor } from './segmentation.js';
import { CloneRenderer } from './clone-renderer.js';
import { updateStatus, hideStatus, updateDebug } from './ui-controller.js';

const AppState = {
  IDLE: 'IDLE',
  GESTURE_DETECTED: 'GESTURE_DETECTED',
  SMOKE: 'SMOKE',
  CLONES: 'CLONES',
  COOLDOWN: 'COOLDOWN'
};

let currentState = AppState.IDLE;
let lastFrameTime = performance.now();

const canvas = document.getElementById('output-canvas');
const ctx = canvas.getContext('2d');

const gestureDetector = new GestureDetector({
  holdDuration: 500,
  cooldownDuration: 3000,
  crossThreshold: 0.08,
  wristMaxDistance: 0.3
});

const smokeEffect = new SmokeEffect();
const segmentation = new SegmentationProcessor();
const cloneRenderer = new CloneRenderer(4);

// Snapshot canvas — fallback if segmentation is unavailable
const snapshotCanvas = document.createElement('canvas');
const snapshotCtx = snapshotCanvas.getContext('2d');
let hasSegmentation = false;

function resizeCanvas(width, height) {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

function drawGestureProgress(ctx, leftHand, rightHand, progress) {
  if (progress <= 0 || !leftHand || !rightHand) return;

  const cx = ((leftHand[0].x + rightHand[0].x) / 2) * canvas.width;
  const cy = ((leftHand[0].y + rightHand[0].y) / 2) * canvas.height;
  const radius = 60;

  // Mirror the x coordinate
  const mirrorCx = canvas.width - cx;

  ctx.save();
  ctx.strokeStyle = `rgba(255, 165, 0, ${0.5 + progress * 0.5})`;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(mirrorCx, cy, radius, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();

  ctx.shadowColor = 'rgba(255, 165, 0, 0.8)';
  ctx.shadowBlur = 15;
  ctx.stroke();
  ctx.restore();
}

function drawMirroredPerson(ctx, personCanvas) {
  if (!personCanvas) return;
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-canvas.width, 0);
  ctx.drawImage(personCanvas, 0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function onResults(results) {
  const now = performance.now();
  const deltaTime = (now - lastFrameTime) / 1000;
  lastFrameTime = now;

  resizeCanvas(results.image.width, results.image.height);

  // Process segmentation if available, otherwise use raw frame
  if (results.segmentationMask) {
    segmentation.processFrame(results.image, results.segmentationMask);
    hasSegmentation = true;
  }
  captureSnapshot(results.image);

  // Clear and draw mirrored video
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-canvas.width, 0);
  ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
  ctx.restore();

  // State machine
  switch (currentState) {
    case AppState.IDLE: {
      const gesture = gestureDetector.update(
        results.leftHandLandmarks,
        results.rightHandLandmarks
      );
      if (gesture.detected) {
        currentState = AppState.SMOKE;
        triggerSmokeAndClones();
      } else if (gesture.progress > 0) {
        updateStatus(`Gesture: ${Math.round(gesture.progress * 100)}%`);
        drawGestureProgress(
          ctx,
          results.leftHandLandmarks,
          results.rightHandLandmarks,
          gesture.progress
        );
      }
      break;
    }

    case AppState.SMOKE: {
      smokeEffect.update(deltaTime);
      smokeEffect.render(ctx);

      if (!smokeEffect.isActive()) {
        currentState = AppState.CLONES;
        revealClones();
      }
      break;
    }

    case AppState.CLONES: {
      cloneRenderer.update(deltaTime, getPersonSource());
      cloneRenderer.render(ctx);

      if (smokeEffect.isActive()) {
        smokeEffect.update(deltaTime);
        smokeEffect.render(ctx);
      }
      break;
    }

    case AppState.COOLDOWN: {
      // Waiting for cooldown
      break;
    }
  }

  // Debug info
  updateDebug({
    State: currentState,
    FPS: Math.round(1 / deltaTime),
    'Left Hand': results.leftHandLandmarks ? 'Yes' : 'No',
    'Right Hand': results.rightHandLandmarks ? 'Yes' : 'No',
    'Segmentation': results.segmentationMask ? 'Yes' : 'No'
  });
}

function captureSnapshot(image) {
  snapshotCanvas.width = image.width || canvas.width;
  snapshotCanvas.height = image.height || canvas.height;
  snapshotCtx.drawImage(image, 0, 0, snapshotCanvas.width, snapshotCanvas.height);
}

function getPersonSource() {
  // Use segmented person (body only) if available, otherwise raw frame
  if (hasSegmentation && segmentation.getPersonCanvas()) {
    return segmentation.getPersonCanvas();
  }
  return snapshotCanvas;
}

function triggerSmokeAndClones() {
  const bounds = { x: 0, y: 0, width: canvas.width, height: canvas.height };
  const positions = cloneRenderer.getClonePositions(bounds, canvas.width, canvas.height);

  for (const pos of positions) {
    smokeEffect.trigger(pos.x, pos.y, 80);
  }

  smokeEffect.trigger(canvas.width / 2, canvas.height / 2, 120);

  cloneRenderer.activate(
    getPersonSource(),
    bounds,
    canvas.width,
    canvas.height
  );
}

function revealClones() {
  cloneRenderer.showAll();

  setTimeout(() => {
    cloneRenderer.deactivate();
    currentState = AppState.COOLDOWN;

    setTimeout(() => {
      currentState = AppState.IDLE;
      gestureDetector.reset();
    }, 3000);
  }, 5000);
}

function waitForMediaPipe(timeout = 15000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      if (window.Holistic && window.Camera) {
        resolve();
      } else if (Date.now() - start > timeout) {
        reject(new Error('MediaPipe scripts failed to load. Check your internet connection.'));
      } else {
        setTimeout(check, 100);
      }
    };
    check();
  });
}

function handleError(error) {
  console.error('App error:', error);

  let userMessage = 'Something went wrong.';

  if (error.name === 'NotAllowedError') {
    userMessage = 'Camera permission denied. Please allow camera access and reload.';
  } else if (error.name === 'NotFoundError') {
    userMessage = 'No camera found. Please connect a camera and reload.';
  } else if (error.message.includes('MediaPipe')) {
    userMessage = 'Failed to load AI models. Check your internet connection and reload.';
  } else {
    userMessage = `Error: ${error.message}`;
  }

  updateStatus(userMessage);
}

async function init() {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera API not supported in this browser');
    }

    updateStatus('Loading AI models...');
    await waitForMediaPipe();

    updateStatus('Requesting camera access...');
    await initTracker(document.getElementById('webcam'), onResults);

    updateStatus('Ready! Cross your fingers to summon clones');
    setTimeout(() => hideStatus(), 3000);

  } catch (error) {
    handleError(error);
  }
}

window.addEventListener('resize', () => {
  cloneRenderer.recalculatePositions(canvas.width, canvas.height);
});

init();
