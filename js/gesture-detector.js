// Gesture Detector — Cross-finger X detection algorithm

export class GestureDetector {
  constructor(options = {}) {
    this.holdDuration = options.holdDuration || 500;       // ms
    this.cooldownDuration = options.cooldownDuration || 3000; // ms
    this.crossThreshold = options.crossThreshold || 0.08;
    this.wristMaxDistance = options.wristMaxDistance || 0.3;
    this.minAngle = options.minAngle || 20;    // degrees
    this.maxAngle = options.maxAngle || 160;   // degrees

    this.gestureStartTime = null;
    this.cooldownUntil = null;
  }

  update(leftHandLandmarks, rightHandLandmarks) {
    // Check cooldown
    if (this.cooldownUntil && Date.now() < this.cooldownUntil) {
      return { detected: false, progress: 0, cooldown: true };
    }

    // Both hands must be visible
    if (!leftHandLandmarks || !rightHandLandmarks) {
      this.gestureStartTime = null;
      return { detected: false, progress: 0 };
    }

    // Stability timer
    if (!this.gestureStartTime) {
      this.gestureStartTime = Date.now();
    }
    const elapsed = Date.now() - this.gestureStartTime;
    const progress = Math.min(elapsed / this.holdDuration, 1.0);

    if (progress >= 1.0) {
      this.gestureStartTime = null;
      this.cooldownUntil = Date.now() + this.cooldownDuration;
      return { detected: true, progress: 1.0 };
    }

    return { detected: false, progress };
  }

  reset() {
    this.gestureStartTime = null;
    this.cooldownUntil = null;
  }

  isInCooldown() {
    return this.cooldownUntil !== null && Date.now() < this.cooldownUntil;
  }

  _isFingerExtended(hand, tipIdx, mcpIdx) {
    const tip = hand[tipIdx];
    const mcp = hand[mcpIdx];
    const wrist = hand[0];
    const tipDist = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
    const mcpDist = Math.hypot(mcp.x - wrist.x, mcp.y - wrist.y);
    return tipDist > mcpDist * 1.2;
  }

  _angleBetweenLines(p1, p2, p3, p4) {
    const v1 = { x: p2.x - p1.x, y: p2.y - p1.y };
    const v2 = { x: p4.x - p3.x, y: p4.y - p3.y };
    const dot = v1.x * v2.x + v1.y * v2.y;
    const mag1 = Math.hypot(v1.x, v1.y);
    const mag2 = Math.hypot(v2.x, v2.y);
    if (mag1 === 0 || mag2 === 0) return 0;
    const cosAngle = dot / (mag1 * mag2);
    return Math.acos(Math.max(-1, Math.min(1, cosAngle))) * (180 / Math.PI);
  }
}
