import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CloneRenderer } from '../js/clone-renderer.js';

describe('CloneRenderer', () => {
  let renderer;

  beforeEach(() => {
    renderer = new CloneRenderer(4);
  });

  describe('constructor', () => {
    it('should initialize with correct clone count', () => {
      assert.equal(renderer.cloneCount, 4);
    });

    it('should start inactive', () => {
      assert.equal(renderer.active, false);
      assert.equal(renderer.isActive(), false);
      assert.deepEqual(renderer.clones, []);
    });

    it('should accept custom clone count', () => {
      const r = new CloneRenderer(2);
      assert.equal(r.cloneCount, 2);
    });

    it('should default to 4 clones', () => {
      const r = new CloneRenderer();
      assert.equal(r.cloneCount, 4);
    });
  });

  describe('getClonePositions', () => {
    it('should return 4 positions', () => {
      const positions = renderer.getClonePositions(
        { x: 100, y: 100, width: 200, height: 400 },
        1280,
        720
      );
      assert.equal(positions.length, 4);
    });

    it('should spread positions around center', () => {
      const positions = renderer.getClonePositions(null, 1280, 720);
      const centerX = 1280 / 2;
      const centerY = 720 / 2;

      // Upper-left should be left of center
      assert.ok(positions[0].x < centerX);
      // Upper-right should be right of center
      assert.ok(positions[1].x > centerX);
      // Lower-left should be left of center
      assert.ok(positions[2].x < centerX);
      // Lower-right should be right of center
      assert.ok(positions[3].x > centerX);
    });

    it('should have correct depth assignments', () => {
      const positions = renderer.getClonePositions(null, 1280, 720);
      // Back clones (upper) have depth 1
      assert.equal(positions[0].depth, 1);
      assert.equal(positions[1].depth, 1);
      // Front clones (lower) have depth 0
      assert.equal(positions[2].depth, 0);
      assert.equal(positions[3].depth, 0);
    });

    it('should have varying scales for depth effect', () => {
      const positions = renderer.getClonePositions(null, 1280, 720);
      // Back clones are smaller
      assert.equal(positions[0].scale, 0.8);
      assert.equal(positions[1].scale, 0.8);
      // Front clones are larger
      assert.equal(positions[2].scale, 0.95);
      assert.equal(positions[3].scale, 0.95);
    });

    it('should have varying opacities for depth effect', () => {
      const positions = renderer.getClonePositions(null, 1280, 720);
      // Back clones are less opaque
      assert.equal(positions[0].opacity, 0.75);
      // Front clones are more opaque
      assert.equal(positions[2].opacity, 0.85);
    });
  });

  describe('activate', () => {
    it('should set active to true', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      assert.equal(renderer.active, true);
    });

    it('should create 4 clone instances', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      assert.equal(renderer.clones.length, 4);
    });

    it('should store person snapshot', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      assert.equal(renderer.personSnapshot, mockCanvas);
    });

    it('should initialize clones at center position', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      for (const clone of renderer.clones) {
        assert.equal(clone.currentX, 1280 / 2);
        assert.equal(clone.currentY, 720 / 2);
        assert.equal(clone.currentOpacity, 0);
        assert.equal(clone.visible, false);
      }
    });
  });

  describe('showAll', () => {
    it('should make all clones visible', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      renderer.showAll();
      for (const clone of renderer.clones) {
        assert.equal(clone.visible, true);
      }
    });
  });

  describe('update', () => {
    it('should not throw when inactive', () => {
      assert.doesNotThrow(() => renderer.update(0.016, null));
    });

    it('should update clone animation progress when active', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      renderer.showAll();
      renderer.update(0.3, mockCanvas); // 300ms

      for (const clone of renderer.clones) {
        assert.ok(clone.animationProgress > 0);
        assert.ok(clone.currentOpacity > 0);
      }
    });

    it('should move clones toward target positions', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      renderer.showAll();

      const initialX = renderer.clones[0].currentX;
      renderer.update(0.3, mockCanvas);

      // Clone should have moved from center toward target
      assert.notEqual(renderer.clones[0].currentX, initialX);
    });
  });

  describe('render', () => {
    it('should not throw when inactive', () => {
      const mockCtx = {};
      assert.doesNotThrow(() => renderer.render(mockCtx));
    });

    it('should not throw when no person snapshot', () => {
      renderer.active = true;
      const mockCtx = {};
      assert.doesNotThrow(() => renderer.render(mockCtx));
    });

    it('should render clones sorted by depth', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      renderer.showAll();
      renderer.update(0.6, mockCanvas);

      const drawCalls = [];
      const mockCtx = {
        canvas: { width: 1280 },
        save: () => {},
        restore: () => {},
        globalAlpha: 1,
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
        shadowColor: '',
        shadowBlur: 0,
        scale: () => {},
        translate: () => {},
        drawImage: (img, x, y, w, h) => {
          drawCalls.push({ x, y, w, h });
        }
      };

      renderer.render(mockCtx);
      // Should have drawn clones (at least some with opacity > 0.01)
      assert.ok(drawCalls.length > 0, 'Should have drawn at least one clone');
    });
  });

  describe('deactivate', () => {
    it('should set active to false', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      renderer.deactivate();
      assert.equal(renderer.active, false);
    });

    it('should clear clones and snapshot', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      renderer.deactivate();
      assert.deepEqual(renderer.clones, []);
      assert.equal(renderer.personSnapshot, null);
    });
  });

  describe('isActive', () => {
    it('should return false when inactive', () => {
      assert.equal(renderer.isActive(), false);
    });

    it('should return true when clones are visible with opacity', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);
      renderer.showAll();
      renderer.update(0.6, mockCanvas);
      assert.equal(renderer.isActive(), true);
    });
  });

  describe('recalculatePositions', () => {
    it('should not throw when inactive', () => {
      assert.doesNotThrow(() => renderer.recalculatePositions(1280, 720));
    });

    it('should update target positions for active clones', () => {
      const mockCanvas = { width: 1280, height: 720 };
      renderer.activate(mockCanvas, { x: 0, y: 0, width: 200, height: 400 }, 1280, 720);

      const oldTarget = renderer.clones[0].targetX;
      renderer.recalculatePositions(1920, 1080);
      assert.notEqual(renderer.clones[0].targetX, oldTarget);
    });
  });
});
