# Shadow Clone Jutsu — Implementation Work Plan

> **Goal:** Build a browser-based app that uses MediaPipe Holistic to detect when both hands are visible, triggers a smoke puff animation, and renders 4 shadow clones of the user surrounding the original.

---

## Project Architecture

```
/Users/jung-yunjae/Desktop/facemesh/
├── index.html                 # Entry point, CDN scripts, canvas
├── css/styles.css             # Full-viewport layout, overlays
├── js/
│   ├── app.js                 # Bootstrap, state machine, render loop
│   ├── holistic-tracker.js    # MediaPipe Holistic wrapper
│   ├── gesture-detector.js    # Both-hands-visible detection
│   ├── segmentation.js        # Person isolation via mask compositing
│   ├── clone-renderer.js      # Clone positioning and compositing
│   ├── smoke-effect.js        # Procedural particle smoke system
│   └── ui-controller.js       # Status display, debug, error handling
├── tests/
│   ├── gesture-detector.test.js
│   ├── smoke-effect.test.js
│   ├── clone-renderer.test.js
│   └── ui-controller.test.js
└── plan.md
```

### Key Architectural Decisions

- **MediaPipe Holistic** with `enableSegmentation: true` — single model handles hands + face + pose + segmentation simultaneously
- **CDN loading** — no build step, no bundler. All MediaPipe scripts loaded via `<script>` tags from cdn.jsdelivr.net
- **ES modules** for project JS files (`type="module"` on script tags), globals for MediaPipe CDN scripts
- **Canvas mirroring** via `ctx.scale(-1, 1)` — NOT CSS `transform: scaleX(-1)` (CSS transform breaks coordinate mapping)
- **Procedural particle smoke** — no external sprite sheets or image assets needed
- **State machine** pattern for app flow: `IDLE → SMOKE → CLONES → COOLDOWN → IDLE`
- **Gesture trigger:** Both hands visible for 500ms (simplified from original cross-finger X detection for reliability)
- **Segmentation with alpha-channel masking** — mask values go into alpha channel for `destination-in` compositing, with fallback to raw video frame if segmentation is unavailable

### Dependency Diagram

```
Phase 1 (Foundation: Webcam + MediaPipe)
   ├── Phase 2 (Gesture Detection)  ─┐
   ├── Phase 3 (Smoke Effect)        ├── Phase 5 (Clone Rendering) ── Phase 6 (Polish)
   └── Phase 4 (Segmentation)       ─┘
```

Phases 2, 3, and 4 can be developed **in parallel** after Phase 1 is complete.

---

## Phase 1: Webcam + MediaPipe Holistic Setup

### Objectives
- Get the webcam feed rendering on a full-viewport canvas
- Initialize MediaPipe Holistic with hand, face, pose, and segmentation tracking
- Display tracking landmarks as a debug overlay
- Establish the core render loop and state machine

### Files

- **`index.html`** — Entry point with hidden `<video>`, full-viewport `<canvas>`, status/debug overlays, MediaPipe CDN scripts, and app module
- **`css/styles.css`** — Full viewport layout, black background, no scroll, status centered at top, debug overlay top-left monospace green-on-black
- **`js/ui-controller.js`** — Exports: `updateStatus(text)`, `updateDebug(info)`, `showStatus()`, `hideStatus()`, `toggleDebug()`. Caches DOM elements, auto-hides status after 3s, 'D' key toggles debug
- **`js/holistic-tracker.js`** — Exports: `initTracker(videoElement, onResults)`. Wraps MediaPipe Holistic with `enableSegmentation: true`, `modelComplexity: 1`, camera at 1280x720. Returns cleanup function
- **`js/app.js`** — Main orchestrator. Sets up canvas, initializes tracker, implements `onResults` callback with mirrored video drawing and state machine

### State Machine

```
IDLE → SMOKE → CLONES → COOLDOWN → IDLE
```

### Verification
1. Open via local server (`python3 -m http.server 8000`)
2. Webcam feed appears full-viewport, mirrored
3. Press 'D' for debug overlay with landmark data
4. No console errors from MediaPipe loading

---

## Phase 2: Gesture Detection

### Objectives
- Detect when both hands are visible simultaneously
- Require 500ms of stable detection before triggering
- Implement a 3-second cooldown after each activation

### File: `js/gesture-detector.js`

**Exports:** `class GestureDetector`
- `constructor(options)` — configure `holdDuration` (500ms), `cooldownDuration` (3000ms)
- `update(leftHandLandmarks, rightHandLandmarks)` — returns `{ detected: bool, progress: 0-1, cooldown?: bool }`
- `reset()` — clear state
- `isInCooldown()` — check if in cooldown period

### Detection Algorithm (Simplified)

1. **Check both hands visible** — both `leftHandLandmarks` and `rightHandLandmarks` must be non-null
2. **Stability timer** — conditions must hold for 500ms continuously
3. **Cooldown** — 3 seconds after successful detection, ignore all gestures

### Integration with `app.js`
- In IDLE state, call `gestureDetector.update()` each frame
- On detection, transition to SMOKE state
- Show progress percentage in status overlay during hold

### Verification
1. Show both hands → progress increases → triggers at 100%
2. Remove one hand → progress resets
3. After trigger → 3s cooldown prevents re-trigger

---

## Phase 3: Smoke Puff Particle Effect

### Objectives
- Procedural particle system for anime-style smoke puffs
- Purely canvas-drawn, no external assets
- Support multiple simultaneous smoke puffs

### File: `js/smoke-effect.js`

**Exports:** `class SmokeEffect`
- `trigger(x, y, radius)` — spawn 40-60 radial particles + 3 concentric rings (36 particles)
- `update(deltaTime)` — move, decelerate, grow, fade, remove dead particles
- `render(ctx)` — draw soft radial gradient circles with rotation
- `isActive()` — true if any particles alive

### Particle Properties
- Position, velocity (radial outward), size (grows 2-3x), life (1.0→0.0), opacity, rotation
- Drag deceleration, ~1.5s total duration

### Verification
1. White/grey smoke puffs expand outward radially
2. Particles grow, decelerate, fade to transparent
3. Multiple simultaneous puffs work
4. Effect completes in ~1.5 seconds

---

## Phase 4: Segmentation & Person Isolation

### Objectives
- Extract the person from the webcam frame using MediaPipe's segmentation mask
- Handle mask edge quality with feathering
- Fallback to raw video frame if segmentation unavailable

### File: `js/segmentation.js`

**Exports:** `class SegmentationProcessor`
- `processFrame(videoFrame, segmentationMask)` — extract isolated person onto offscreen canvas
- `getPersonCanvas()` — returns offscreen canvas with isolated person
- `getPersonBounds()` — returns bounding box (cached for 3 frames)

### Segmentation Approach
1. Draw segmentation mask onto mask canvas
2. **Feather mask** — apply sigmoid curve, put result into **alpha channel** (not RGB). This is critical: `destination-in` compositing uses alpha to determine what to keep
3. Draw video frame onto person canvas
4. Apply `destination-in` composite with mask → only person pixels remain

### Key Implementation Detail
```javascript
// In _featherMask: mask value goes into ALPHA channel
data[i] = 255;      // R = white
data[i + 1] = 255;  // G = white
data[i + 2] = 255;  // B = white
data[i + 3] = mapped; // A = mask value (person=opaque, background=transparent)
```

### Fallback
`app.js` uses `getPersonSource()` helper that returns segmented person canvas if available, otherwise falls back to raw video snapshot canvas.

### Verification
1. Only the person appears (background removed)
2. Edges are reasonably smooth
3. Works with different backgrounds and lighting

---

## Phase 5: Clone Rendering & Composition

### Objectives
- Display smoke puffs at 4 clone positions when triggered
- After smoke clears, render 4 clones of the user
- Clones use isolated person image from segmentation (or raw frame as fallback)
- Smooth entrance animation with depth variations
- State transitions: IDLE → SMOKE → CLONES → COOLDOWN → IDLE

### File: `js/clone-renderer.js`

**Exports:** `class CloneRenderer`
- `getClonePositions(bounds, canvasW, canvasH)` — 4 positions around center with scale/opacity/depth
- `activate(personCanvas, bounds, canvasW, canvasH)` — start clone sequence
- `showAll()` — begin entrance animations
- `update(deltaTime, personCanvas)` — advance animations
- `render(ctx)` — draw clones sorted back-to-front, mirrored, with blue glow
- `deactivate()` — clear all clones
- `recalculatePositions(canvasW, canvasH)` — handle window resize

### Clone Layout
| Clone | Position | Scale | Opacity | Depth |
|-------|----------|-------|---------|-------|
| 1 | Upper-left | 0.80 | 0.75 | 1 (back) |
| 2 | Upper-right | 0.80 | 0.75 | 1 (back) |
| 3 | Lower-left | 0.95 | 0.85 | 0 (front) |
| 4 | Lower-right | 0.95 | 0.85 | 0 (front) |

### Entrance Animation
- Start at center (smoke position), scale 0.3x, opacity 0
- Ease-out cubic over 600ms to target position, full scale, target opacity

### Timing
- Smoke: ~1.5s
- Clones visible: 5s
- Cooldown: 3s

### Verification
1. Gesture → smoke at 5 points → 4 body-only clones appear
2. Clones slide in from center with scale-up
3. Depth ordering correct (back clones behind front)
4. Clones are mirrored matching user orientation
5. Clones fade after 5s → cooldown → can re-trigger

---

## Phase 6: Polish, Performance & Error Handling

### Error Handling
- Camera permission denied → helpful message
- No camera found → message
- MediaPipe CDN load failure → timeout with message
- `waitForMediaPipe()` polls for `window.Holistic` and `window.Camera` with 15s timeout

### Visual Polish
- Gesture progress ring (orange arc) around hands during hold
- Blue chakra glow (`shadowColor/shadowBlur`) around clones
- Status auto-hides after 3s

### Responsive
- Mobile orientation hint (landscape recommended)
- Debug overlay hidden on touch devices
- Window resize recalculates clone positions

---

## Test Suite

All tests use Node.js built-in `node:test` module (no dependencies). Run with:
```bash
node --test tests/*.test.js
```

| File | Tests | Coverage |
|------|-------|----------|
| `gesture-detector.test.js` | 13 | Constructor options, both-hands detection, hold timer, cooldown, reset, angle math |
| `smoke-effect.test.js` | 16 | Particle creation/count, position, physics (move/decelerate/grow/fade), render, lifecycle |
| `clone-renderer.test.js` | 23 | Positions, depth/scale/opacity, activate/showAll, animation, render, deactivate, resize |
| `ui-controller.test.js` | 10 | Status text/visibility, debug toggle, key-value rendering |
| **Total** | **63** | |

---

## Summary Checklist

- [x] Phase 1: Webcam + MediaPipe Holistic running with mirrored canvas
- [x] Phase 2: Both-hands gesture detected with 500ms hold + 3s cooldown
- [x] Phase 3: Procedural smoke puff particle effect working
- [x] Phase 4: Person isolated from background via segmentation mask (alpha-channel compositing)
- [x] Phase 5: 4 clones rendered around user with entrance animation
- [x] Phase 6: Error handling, visual polish
- [x] Test suite: 63 tests passing
