// ─────────────────────────────────────────────
//  C20  –  p5.play v3 + Planck.js Physics Lab
//  Click or tap to drop shapes, Space to shake
// ─────────────────────────────────────────────

// ── Config & state ───────────────────────────
const MAX_SHAPES = 80;
const WALL_THICKNESS = 36;

// Shape mode: 1=circle, 2=box, 3=triangle
let shapeMode = 1;
let isPaused = false;
let showGrid = true;

// Responsive stage dimensions (CSS pixels)
let W = 640;
let H = 480;

// Sprite groups
let balls;       // falling physics objects
let walls;       // static boundary walls & ramps

// Colour palette (preserved from Phase 1)
const PALETTE = [
  '#ff6b6b', '#ffa94d', '#ffe066',
  '#69db7c', '#4dabf7', '#cc5de8', '#f06595'
];

let cnv;         // p5 canvas reference
let containerEl; // canvas wrapper element
let bgGfx;       // off-screen background gradient + optional grid
let resizeRaf = 0;
let lastCount = -1;
let shakePulseTimer = 0;

// Cached DOM references (updated only on state change)
const ui = {};

// ── p5 setup ─────────────────────────────────
function setup() {
  containerEl = document.getElementById('canvas-container');
  const size = getStageSize();
  W = size.w;
  H = size.h;

  // Cap pixel density for crisp rendering without excessive fill-rate cost
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));

  cnv = createCanvas(W, H);
  cnv.parent('canvas-container');

  // p5.play v3 uses Planck.js (Box2D) under the hood; world gravity
  world.gravity.y = 10;

  // Explicit draw inside draw() keeps layering clean
  allSprites.autoDraw = false;

  balls = new Group();
  buildWalls();
  rebuildBackground();

  initUI();
  updateShapeCountUI(true);
}

// ── p5 draw loop ─────────────────────────────
function draw() {
  // Static cached backdrop (gradient + optional baked grid)
  image(bgGfx, 0, 0, W, H);

  // Render sprites (p5.play handles physics stepping via world.timeScale)
  allSprites.draw();

  // Remove sprites that fell below the viewport (no per-frame array clone)
  for (let i = balls.length - 1; i >= 0; i--) {
    if (balls[i].y > H + 80) balls[i].remove();
  }

  // Only mutate DOM when count actually changes
  if (balls.length !== lastCount) {
    updateShapeCountUI();
  }
}

// ── Responsive resize ────────────────────────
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

    const oldW = W;
    const oldH = H;
    W = newW;
    H = newH;

    // Adapt DPR if window moved across displays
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

// ── Input ────────────────────────────────────
function mousePressed(event) {
  if (event && typeof event.button === 'number' && event.button !== 0) return;
  if (cnv && event && event.target !== cnv.elt) return;
  if (mouseX < 0 || mouseX > W || mouseY < 0 || mouseY > H) return;
  spawnShape(mouseX, mouseY);
}

function keyPressed(event) {
  const tag = event?.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (key === ' ' || keyCode === 32) {
    if (event) event.preventDefault();
    shakeWorld();
    return false;
  }
  if (key === '1') setShapeMode(1);
  else if (key === '2') setShapeMode(2);
  else if (key === '3') setShapeMode(3);
  else if (key === 'p' || key === 'P') togglePause();
  else if (key === 'c' || key === 'C') clearShapes();
  else if (key === 'Escape') closeSettings();
}

// ── Spawn a physics shape ────────────────────
function spawnShape(x, y) {
  // Cap total on-screen shapes to keep performance smooth
  if (balls.length >= MAX_SHAPES) balls[0].remove();

  // Slightly compact sizes on narrow phone viewports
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

  s.color = random(PALETTE);
  s.strokeWeight = 0;

  // Apply physics properties after collider geometry is finalized
  s.mass = random(1, 4);
  s.bounciness = 0.55;
  s.friction = 0.4;

  // Give it a little random kick
  s.vel.x = random(-3, 3);
  s.vel.y = random(-2, 1);

  updateShapeCountUI();
}

// ── Static boundary walls & ramps ────────────
function buildWalls() {
  walls = new Group();

  const t = WALL_THICKNESS;
  const rampW = constrain(W * 0.27, 110, 280);
  const shelfW = constrain(W * 0.19, 86, 200);
  const rampH = Math.round(constrain(Math.min(W, H) * 0.022, 11, 16));

  const defs = [
    // Boundary floor and side walls (overlapped at bottom corners)
    [W / 2, H + t / 2, W + t * 2, t, 0],
    [-t / 2, H / 2, t, H + t, 0],
    [W + t / 2, H / 2, t, H + t, 0],
    // Two angled ramps in the middle
    [W * 0.27, H * 0.54, rampW, rampH, -22],
    [W * 0.73, H * 0.68, rampW, rampH, 22],
    // Center shelf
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

// ── World actions ────────────────────────────
function setShapeMode(mode) {
  shapeMode = mode;
  if (!ui.shapeButtons) return;
  for (const btn of ui.shapeButtons) {
    const active = Number(btn.dataset.shape) === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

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

function togglePause() {
  isPaused = !isPaused;
  world.timeScale = isPaused ? 0 : 1;

  if (ui.btnPause) {
    ui.btnPause.setAttribute('aria-pressed', String(isPaused));
    ui.btnPause.setAttribute('aria-label', isPaused ? 'Resume simulation' : 'Pause simulation');
    ui.btnPause.setAttribute('title', isPaused ? 'Resume (P)' : 'Pause (P)');
  }
  if (ui.pauseLabel) ui.pauseLabel.textContent = isPaused ? 'Resume' : 'Pause';
  if (ui.iconPause) ui.iconPause.hidden = isPaused;
  if (ui.iconPlay) ui.iconPlay.hidden = !isPaused;
  if (ui.pauseBadge) ui.pauseBadge.hidden = !isPaused;
}

function clearShapes() {
  if (!balls) return;
  for (let i = balls.length - 1; i >= 0; i--) {
    balls[i].remove();
  }
  updateShapeCountUI(true);
}

// ── Cached background gradient & dot grid ────
function rebuildBackground() {
  if (bgGfx) bgGfx.remove();

  bgGfx = createGraphics(W, H);
  // Keep off-screen backdrop at 1x pixel density to save memory/fill-rate
  bgGfx.pixelDensity(1);

  const ctx = bgGfx.drawingContext;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0c101b');
  grad.addColorStop(0.65, '#080a12');
  grad.addColorStop(1, '#06070c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top studio vignette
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

// ── Floating HTML UI bindings ────────────────
function initUI() {
  ui.shapeCount = document.getElementById('shape-count');
  ui.emptyHint = document.getElementById('empty-hint');
  ui.pauseBadge = document.getElementById('pause-badge');
  ui.btnPause = document.getElementById('btn-pause');
  ui.pauseLabel = document.getElementById('pause-label');
  ui.iconPause = ui.btnPause?.querySelector('.icon-pause');
  ui.iconPlay = ui.btnPause?.querySelector('.icon-play');
  ui.btnClear = document.getElementById('btn-clear');
  ui.btnShake = document.getElementById('btn-shake');
  ui.btnSettings = document.getElementById('btn-settings');
  ui.settingsPanel = document.getElementById('settings-panel');
  ui.toggleGrid = document.getElementById('toggle-grid');
  ui.toggleHints = document.getElementById('toggle-hints');
  ui.shapeButtons = Array.from(document.querySelectorAll('.tool-btn[data-shape]'));

  for (const btn of ui.shapeButtons) {
    btn.addEventListener('click', () => setShapeMode(Number(btn.dataset.shape)));
  }

  ui.btnShake?.addEventListener('click', shakeWorld);
  ui.btnPause?.addEventListener('click', togglePause);
  ui.btnClear?.addEventListener('click', clearShapes);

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

  // Close settings when clicking anywhere outside panel & toggle button
  document.addEventListener('pointerdown', (e) => {
    if (!ui.settingsPanel || ui.settingsPanel.hidden) return;
    if (ui.settingsPanel.contains(e.target) || ui.btnSettings.contains(e.target)) return;
    closeSettings();
  });

  setShapeMode(shapeMode);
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
