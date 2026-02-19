import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { SmokeEffect } from '../js/smoke-effect.js';

describe('SmokeEffect', () => {
  let smoke;

  beforeEach(() => {
    smoke = new SmokeEffect();
  });

  describe('constructor', () => {
    it('should initialize with empty particles', () => {
      assert.equal(smoke.particles.length, 0);
      assert.equal(smoke.isActive(), false);
    });
  });

  describe('trigger', () => {
    it('should create particles when triggered', () => {
      smoke.trigger(100, 100, 50);
      assert.ok(smoke.particles.length > 0);
    });

    it('should create particles at the specified position', () => {
      smoke.trigger(200, 300, 50);
      // All particles should be near the trigger point
      for (const p of smoke.particles) {
        // Within radius + some offset
        assert.ok(Math.abs(p.x - 200) < 100, `particle x=${p.x} too far from 200`);
        assert.ok(Math.abs(p.y - 300) < 100, `particle y=${p.y} too far from 300`);
      }
    });

    it('should create 40-60 main particles plus ring particles', () => {
      smoke.trigger(100, 100, 50);
      // Main particles: 40-60, ring particles: (8 + 12 + 16) = 36
      // Total: 76-96
      assert.ok(smoke.particles.length >= 76, `Expected >= 76, got ${smoke.particles.length}`);
      assert.ok(smoke.particles.length <= 96, `Expected <= 96, got ${smoke.particles.length}`);
    });

    it('should mark effect as active after trigger', () => {
      smoke.trigger(100, 100, 50);
      assert.equal(smoke.isActive(), true);
    });

    it('should allow multiple simultaneous triggers', () => {
      smoke.trigger(100, 100, 50);
      const count1 = smoke.particles.length;
      smoke.trigger(200, 200, 50);
      assert.ok(smoke.particles.length > count1);
    });
  });

  describe('update', () => {
    it('should move particles', () => {
      smoke.trigger(100, 100, 50);
      const initialX = smoke.particles[0].x;
      const initialY = smoke.particles[0].y;
      smoke.update(0.016); // ~60fps frame
      // At least some particles should have moved
      const moved = smoke.particles.some(p =>
        p.x !== initialX || p.y !== initialY
      );
      assert.ok(moved, 'Some particles should have moved');
    });

    it('should decrease particle life over time', () => {
      smoke.trigger(100, 100, 50);
      const initialLife = smoke.particles[0].life;
      smoke.update(0.1);
      assert.ok(smoke.particles[0].life < initialLife);
    });

    it('should remove dead particles', () => {
      smoke.trigger(100, 100, 50);
      // Update many times to kill particles
      for (let i = 0; i < 100; i++) {
        smoke.update(0.05);
      }
      assert.equal(smoke.particles.length, 0);
      assert.equal(smoke.isActive(), false);
    });

    it('should grow particle sizes', () => {
      smoke.trigger(100, 100, 50);
      const initialSize = smoke.particles[0].size;
      smoke.update(0.1);
      assert.ok(smoke.particles[0].size >= initialSize);
    });

    it('should decelerate particles', () => {
      smoke.trigger(100, 100, 50);
      const initialVx = Math.abs(smoke.particles[0].vx);
      smoke.update(0.1);
      const afterVx = Math.abs(smoke.particles[0].vx);
      assert.ok(afterVx <= initialVx, 'Particle should decelerate');
    });
  });

  describe('render', () => {
    it('should call canvas methods without errors', () => {
      smoke.trigger(100, 100, 50);

      // Create a mock canvas context
      const mockCtx = {
        save: () => {},
        restore: () => {},
        translate: () => {},
        rotate: () => {},
        globalAlpha: 1,
        fillStyle: null,
        beginPath: () => {},
        arc: () => {},
        fill: () => {},
        createRadialGradient: () => ({
          addColorStop: () => {}
        })
      };

      // Should not throw
      assert.doesNotThrow(() => smoke.render(mockCtx));
    });

    it('should not throw on empty particle list', () => {
      const mockCtx = {
        save: () => {},
        restore: () => {}
      };
      assert.doesNotThrow(() => smoke.render(mockCtx));
    });
  });

  describe('isActive', () => {
    it('should return false when no particles exist', () => {
      assert.equal(smoke.isActive(), false);
    });

    it('should return true when particles exist', () => {
      smoke.trigger(100, 100, 50);
      assert.equal(smoke.isActive(), true);
    });

    it('should return false after all particles die', () => {
      smoke.trigger(100, 100, 50);
      for (let i = 0; i < 100; i++) {
        smoke.update(0.05);
      }
      assert.equal(smoke.isActive(), false);
    });
  });
});
