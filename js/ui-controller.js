// UI Controller — manages status display and debug overlay

let statusEl = null;
let debugEl = null;
let debugOverlayEl = null;
let statusTimeout = null;

function getElements() {
  if (!statusEl) statusEl = document.getElementById('status-text');
  if (!debugEl) debugEl = document.getElementById('debug-info');
  if (!debugOverlayEl) debugOverlayEl = document.getElementById('debug-overlay');
}

export function updateStatus(text) {
  getElements();
  if (statusEl) {
    statusEl.textContent = text;
    statusEl.parentElement.style.opacity = '1';
  }
  // Auto-hide after 3 seconds
  if (statusTimeout) clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => hideStatus(), 3000);
}

export function showStatus() {
  getElements();
  if (statusEl) {
    statusEl.parentElement.style.opacity = '1';
  }
}

export function hideStatus() {
  getElements();
  if (statusEl) {
    statusEl.parentElement.style.opacity = '0';
  }
}

export function updateDebug(info) {
  getElements();
  if (debugEl) {
    const lines = Object.entries(info)
      .map(([key, value]) => `${key}: ${value}`)
      .join('\n');
    debugEl.textContent = lines;
  }
}

export function toggleDebug() {
  getElements();
  if (debugOverlayEl) {
    debugOverlayEl.style.display =
      debugOverlayEl.style.display === 'none' ? 'block' : 'none';
  }
}

// Listen for 'D' key to toggle debug overlay
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'd' || e.key === 'D') {
      toggleDebug();
    }
  });
}
