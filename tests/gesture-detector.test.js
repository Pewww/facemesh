import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GestureDetector } from '../js/gesture-detector.js';

// Helper: generate a simple hand landmarks array
function makeHand() {
  const landmarks = [];
  for (let i = 0; i < 21; i++) {
    landmarks.push({ x: 0.5 + i * 0.005, y: 0.5 + i * 0.005, z: 0 });
  }
  return landmarks;
}

describe('GestureDetector', () => {
  let detector;

  beforeEach(() => {
    detector = new GestureDetector({
      holdDuration: 500,
      cooldownDuration: 3000
    });
  });

  describe('constructor', () => {
    it('should accept default options', () => {
      const d = new GestureDetector();
      assert.equal(d.holdDuration, 500);
      assert.equal(d.cooldownDuration, 3000);
    });

    it('should accept custom options', () => {
      const d = new GestureDetector({
        holdDuration: 1000,
        cooldownDuration: 5000
      });
      assert.equal(d.holdDuration, 1000);
      assert.equal(d.cooldownDuration, 5000);
    });
  });

  describe('update', () => {
    it('should return not detected when no hands are provided', () => {
      const result = detector.update(null, null);
      assert.equal(result.detected, false);
      assert.equal(result.progress, 0);
    });

    it('should return not detected when only left hand is provided', () => {
      const result = detector.update(makeHand(), null);
      assert.equal(result.detected, false);
      assert.equal(result.progress, 0);
    });

    it('should return not detected when only right hand is provided', () => {
      const result = detector.update(null, makeHand());
      assert.equal(result.detected, false);
      assert.equal(result.progress, 0);
    });

    it('should start progress when both hands are visible', () => {
      const result = detector.update(makeHand(), makeHand());
      assert.equal(result.detected, false);
      assert.ok(result.progress >= 0);
    });

    it('should detect gesture after hold duration', async () => {
      detector.update(makeHand(), makeHand());

      await new Promise(resolve => setTimeout(resolve, 600));

      const result = detector.update(makeHand(), makeHand());
      assert.equal(result.detected, true);
      assert.equal(result.progress, 1.0);
    });

    it('should reset progress when a hand disappears', () => {
      detector.update(makeHand(), makeHand());

      const result = detector.update(makeHand(), null);
      assert.equal(result.detected, false);
      assert.equal(result.progress, 0);
    });

    it('should enter cooldown after detection', async () => {
      detector.update(makeHand(), makeHand());
      await new Promise(resolve => setTimeout(resolve, 600));
      const detected = detector.update(makeHand(), makeHand());
      assert.equal(detected.detected, true);

      const cooldownResult = detector.update(makeHand(), makeHand());
      assert.equal(cooldownResult.detected, false);
      assert.equal(cooldownResult.cooldown, true);
    });
  });

  describe('reset', () => {
    it('should clear gesture start time and cooldown', async () => {
      detector.update(makeHand(), makeHand());
      await new Promise(resolve => setTimeout(resolve, 600));
      detector.update(makeHand(), makeHand());

      assert.ok(detector.isInCooldown());

      detector.reset();
      assert.ok(!detector.isInCooldown());
      assert.equal(detector.gestureStartTime, null);
      assert.equal(detector.cooldownUntil, null);
    });
  });

  describe('isInCooldown', () => {
    it('should return false initially', () => {
      assert.equal(detector.isInCooldown(), false);
    });

    it('should return true after detection', async () => {
      detector.update(makeHand(), makeHand());
      await new Promise(resolve => setTimeout(resolve, 600));
      detector.update(makeHand(), makeHand());

      assert.equal(detector.isInCooldown(), true);
    });
  });

  describe('_angleBetweenLines', () => {
    it('should return 90 for perpendicular lines', () => {
      const angle = detector._angleBetweenLines(
        { x: 0, y: 0 }, { x: 1, y: 0 },
        { x: 0, y: 0 }, { x: 0, y: 1 }
      );
      assert.ok(Math.abs(angle - 90) < 0.1);
    });

    it('should return 0 for zero-length vectors', () => {
      const angle = detector._angleBetweenLines(
        { x: 0, y: 0 }, { x: 0, y: 0 },
        { x: 0, y: 0 }, { x: 1, y: 0 }
      );
      assert.equal(angle, 0);
    });
  });
});
