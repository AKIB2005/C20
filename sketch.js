// ─────────────────────────────────────────────────────
//  C20  –  p5.play v3 + Planck.js Physics Lab
//  Phase 3: Grab/throw, select, erase, launch, stepping
// ─────────────────────────────────────────────────────

// ── Config & constants ───────────────────────────────
const MAX_SHAPES = 80;
const WALL_THICKNESS = 36;
const LAUNCH_SCALE = 0.14;
const MAX_LAUNCH_SPEED = 22;
const MAX_THROW_SPEED = 24;
const LAUNCH_DRAG_THRESHOLD = 6;
const INSPECTOR_INTERVAL_MS = 120;

const SHAPE_NAMES = {
  1: 'Circle',
  2: 'Box',
  3: 'Triangle',
};

const PALETTE = [
  '#ff6b6b', '#ffa94d', '#ffe066',
  '#69db7c', '#4dabf7', '#cc5de8', '#f06595'
];

// ── Simulation state ─────────────────────────────────
let shapeMode = 1;            // 1=circle, 2=box, 3=triangle
let toolMode = 'spawn';       // 'spawn' | 'launch' | 'grab' | 'select' | 'erase'
let isPaused = false;
let simSpeed = 1;             // 0.25 | 0.5 | 1
let showGrid = true;

let W = 640;
let H = 480;

let balls;                    // dynamic physics bodies
let walls;                    // static boundary walls & ramps
let cnv;                      // p5 canvas element wrapper
let containerEl;
let bgGfx;                    // cached 1x-DPR gradient + optional grid
let resizeRaf = 0;
let lastCount = -1;
let lastInspectorTick = 0;
let shakePulseTimer = 0;

// ── Interaction state (reused, cleaned up on cancel/clear/resize) ──
let activePointerId = null;
let selectedSprite = null;
let grabbedSprite = null;
let grabJoint = null;

const launchState = {
  active: false,
  startX: 0,
  startY: 0,
  currX: 0,
  currY: 0,
};

const grabTarget = { x: 0, y: 0 };
let pickVec = null;

// Cached DOM references
const ui = {};

// ── p5 setup ─────────────────────────────────────────
function setup() {
  containerEl = document.getElementById('canvas-container');
  const size = getStageSize();
  W = size.w;
  H = size.h;

  // Cap DPR to avoid excessive fill-rate on high-density displays
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));

  cnv = createCanvas(W, H);
  cnv.parent('canvas-container');

  // p5.play v3 uses Planck.js (Box2D) under the hood
  world.gravity.y = 10;
  applyTimeScale();

  // Explicit draw lets overlays render above sprites cleanly
  allSprites.autoDraw = false;

  balls = new Group();
  buildWalls();
  rebuildBackground();

  initUI();
  initPointerEvents();
  updateShapeCountUI(true);
  updateEmptyHint();
}

// ── p5 draw loop ─────────────────────────────────────
function draw() {
  image(bgGfx, 0, 0, W, H);

  allSprites.draw();
  drawOverlays();

  // Cull dynamic bodies that fell below the viewport (no array clone)
  for (let i = balls.length - 1; i >= 0; i--) {
    const s = balls[i];
    if (s.y > H + 80) {
      if (s === grabbedSprite) releaseGrab(false);
      if (s === selectedSprite) deselectSprite();
      s.remove();
    }
  }

  if (balls.length !== lastCount) {
    updateShapeCountUI();
  }

  // Throttle inspector telemetry updates and only run when an object is selected
  if (selectedSprite && !selectedSprite.removed) {
    const now = performance.now();
    if (now - lastInspectorTick >= INSPECTOR_INTERVAL_MS) {
      lastInspectorTick = now;
      updateInspectorValues(selectedSprite);
    }
  } else if (selectedSprite) {
    deselectSprite();
  }
}

// ── Overlays (selection outline, grab tether, slingshot aim) ──
function drawOverlays() {
  if (selectedSprite && !selectedSprite.removed) {
    drawSelectionOutline(selectedSprite);
  }

  if (grabbedSprite && !grabbedSprite.removed && grabJoint) {
    push();
    stroke(143, 168, 255, 175);
    strokeWeight(1.5);
    line(grabbedSprite.x, grabbedSprite.y, grabTarget.x, grabTarget.y);
    noStroke();
    fill(143, 168, 255, 220);
    circle(grabTarget.x, grabTarget.y, 7);
    fill(236, 239, 247, 230);
    circle(grabbedSprite.x, grabbedSprite.y, 4);
    pop();
  }

  if (launchState.active) {
    const dx = launchState.startX - launchState.currX;
    const dy = launchState.startY - launchState.currY;
    const dragDist = Math.hypot(dx, dy);

    push();
    // Spawn origin marker
    noFill();
    stroke(143, 168, 255, 210);
    strokeWeight(1.6);
    circle(launchState.startX, launchState.startY, 14);

    if (dragDist >= LAUNCH_DRAG_THRESHOLD) {
      const rawVx = dx * LAUNCH_SCALE;
      const rawVy = dy * LAUNCH_SCALE;
      const speed = Math.hypot(rawVx, rawVy);
      const clampedRatio = speed > MAX_LAUNCH_SPEED ? MAX_LAUNCH_SPEED / speed : 1;
      const power = Math.min(speed / MAX_LAUNCH_SPEED, 1);

      // Pull-back tether
      stroke(236, 239, 247, 90);
      strokeWeight(1.3);
      line(launchState.startX, launchState.startY, launchState.currX, launchState.currY);
      noStroke();
      fill(236, 239, 247, 170);
      circle(launchState.currX, launchState.currY, 7);

      // Forward launch direction arrow (matches pull-back slingshot convention)
      const arrowLen = Math.min(dragDist * clampedRatio, 160);
      const nx = dx / dragDist;
      const ny = dy / dragDist;
      const tipX = launchState.startX + nx * arrowLen;
      const tipY = launchState.startY + ny * arrowLen;

      if (power > 0.8) stroke(255, 209, 102, 225);
      else stroke(143, 168, 255, 230);
      strokeWeight(2.2);
      line(launchState.startX, launchState.startY, tipX, tipY);

      const headLen = 9;
      const angle = Math.atan2(ny, nx);
      line(tipX, tipY, tipX - headLen * Math.cos(angle - 0.5), tipY - headLen * Math.sin(angle - 0.5));
      line(tipX, tipY, tipX - headLen * Math.cos(angle + 0.5), tipY - headLen * Math.sin(angle + 0.5));
    }
    pop();
  }
}

function drawSelectionOutline(s) {
  push();
  translate(s.x, s.y);
  rotate(s.rotation);
  noFill();
  stroke(143, 168, 255, 230);
  strokeWeight(2);

  if (s.shape === 'circle') {
    circle(0, 0, s.d + 8);
  } else if (s.shape === 'box') {
    rectMode(CENTER);
    rect(0, 0, s.w + 8, s.h + 8, 3);
  } else {
    // Polygon / triangle: outline using the body's local radius
    const r = Math.max(s.w, s.h) * 0.62 + 5;
    circle(0, 0, r * 2);
  }
  pop();
}

// ── Responsive resize ────────────────────────────────
function getStageSize() {
  const w = Math.max(240, Math.round(containerEl ? containerEl.clientWidth : window.innerWidth));
  const h = Math.max(240, Math.round(containerEl ? containerEl.clientHeight : window.innerHeight));
  return { w, h };
}

function windowResized() {
  if (resizeRaf) cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = 0;
    const { w: newW, h: newH } = getStageSize();
    if (newW === W && newH === H) return;

    // Release active drags so joints never pull across resized coordinates
    cancelActiveInteraction();

    const oldW = W;
    const oldH = H;
    W = newW;
    H = newH;

    const targetDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (pixelDensity() !== targetDpr) pixelDensity(targetDpr);

    // Reposition bodies and rebuild walls/backdrop BEFORE resizeCanvas(),
    // because p5.js triggers a synchronous redraw() inside resizeCanvas().
    repositionBodies(oldW, oldH, W, H);
    rebuildWalls();
    rebuildBackground();
    resizeCanvas(W, H);
  });
}

function repositionBodies(oldW, oldH, newW, newH) {
  if (!balls || oldW <= 0 || oldH <= 0) return;

  const scaleX = newW / oldW;
  const scaleY = newH / oldH;
  const pad = 28;

  for (let i = 0; i < balls.length; i++) {
    const s = balls[i];
    s.x = constrain(s.x * scaleX, pad, Math.max(pad, newW - pad));
    s.y = constrain(s.y * scaleY, pad, Math.max(pad, newH - pad));
    s.sleeping = false;
  }
}

// ── Unified pointer pipeline (mouse + touch) ─────────
function initPointerEvents() {
  const el = cnv.elt;
  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', onPointerUp);
  el.addEventListener('pointercancel', onPointerCancel);
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('blur', cancelActiveInteraction);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelActiveInteraction();
  });
}

function getCanvasPoint(e) {
  const rect = cnv.elt.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
}

function onPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (activePointerId !== null) return;

  const pt = getCanvasPoint(e);
  if (pt.x < 0 || pt.x > W || pt.y < 0 || pt.y > H) return;

  if (toolMode === 'spawn') {
    spawnShape(pt.x, pt.y);
    return;
  }

  if (toolMode === 'launch') {
    activePointerId = e.pointerId;
    safeSetCapture(e.pointerId);
    launchState.active = true;
    launchState.startX = pt.x;
    launchState.startY = pt.y;
    launchState.currX = pt.x;
    launchState.currY = pt.y;
    return;
  }

  if (toolMode === 'grab') {
    const hit = pickDynamicSprite(pt.x, pt.y);
    if (!hit) return;
    activePointerId = e.pointerId;
    safeSetCapture(e.pointerId);
    startGrab(hit, pt.x, pt.y);
    return;
  }

  if (toolMode === 'select') {
    const hit = pickDynamicSprite(pt.x, pt.y);
    if (hit) selectSprite(hit);
    else deselectSprite();
    return;
  }

  if (toolMode === 'erase') {
    const hit = pickDynamicSprite(pt.x, pt.y);
    if (hit) deleteSprite(hit);
  }
}

function onPointerMove(e) {
  if (activePointerId === null || e.pointerId !== activePointerId) return;
  const pt = getCanvasPoint(e);

  if (launchState.active) {
    launchState.currX = pt.x;
    launchState.currY = pt.y;
    return;
  }

  if (grabbedSprite && grabJoint) {
    grabTarget.x = constrain(pt.x, 8, W - 8);
    grabTarget.y = constrain(pt.y, 8, H - 8);
    grabJoint.target = grabTarget;
    grabbedSprite.sleeping = false;
  }
}

function onPointerUp(e) {
  if (activePointerId === null || e.pointerId !== activePointerId) return;
  safeReleaseCapture(e.pointerId);
  activePointerId = null;

  if (launchState.active) {
    const pt = getCanvasPoint(e);
    const dx = launchState.startX - pt.x;
    const dy = launchState.startY - pt.y;
    const dragDist = Math.hypot(dx, dy);
    const startX = launchState.startX;
    const startY = launchState.startY;
    launchState.active = false;

    if (dragDist >= LAUNCH_DRAG_THRESHOLD) {
      let vx = dx * LAUNCH_SCALE;
      let vy = dy * LAUNCH_SCALE;
      const spd = Math.hypot(vx, vy);
      if (spd > MAX_LAUNCH_SPEED) {
        const s = MAX_LAUNCH_SPEED / spd;
        vx *= s;
        vy *= s;
      }
      spawnShape(startX, startY, vx, vy);
    } else {
      spawnShape(startX, startY);
    }
    return;
  }

  if (grabJoint || grabbedSprite) {
    releaseGrab(true);
  }
}

function onPointerCancel(e) {
  if (activePointerId !== null && e.pointerId !== activePointerId) return;
  cancelActiveInteraction();
}

function safeSetCapture(pointerId) {
  try { cnv.elt.setPointerCapture(pointerId); } catch {}
}

function safeReleaseCapture(pointerId) {
  try {
    if (cnv.elt.hasPointerCapture(pointerId)) cnv.elt.releasePointerCapture(pointerId);
  } catch {}
}

function cancelActiveInteraction() {
  if (activePointerId !== null) {
    safeReleaseCapture(activePointerId);
    activePointerId = null;
  }
  launchState.active = false;
  releaseGrab(false);
}

// ── Grab & throw (Planck MouseJoint via p5.play GrabberJoint) ──
function startGrab(sprite, x, y) {
  releaseGrab(false);
  grabbedSprite = sprite;
  grabbedSprite.sleeping = false;
  grabTarget.x = constrain(x, 8, W - 8);
  grabTarget.y = constrain(y, 8, H - 8);

  grabJoint = new GrabberJoint(sprite);
  grabJoint.visible = false;
  // Scale force with mass and cap it to reduce wall tunneling
  grabJoint.maxForce = Math.min(900, Math.max(180, sprite.mass * 220));
  grabJoint.target = grabTarget;

  document.body.classList.add('is-dragging');
}

function releaseGrab(clampVelocity) {
  if (grabJoint) {
    if (!grabJoint._removed) grabJoint.remove();
    grabJoint = null;
  }
  if (grabbedSprite && clampVelocity && !grabbedSprite.removed) {
    const spd = Math.hypot(grabbedSprite.vel.x, grabbedSprite.vel.y);
    if (spd > MAX_THROW_SPEED) {
      const k = MAX_THROW_SPEED / spd;
      grabbedSprite.vel.x *= k;
      grabbedSprite.vel.y *= k;
    }
  }
  grabbedSprite = null;
  document.body.classList.remove('is-dragging');
}

// ── Picking, selection & removal ─────────────────────
function pickDynamicSprite(x, y) {
  if (!balls || balls.length === 0) return null;
  const meter = world.meterSize || 60;
  if (!pickVec) pickVec = new planck.Vec2(0, 0);
  pickVec.x = x / meter;
  pickVec.y = y / meter;

  // Iterate backward so the topmost (most recently spawned) sprite wins;
  // tests exact Planck fixture geometry (circle, rotated box, triangle polygon).
  for (let i = balls.length - 1; i >= 0; i--) {
    const s = balls[i];
    if (!s || s.removed || !s.body) continue;
    const xf = s.body.getTransform();
    for (let f = s.body.getFixtureList(); f; f = f.getNext()) {
      if (f.getShape().testPoint(xf, pickVec)) {
        return s;
      }
    }
  }
  return null;
}

function selectSprite(sprite) {
  selectedSprite = sprite;
  lastInspectorTick = 0;
  if (ui.inspector) ui.inspector.hidden = false;
  if (ui.inspectorType) ui.inspectorType.textContent = sprite._c20Type || formatShapeType(sprite.shape);
  if (ui.inspectorSwatch) ui.inspectorSwatch.style.background = String(sprite.color);
  updateInspectorValues(sprite);
}

function deselectSprite() {
  selectedSprite = null;
  if (ui.inspector) ui.inspector.hidden = true;
}

function updateInspectorValues(sprite) {
  if (!sprite || sprite.removed) {
    deselectSprite();
    return;
  }
  if (ui.inspectorMass) {
    ui.inspectorMass.textContent = (sprite.mass ?? 0).toFixed(2);
  }
  if (ui.inspectorSpeed) {
    const spd = Math.hypot(sprite.vel?.x ?? 0, sprite.vel?.y ?? 0);
    ui.inspectorSpeed.textContent = spd.toFixed(2);
  }
}

function deleteSprite(sprite) {
  if (!sprite || sprite.removed) return;
  if (sprite === grabbedSprite) releaseGrab(false);
  if (sprite === selectedSprite) deselectSprite();
  sprite.remove();
  updateShapeCountUI(true);
}

function formatShapeType(shape) {
  if (shape === 'circle') return 'Circle';
  if (shape === 'box') return 'Box';
  return 'Triangle';
}

// ── Keyboard shortcuts ───────────────────────────────
function keyPressed(event) {
  const tag = event?.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (key === ' ' || keyCode === 32) {
    if (event) event.preventDefault();
    shakeWorld();
    return false;
  }
  if (key === '1') chooseShape(1);
  else if (key === '2') chooseShape(2);
  else if (key === '3') chooseShape(3);
  else if (key === 'l' || key === 'L') setToolMode(toolMode === 'launch' ? 'spawn' : 'launch');
  else if (key === 'g' || key === 'G') setToolMode('grab');
  else if (key === 'v' || key === 'V') setToolMode('select');
  else if (key === 'e' || key === 'E') setToolMode('erase');
  else if (key === 'p' || key === 'P') togglePause();
  else if (key === '.' || key === '>') stepOnce();
  else if (key === 'c' || key === 'C') clearShapes();
  else if ((key === 'Delete' || key === 'Backspace' || keyCode === 46 || keyCode === 8) && selectedSprite) {
    if (event) event.preventDefault();
    deleteSprite(selectedSprite);
    return false;
  } else if (key === 'Escape') {
    closeSettings();
    cancelActiveInteraction();
    deselectSprite();
  }
}

// ── Spawn a physics shape ────────────────────────────
function spawnShape(x, y, initVx, initVy) {
  if (balls.length >= MAX_SHAPES) {
    const oldest = balls[0];
    if (oldest === grabbedSprite) releaseGrab(false);
    if (oldest === selectedSprite) deselectSprite();
    oldest.remove();
  }

  const sizeScale = W < 500 ? 0.85 : 1;

  let s;
  if (shapeMode === 1) {
    s = new balls.Sprite(x, y, random(24, 56) * sizeScale);
  } else if (shapeMode === 2) {
    const sz = random(20, 50) * sizeScale;
    s = new balls.Sprite(x, y, sz, sz * random(0.6, 1.4));
    s.rotation = random(-20, 20);
  } else {
    // Triangle (p5.play v3 regular polygon constructor)
    s = new balls.Sprite(x, y, random(28, 54) * sizeScale, 'triangle');
    s.rotation = random(0, 360);
  }

  s._c20Type = SHAPE_NAMES[shapeMode];
  s.color = random(PALETTE);
  s.strokeWeight = 0;

  // Apply physics properties after collider geometry is finalized
  s.mass = random(1, 4);
  s.bounciness = 0.55;
  s.friction = 0.4;

  s.vel.x = typeof initVx === 'number' ? initVx : random(-3, 3);
  s.vel.y = typeof initVy === 'number' ? initVy : random(-2, 1);

  updateShapeCountUI();
  return s;
}

// ── Static boundary walls & ramps ────────────────────
function buildWalls() {
  walls = new Group();

  const t = WALL_THICKNESS;
  const rampW = constrain(W * 0.27, 110, 280);
  const shelfW = constrain(W * 0.19, 86, 200);
  const rampH = Math.round(constrain(Math.min(W, H) * 0.022, 11, 16));

  const defs = [
    [W / 2, H + t / 2, W + t * 2, t, 0],
    [-t / 2, H / 2, t, H + t, 0],
    [W + t / 2, H / 2, t, H + t, 0],
    [W * 0.27, H * 0.54, rampW, rampH, -22],
    [W * 0.73, H * 0.68, rampW, rampH, 22],
    [W * 0.5, H * 0.34, shelfW, rampH, 0],
  ];

  for (const [x, y, w, h, angle] of defs) {
    const wall = new walls.Sprite(x, y, w, h, 'static');
    wall.color = '#151a28';
    wall.stroke = '#2f3852';
    wall.strokeWeight = 1.5;
    if (angle !== 0) wall.rotation = angle;
  }
}

function rebuildWalls() {
  if (walls) {
    for (let i = walls.length - 1; i >= 0; i--) {
      walls[i].remove();
    }
  }
  buildWalls();
}

// ── Tool & mode actions ──────────────────────────────
function chooseShape(mode) {
  shapeMode = mode;
  // Return to ordinary click-to-spawn when switching from manipulation tools;
  // preserve 'launch' so users can pick a new shape to slingshot immediately.
  if (toolMode !== 'spawn' && toolMode !== 'launch') {
    setToolMode('spawn');
  } else {
    syncToolButtons();
  }
}

function setToolMode(mode) {
  if (toolMode !== mode) {
    cancelActiveInteraction();
    if (mode !== 'select') deselectSprite();
    toolMode = mode;
  }

  document.body.classList.remove('mode-spawn', 'mode-launch', 'mode-grab', 'mode-select', 'mode-erase');
  document.body.classList.add(`mode-${toolMode}`);

  syncToolButtons();
  updateEmptyHint();
}

function syncToolButtons() {
  if (ui.shapeButtons) {
    const spawning = toolMode === 'spawn' || toolMode === 'launch';
    for (const btn of ui.shapeButtons) {
      const active = spawning && Number(btn.dataset.shape) === shapeMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }
  if (ui.modeButtons) {
    for (const btn of ui.modeButtons) {
      const active = btn.dataset.mode === toolMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }
}

// ── World & playback actions ─────────────────────────
function shakeWorld() {
  for (let i = 0; i < balls.length; i++) {
    const s = balls[i];
    s.sleeping = false;
    s.vel.x += random(-12, 12);
    s.vel.y += random(-16, -4);
  }

  if (ui.btnShake) {
    ui.btnShake.classList.add('is-pulsing');
    if (shakePulseTimer) clearTimeout(shakePulseTimer);
    shakePulseTimer = setTimeout(() => {
      ui.btnShake.classList.remove('is-pulsing');
      shakePulseTimer = 0;
    }, 180);
  }
}

function applyTimeScale() {
  world.timeScale = isPaused ? 0 : simSpeed;
}

function setSimSpeed(speed) {
  simSpeed = speed;
  applyTimeScale();
  if (!ui.speedButtons) return;
  for (const btn of ui.speedButtons) {
    const active = Number(btn.dataset.speed) === speed;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

function togglePause() {
  isPaused = !isPaused;
  applyTimeScale();

  if (ui.btnPause) {
    ui.btnPause.setAttribute('aria-pressed', String(isPaused));
    ui.btnPause.setAttribute('aria-label', isPaused ? 'Resume simulation' : 'Pause simulation');
    ui.btnPause.setAttribute('title', isPaused ? 'Resume (P)' : 'Pause (P)');
  }
  if (ui.pauseLabel) ui.pauseLabel.textContent = isPaused ? 'Resume' : 'Pause';
  if (ui.iconPause) ui.iconPause.toggleAttribute('hidden', isPaused);
  if (ui.iconPlay) ui.iconPlay.toggleAttribute('hidden', !isPaused);
  if (ui.pauseBadge) ui.pauseBadge.hidden = !isPaused;

  if (ui.btnStep) {
    ui.btnStep.disabled = !isPaused;
    ui.btnStep.setAttribute('title', isPaused ? 'Step one physics frame (.)' : 'Pause first to step');
  }
}

// Advances exactly one Planck/Box2D physics step at the active speed preset
function stepOnce() {
  if (!isPaused) return;
  const dt = (1 / (world.updateRate || 60)) * simSpeed;
  world.physicsUpdate(dt);
  if (selectedSprite) updateInspectorValues(selectedSprite);
}

function clearShapes() {
  cancelActiveInteraction();
  deselectSprite();
  if (!balls) return;
  for (let i = balls.length - 1; i >= 0; i--) {
    balls[i].remove();
  }
  updateShapeCountUI(true);
}

// ── Cached background gradient & dot grid ────────────
function rebuildBackground() {
  if (bgGfx) bgGfx.remove();

  bgGfx = createGraphics(W, H);
  bgGfx.pixelDensity(1);

  const ctx = bgGfx.drawingContext;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0c101b');
  grad.addColorStop(0.65, '#080a12');
  grad.addColorStop(1, '#06070c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const radial = ctx.createRadialGradient(W * 0.5, 0, 10, W * 0.5, 0, Math.max(W, H) * 0.68);
  radial.addColorStop(0, 'rgba(110, 134, 214, 0.08)');
  radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  if (showGrid) {
    ctx.fillStyle = 'rgba(220, 228, 255, 0.075)';
    const step = 32;
    for (let x = step; x < W; x += step) {
      for (let y = step; y < H; y += step) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

// ── Floating HTML UI bindings ────────────────────────
function initUI() {
  ui.shapeCount = document.getElementById('shape-count');
  ui.emptyHint = document.getElementById('empty-hint');
  ui.pauseBadge = document.getElementById('pause-badge');
  ui.btnPause = document.getElementById('btn-pause');
  ui.btnStep = document.getElementById('btn-step');
  ui.pauseLabel = document.getElementById('pause-label');
  ui.iconPause = ui.btnPause?.querySelector('.icon-pause');
  ui.iconPlay = ui.btnPause?.querySelector('.icon-play');
  ui.btnClear = document.getElementById('btn-clear');
  ui.btnShake = document.getElementById('btn-shake');
  ui.btnSettings = document.getElementById('btn-settings');
  ui.settingsPanel = document.getElementById('settings-panel');
  ui.toggleGrid = document.getElementById('toggle-grid');
  ui.toggleHints = document.getElementById('toggle-hints');
  ui.inspector = document.getElementById('object-inspector');
  ui.inspectorSwatch = document.getElementById('inspector-swatch');
  ui.inspectorType = document.getElementById('inspector-type');
  ui.inspectorMass = document.getElementById('inspector-mass');
  ui.inspectorSpeed = document.getElementById('inspector-speed');
  ui.btnDeselect = document.getElementById('btn-deselect');
  ui.btnDeleteSelected = document.getElementById('btn-delete-selected');

  ui.shapeButtons = Array.from(document.querySelectorAll('.tool-btn[data-shape]'));
  ui.modeButtons = Array.from(document.querySelectorAll('.tool-btn[data-mode]'));
  ui.speedButtons = Array.from(document.querySelectorAll('.speed-btn[data-speed]'));

  for (const btn of ui.shapeButtons) {
    btn.addEventListener('click', () => chooseShape(Number(btn.dataset.shape)));
  }

  for (const btn of ui.modeButtons) {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mode;
      if (m === 'launch') setToolMode(toolMode === 'launch' ? 'spawn' : 'launch');
      else setToolMode(m);
    });
  }

  for (const btn of ui.speedButtons) {
    btn.addEventListener('click', () => setSimSpeed(Number(btn.dataset.speed)));
  }

  ui.btnShake?.addEventListener('click', shakeWorld);
  ui.btnPause?.addEventListener('click', togglePause);
  ui.btnStep?.addEventListener('click', stepOnce);
  ui.btnClear?.addEventListener('click', clearShapes);
  ui.btnDeselect?.addEventListener('click', deselectSprite);
  ui.btnDeleteSelected?.addEventListener('click', () => {
    if (selectedSprite) deleteSprite(selectedSprite);
  });

  ui.btnSettings?.addEventListener('click', () => {
    const opening = ui.settingsPanel.hidden;
    ui.settingsPanel.hidden = !opening;
    ui.btnSettings.setAttribute('aria-expanded', String(opening));
  });

  ui.toggleGrid?.addEventListener('change', (e) => {
    showGrid = e.target.checked;
    rebuildBackground();
  });

  ui.toggleHints?.addEventListener('change', (e) => {
    document.body.classList.toggle('hide-hints', !e.target.checked);
  });

  document.addEventListener('pointerdown', (e) => {
    if (!ui.settingsPanel || ui.settingsPanel.hidden) return;
    if (ui.settingsPanel.contains(e.target) || ui.btnSettings.contains(e.target)) return;
    closeSettings();
  });

  setToolMode('spawn');
  setSimSpeed(1);
}

function closeSettings() {
  if (!ui.settingsPanel || ui.settingsPanel.hidden) return;
  ui.settingsPanel.hidden = true;
  ui.btnSettings?.setAttribute('aria-expanded', 'false');
}

function updateShapeCountUI(force = false) {
  const count = balls ? balls.length : 0;
  if (!force && count === lastCount) return;
  lastCount = count;

  if (ui.shapeCount) {
    ui.shapeCount.textContent = `${count} / ${MAX_SHAPES}`;
  }
  if (ui.emptyHint) {
    ui.emptyHint.classList.toggle('is-hidden', count > 0);
  }
}

function updateEmptyHint() {
  if (!ui.emptyHint) return;
  if (toolMode === 'launch') {
    ui.emptyHint.textContent = 'Press and pull back to aim and launch';
  } else {
    ui.emptyHint.textContent = 'Click or tap anywhere to drop a shape';
  }
}
