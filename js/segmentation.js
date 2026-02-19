// Segmentation — Person isolation via mask compositing

export class SegmentationProcessor {
  constructor() {
    this.maskCanvas = null;
    this.maskCtx = null;
    this.personCanvas = null;
    this.personCtx = null;
    this._boundsCache = null;
    this._boundsCacheFrame = 0;
    this._frameCount = 0;
  }

  _ensureCanvases() {
    if (!this.maskCanvas) {
      this.maskCanvas = document.createElement('canvas');
      this.maskCtx = this.maskCanvas.getContext('2d');
      this.personCanvas = document.createElement('canvas');
      this.personCtx = this.personCanvas.getContext('2d');
    }
  }

  _resizeCanvases(w, h) {
    if (this.maskCanvas.width !== w || this.maskCanvas.height !== h) {
      this.maskCanvas.width = w;
      this.maskCanvas.height = h;
      this.personCanvas.width = w;
      this.personCanvas.height = h;
    }
  }

  processFrame(videoFrame, segmentationMask) {
    this._ensureCanvases();

    const w = videoFrame.width || videoFrame.videoWidth || 1280;
    const h = videoFrame.height || videoFrame.videoHeight || 720;

    this._resizeCanvases(w, h);

    // Draw segmentation mask
    this.maskCtx.clearRect(0, 0, w, h);
    this.maskCtx.drawImage(segmentationMask, 0, 0, w, h);

    // Feather the mask edges
    this._featherMask(w, h);

    // Draw video frame on person canvas
    this.personCtx.clearRect(0, 0, w, h);
    this.personCtx.drawImage(videoFrame, 0, 0, w, h);

    // Use mask to isolate person
    this.personCtx.globalCompositeOperation = 'destination-in';
    this.personCtx.drawImage(this.maskCanvas, 0, 0, w, h);

    // Reset composite mode
    this.personCtx.globalCompositeOperation = 'source-over';

    this._frameCount++;
  }

  _featherMask(w, h) {
    const imageData = this.maskCtx.getImageData(0, 0, w, h);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      // MediaPipe mask: person pixels are bright, background is dark
      const val = data[i];
      const threshold = 128;
      const softness = 40;
      const mapped = 255 / (1 + Math.exp(-(val - threshold) / softness));
      // Keep RGB white, put mask value in ALPHA channel
      // destination-in compositing uses alpha to determine what to keep
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = mapped;
    }

    this.maskCtx.putImageData(imageData, 0, 0);
  }

  getPersonCanvas() {
    return this.personCanvas;
  }

  getPersonBounds() {
    // Cache bounds for 3 frames
    if (this._boundsCache && (this._frameCount - this._boundsCacheFrame) < 3) {
      return this._boundsCache;
    }

    if (!this.maskCanvas) {
      return { x: 0, y: 0, width: 0, height: 0 };
    }

    const w = this.maskCanvas.width;
    const h = this.maskCanvas.height;
    const imageData = this.maskCtx.getImageData(0, 0, w, h);
    const data = imageData.data;

    let minX = w, maxX = 0, minY = h, maxY = 0;

    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        const idx = (y * w + x) * 4;
        if (data[idx] > 128) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }

    this._boundsCache = { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    this._boundsCacheFrame = this._frameCount;
    return this._boundsCache;
  }
}
