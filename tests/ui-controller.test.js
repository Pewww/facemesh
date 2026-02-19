import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Mock DOM before importing ui-controller
function setupDOM() {
  const elements = {};

  const createElement = (id, tag = 'div') => {
    const el = {
      id,
      textContent: '',
      style: { display: '', opacity: '' },
      parentElement: { style: { opacity: '' } },
      children: [],
      addEventListener: () => {}
    };
    elements[id] = el;
    return el;
  };

  createElement('status-text');
  createElement('debug-info');
  createElement('debug-overlay');

  globalThis.document = {
    getElementById: (id) => elements[id] || null,
    addEventListener: () => {}
  };

  return elements;
}

// Must set up DOM before import
const elements = setupDOM();

// Dynamic import after DOM setup
const { updateStatus, showStatus, hideStatus, updateDebug, toggleDebug } = await import('../js/ui-controller.js');

describe('UI Controller', () => {
  beforeEach(() => {
    elements['status-text'].textContent = '';
    elements['status-text'].parentElement.style.opacity = '';
    elements['debug-info'].textContent = '';
    elements['debug-overlay'].style.display = 'none';
  });

  describe('updateStatus', () => {
    it('should update status text content', () => {
      updateStatus('Hello');
      assert.equal(elements['status-text'].textContent, 'Hello');
    });

    it('should make status visible', () => {
      updateStatus('Test');
      assert.equal(elements['status-text'].parentElement.style.opacity, '1');
    });
  });

  describe('showStatus', () => {
    it('should set opacity to 1', () => {
      showStatus();
      assert.equal(elements['status-text'].parentElement.style.opacity, '1');
    });
  });

  describe('hideStatus', () => {
    it('should set opacity to 0', () => {
      hideStatus();
      assert.equal(elements['status-text'].parentElement.style.opacity, '0');
    });
  });

  describe('updateDebug', () => {
    it('should render key-value pairs as text', () => {
      updateDebug({ FPS: 60, State: 'IDLE' });
      assert.ok(elements['debug-info'].textContent.includes('FPS: 60'));
      assert.ok(elements['debug-info'].textContent.includes('State: IDLE'));
    });
  });

  describe('toggleDebug', () => {
    it('should toggle debug overlay visibility', () => {
      elements['debug-overlay'].style.display = 'none';
      toggleDebug();
      assert.equal(elements['debug-overlay'].style.display, 'block');
    });

    it('should toggle back to hidden', () => {
      elements['debug-overlay'].style.display = 'block';
      toggleDebug();
      assert.equal(elements['debug-overlay'].style.display, 'none');
    });
  });
});
