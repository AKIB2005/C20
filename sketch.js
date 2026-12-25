// ─────────────────────────────────────────────────────────────
//  C20  –  p5.play v3 + Planck.js Physics Lab
//  Phase 8: Final performance optimization, accessibility,
//           code hygiene & release readiness
// ─────────────────────────────────────────────────────────────

// ── Config & constants ───────────────────────────────────────
const MAX_SHAPES = 80;
const MAX_JOINTS = 40;
const WALL_THICKNESS = 36;
const DEFAULT_GRAVITY = 10;
const GRAVITY_MIN = 0;
const GRAVITY_MAX = 25;
const LAUNCH_SCALE = 0.14;
const MAX_LAUNCH_SPEED = 22;
const MAX_THROW_SPEED = 24;
const LAUNCH_DRAG_THRESHOLD = 6;
const INSPECTOR_INTERVAL_MS = 120;
const PRESET_EPSILON = 0.001;

// Force field & explosion limits (bounded for simulation stability)
const FORCE_RADIUS_MIN = 80;
const FORCE_RADIUS_MAX = 360;
const FORCE_STRENGTH_MIN = 10;
const FORCE_STRENGTH_MAX = 120;
const MAX_FORCE_PER_BODY = 85;
const MAX_FIELD_SPEED = 24;

const EXPLODE_RADIUS_MIN = 80;
const EXPLODE_RADIUS_MAX = 400;
const EXPLODE_STRENGTH_MIN = 5;
const EXPLODE_STRENGTH_MAX = 40;
const MAX_EXPLOSION_DV = 22;

// Distance joint parameters (Planck.js v1.4.2 uses frequencyHz & dampingRatio)
const JOINT_FREQUENCY_HZ = 5;
const JOINT_DAMPING_RATIO = 0.7;

// Visual effect pool capacities (allocated once at startup)
const MAX_PARTICLES_POOL = 160;
const MAX_RINGS_POOL = 12;
const MAX_TRAIL_CAPACITY = 12;
const IMPACT_COOLDOWN_SEC = 0.07;
const LAUNCH_TRAIL_DURATION_SEC = 1.4;
const MAX_IMPACTS_PER_STEP = 6;

const EFFECT_QUALITY = {
  low: { maxParticles: 48, perImpact: 3, maxTrailLen: 5, trailMinSpeed: 7.5, rings: false },
  medium: { maxParticles: 96, perImpact: 5, maxTrailLen: 8, trailMinSpeed: 5.5, rings: true },
  high: { maxParticles: 160, perImpact: 8, maxTrailLen: 12, trailMinSpeed: 4.5, rings: true },
};

const PROP_LIMITS = {
  density: { min: 0.1, max: 10 },
  friction: { min: 0, max: 1 },
  restitution: { min: 0, max: 1 },
};

const SHAPE_NAMES = {
  1: 'Circle',
  2: 'Box',
  3: 'Triangle',
  4: 'Pentagon',
  5: 'Hexagon',
};

const EXPLOSION_FX_CSS = 'rgb(255,212,132)';

// Sandbox material presets (distinct relative simulation behavior;
// not calibrated to real-world engineering units).
const MATERIALS = {
  wood: {
    label: 'Wood',
    density: 1.0,
    friction: 0.45,
    restitution: 0.28,
    color: '#d49a6a',
    stroke: '#9f6b43',
    strokeWeight: 1.5,
    fxRgb: [224, 178, 134],
    fxCss: 'rgb(224,178,134)',
    trailRgb: [212, 154, 106],
    trailCss: 'rgb(212,154,106)',
    spark: false,
  },
  rubber: {
    label: 'Rubber',
    density: 1.2,
    friction: 0.75,
    restitution: 0.85,
    color: '#e86a78',
    stroke: '#f7a3ad',
    strokeWeight: 1.5,
    fxRgb: [244, 146, 158],
    fxCss: 'rgb(244,146,158)',
    trailRgb: [232, 106, 120],
    trailCss: 'rgb(232,106,120)',
    spark: false,
  },
  metal: {
    label: 'Metal',
    density: 4.5,
    friction: 0.30,
    restitution: 0.16,
    color: '#8d99ae',
    stroke: '#c7d2e2',
    strokeWeight: 1.5,
    fxRgb: [226, 232, 246],
    fxCss: 'rgb(226,232,246)',
    sparkRgb: [255, 214, 128],
    sparkCss: 'rgb(255,214,128)',
    trailRgb: [164, 178, 200],
    trailCss: 'rgb(164,178,200)',
    spark: true,
  },
  ice: {
    label: 'Ice',
    density: 0.8,
    friction: 0.03,
    restitution: 0.18,
    color: '#7dd3fc',
    stroke: '#cfefff',
    strokeWeight: 1.5,
    fxRgb: [204, 240, 255],
    fxCss: 'rgb(204,240,255)',
    trailRgb: [125, 211, 252],
    trailCss: 'rgb(125,211,252)',
    spark: false,
  },
};

// ── Simulation state ─────────────────────────────────────────
let shapeMode = 1;            // 1=circle, 2=box, 3=triangle, 4=pentagon, 5=hexagon
let activeMaterial = 'wood';  // key in MATERIALS
let toolMode = 'spawn';       // 'spawn' | 'launch' | 'grab' | 'select' | 'erase'
let isPaused = false;
let simSpeed = 1;             // 0.25 | 0.5 | 1
let gravityY = DEFAULT_GRAVITY;
let showGrid = true;

// Visual effects state (initialized with device & reduced-motion defaults)
let reducedMotionQuery = null;
let prefersReducedMotion = false;
let effectsEnabled = true;
let trailsEnabled = true;
let effectQuality = 'medium';

let W = 640;
let H = 480;

let balls;                    // dynamic physics bodies
let walls;                    // static boundary walls & ramps
let cnv;                      // p5 canvas element wrapper
let canvasRect = null;        // cached DOMRect to avoid layout reads on pointermove
let containerEl;
let bgGfx;                    // cached 1x-DPR gradient + optional grid
let resizeRaf = 0;
let lastCount = -1;
let lastInspectorTick = 0;
let shakePulseTimer = 0;

// ── Pre-allocated effect pools (zero per-frame allocations) ──
const particlePool = [];
let particleCursor = 0;
let activeParticles = 0;

const ringPool = [];
let ringCursor = 0;
let activeRings = 0;

let lastPhysicsTime = 0;
let lastImpactStepTime = -1;
let impactsThisStep = 0;
let worldManifold = null;     // reused Planck WorldManifold instance

// ── Interaction state (reused, cleaned up on cancel/clear/resize) ──
let activePointerId = null;
let selectedSprite = null;
let hoverSprite = null;
let grabbedSprite = null;
let grabJoint = null;

// Force field, explosion & distance joint state
let forceRadius = 190;
let forceStrength = 55;
let explodeRadius = 220;
let explodeStrength = 20;

const fieldState = {
  active: false,
  mode: 'attract',
  x: 0,
  y: 0,
  hoverX: 0,
  hoverY: 0,
  hasHover: false,
};

let forceVec = null;          // reused Planck.Vec2 for force/impulse application
let connectFirstSprite = null;
const distanceLinks = [];     // { spriteA, spriteB, joint } — stable sprite refs

// Scene persistence & popover focus management state
let pendingSceneLoad = null;  // { scene, label } awaiting confirmation
let toastTimer = 0;
let lastFocusedBeforeSettings = null;
let lastFocusedBeforeScenes = null;
let lastFocusedBeforeConfirm = null;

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

// ── p5 setup ─────────────────────────────────────────────────
function setup() {
  containerEl = document.getElementById('canvas-container');
  const size = getStageSize();
  W = size.w;
  H = size.h;

  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));

  cnv = createCanvas(W, H);
  cnv.parent('canvas-container');
  refreshCanvasRect();

  initEffectPools();
  initEffectDefaults();

  // p5.play v3 uses Planck.js (Box2D) under the hood
  world.gravity.y = gravityY;
  applyTimeScale();
  lastPhysicsTime = world.physicsTime || 0;
  world.on('post-solve', onPostSolve);

  // Explicit draw lets trails, sprites, particles, and overlays layer cleanly
  allSprites.autoDraw = false;

  balls = new Group();
  buildWalls();
  rebuildBackground();

  initUI();
  initPointerEvents();
  updateShapeCountUI(true);
  updateEmptyHint();
}

// ── p5 draw loop ─────────────────────────────────────────────
function draw() {
  image(bgGfx, 0, 0, W, H);

  // Apply continuous Attract/Repel forces only while simulation is running
  if (fieldState.active && !isPaused) {
    applyForceField(fieldState.mode, fieldState.x, fieldState.y);
  }

  // Advance visual-only systems strictly when simulation time progresses
  const pt = world.physicsTime || 0;
  const simDt = pt - lastPhysicsTime;
  if (simDt > 0) {
    lastPhysicsTime = pt;
    const clampedDt = Math.min(simDt, 0.05);
    if (trailsEnabled) sampleTrails(pt);
    if (effectsEnabled) stepEffects(clampedDt);
  }

  if (trailsEnabled) drawTrails();

  allSprites.draw();

  if (distanceLinks.length > 0) drawDistanceLinks();

  if (effectsEnabled) {
    drawParticles();
    drawRings();
  }

  drawOverlays();

  // Cull dynamic bodies that fell below the viewport (no array clone)
  for (let i = balls.length - 1; i >= 0; i--) {
    const s = balls[i];
    if (s.y > H + 80) {
      cleanupSpriteRefs(s);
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
      updateInspectorTelemetry(selectedSprite);
    }
  } else if (selectedSprite) {
    deselectSprite();
  }

  if (hoverSprite && hoverSprite.removed) {
    hoverSprite = null;
  }
}

// ── Effect pools & collision emission ────────────────────────
function initEffectPools() {
  particlePool.length = 0;
  for (let i = 0; i < MAX_PARTICLES_POOL; i++) {
    particlePool.push({
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      age: 0, life: 0.35,
      size: 2,
      css: 'rgb(220,228,245)',
      spark: false,
    });
  }

  ringPool.length = 0;
  for (let i = 0; i < MAX_RINGS_POOL; i++) {
    ringPool.push({
      active: false,
      x: 0, y: 0,
      age: 0, life: 0.28,
      startR: 8, endR: 28,
      css: 'rgb(143,168,255)',
    });
  }
}

function initEffectDefaults() {
  if (window.matchMedia) {
    reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    prefersReducedMotion = reducedMotionQuery.matches;
    reducedMotionQuery.addEventListener('change', (e) => {
      prefersReducedMotion = e.matches;
      if (prefersReducedMotion) {
        setEffectsEnabled(false);
        setTrailsEnabled(false);
        setEffectQuality('low');
      }
      syncReducedMotionBadge();
    });
  }

  const isConstrained = W < 640 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  if (prefersReducedMotion) {
    effectsEnabled = false;
    trailsEnabled = false;
    effectQuality = 'low';
  } else if (isConstrained) {
    effectsEnabled = true;
    trailsEnabled = false;
    effectQuality = 'low';
  } else {
    effectsEnabled = true;
    trailsEnabled = true;
    effectQuality = 'medium';
  }
}

function onPostSolve(contact, impulse) {
  if (!effectsEnabled || !contact || !impulse) return;

  const pt = world.physicsTime || 0;
  if (pt !== lastImpactStepTime) {
    lastImpactStepTime = pt;
    impactsThisStep = 0;
  }
  if (impactsThisStep >= MAX_IMPACTS_PER_STEP) return;

  const normals = impulse.normalImpulses;
  if (!normals || normals.length === 0) return;
  let maxImp = normals[0];
  if (normals.length > 1 && normals[1] > maxImp) maxImp = normals[1];
  if (maxImp <= 0.001) return;

  const bodyA = contact.getFixtureA()?.getBody();
  const bodyB = contact.getFixtureB()?.getBody();
  if (!bodyA || !bodyB) return;

  // Mass-independent normal velocity delta (avoids resting heavy bodies emitting particles)
  const massA = bodyA.isDynamic() ? bodyA.getMass() : 0;
  const massB = bodyB.isDynamic() ? bodyB.getMass() : 0;
  const invMassA = massA > 0 ? 1 / massA : 0;
  const invMassB = massB > 0 ? 1 / massB : 0;
  const invMassSum = invMassA + invMassB;
  if (invMassSum <= 0) return;
  const deltaVn = maxImp * invMassSum;
  const threshold = Math.max(1.35, gravityY * 0.09);
  if (deltaVn < threshold) return;

  const sprA = bodyA.sprite;
  const sprB = bodyB.sprite;
  const dynA = sprA && !sprA.removed && massA > 0;
  const dynB = sprB && !sprB.removed && massB > 0;
  if (!dynA && !dynB) return;

  // Per-body cooldown prevents sustained-contact chatter
  const primary = dynA && (!dynB || massA <= massB) ? sprA : sprB;
  if (primary._lastFxTime !== undefined && pt - primary._lastFxTime < IMPACT_COOLDOWN_SEC) {
    return;
  }
  primary._lastFxTime = pt;

  if (!worldManifold) worldManifold = new planck.WorldManifold();
  contact.getWorldManifold(worldManifold);
  const cp = worldManifold.points[0];
  if (!cp) return;

  const meter = world.meterSize || 60;
  const x = cp.x * meter;
  const y = cp.y * meter;
  if (x < -20 || x > W + 20 || y < -20 || y > H + 20) return;

  const intensity = Math.min(1, (deltaVn - threshold) / 9);
  const sign = primary === sprA ? -1 : 1;
  const nx = worldManifold.normal.x * sign;
  const ny = worldManifold.normal.y * sign;
  const mat = MATERIALS[primary._c20Material] || MATERIALS.wood;

  emitImpactBurst(x, y, nx, ny, intensity, mat);
  impactsThisStep++;
}

function emitImpactBurst(x, y, nx, ny, intensity, mat) {
  const tier = EFFECT_QUALITY[effectQuality];
  const count = Math.max(1, Math.round(1 + intensity * (tier.perImpact - 1)));
  const useSpark = mat.spark && intensity > 0.35;
  const css = useSpark ? mat.sparkCss : mat.fxCss;
  const baseAngle = Math.atan2(ny, nx);

  for (let i = 0; i < count; i++) {
    if (activeParticles >= tier.maxParticles) break;
    const p = nextParticleSlot();
    if (!p) break;

    const angle = baseAngle + (Math.random() - 0.5) * 1.9;
    const speed = (40 + Math.random() * 115) * (0.55 + intensity * 0.9);

    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed - 12;
    p.age = 0;
    p.life = useSpark ? 0.16 + Math.random() * 0.14 : 0.24 + Math.random() * 0.22;
    p.size = useSpark ? 1.5 : (1.8 + Math.random() * 1.8) * (0.85 + intensity * 0.35);
    p.css = css;
    p.spark = useSpark;
    activeParticles++;
  }
}

function nextParticleSlot() {
  const len = particlePool.length;
  for (let i = 0; i < len; i++) {
    const idx = (particleCursor + i) % len;
    if (!particlePool[idx].active) {
      particleCursor = (idx + 1) % len;
      return particlePool[idx];
    }
  }
  return null;
}

function emitRing(x, y, startR, endR, rgb, life = 0.28) {
  if (!effectsEnabled || !EFFECT_QUALITY[effectQuality].rings) return;
  const len = ringPool.length;
  let slot = null;
  for (let i = 0; i < len; i++) {
    const idx = (ringCursor + i) % len;
    if (!ringPool[idx].active) {
      ringCursor = (idx + 1) % len;
      slot = ringPool[idx];
      break;
    }
  }
  if (!slot) {
    slot = ringPool[ringCursor];
    ringCursor = (ringCursor + 1) % len;
  } else {
    activeRings++;
  }

  slot.active = true;
  slot.x = x;
  slot.y = y;
  slot.age = 0;
  slot.life = life;
  slot.startR = startR;
  slot.endR = endR;
  slot.css = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

function stepEffects(dt) {
  if (activeParticles > 0) {
    const drag = Math.max(0, 1 - dt * 2.8);
    const grav = gravityY * 22;
    for (let i = 0; i < particlePool.length; i++) {
      const p = particlePool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        activeParticles--;
        continue;
      }
      p.vx *= drag;
      p.vy = p.vy * drag + grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  if (activeRings > 0) {
    for (let i = 0; i < ringPool.length; i++) {
      const r = ringPool[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        activeRings--;
      }
    }
  }
}

function drawParticles() {
  if (activeParticles <= 0) return;
  const ctx = drawingContext;
  ctx.save();
  ctx.lineCap = 'round';
  let lastStroke = '';
  let lastFill = '';

  for (let i = 0; i < particlePool.length; i++) {
    const p = particlePool[i];
    if (!p.active) continue;
    const t = 1 - p.age / p.life;
    const alpha = t * t * 0.85;
    if (alpha <= 0.02) continue;

    ctx.globalAlpha = alpha;
    if (p.spark) {
      if (p.css !== lastStroke) {
        ctx.strokeStyle = p.css;
        lastStroke = p.css;
      }
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
      ctx.stroke();
    } else {
      if (p.css !== lastFill) {
        ctx.fillStyle = p.css;
        lastFill = p.css;
      }
      const s = p.size * (0.55 + t * 0.45);
      ctx.fillRect(p.x - s * 0.5, p.y - s * 0.5, s, s);
    }
  }

  ctx.restore();
}

function drawRings() {
  if (activeRings <= 0) return;
  const ctx = drawingContext;
  ctx.save();
  let lastStroke = '';

  for (let i = 0; i < ringPool.length; i++) {
    const r = ringPool[i];
    if (!r.active) continue;
    const k = r.age / r.life;
    const ease = 1 - (1 - k) * (1 - k);
    const radius = r.startR + (r.endR - r.startR) * ease;
    const alpha = (1 - k) * 0.52;
    if (alpha <= 0.02) continue;

    ctx.globalAlpha = alpha;
    if (r.css !== lastStroke) {
      ctx.strokeStyle = r.css;
      lastStroke = r.css;
    }
    ctx.lineWidth = 1.6 * (1 - k * 0.5);
    ctx.beginPath();
    ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function clearParticlesAndRings() {
  for (let i = 0; i < particlePool.length; i++) particlePool[i].active = false;
  activeParticles = 0;
  for (let i = 0; i < ringPool.length; i++) ringPool[i].active = false;
  activeRings = 0;
}

// ── Bounded motion trails ────────────────────────────────────
function sampleTrails(physicsTime) {
  if (!balls) return;
  const tier = EFFECT_QUALITY[effectQuality];
  const maxLen = tier.maxTrailLen;

  for (let i = 0; i < balls.length; i++) {
    const s = balls[i];
    if (!s || s.removed) continue;

    const spd = Math.hypot(s.vel?.x ?? 0, s.vel?.y ?? 0);
    const launchedBoost = s._launchedUntil && physicsTime < s._launchedUntil;
    const threshold = launchedBoost ? tier.trailMinSpeed * 0.5 : tier.trailMinSpeed;

    if (spd < threshold) {
      // Decay existing trail cleanly when slowing down
      if (s._trailCount > 0) s._trailCount--;
      continue;
    }

    if (!s._trailX) {
      s._trailX = new Float32Array(MAX_TRAIL_CAPACITY);
      s._trailY = new Float32Array(MAX_TRAIL_CAPACITY);
      s._trailHead = 0;
      s._trailCount = 0;
    }

    const head = s._trailHead;
    s._trailX[head] = s.x;
    s._trailY[head] = s.y;
    s._trailHead = (head + 1) % MAX_TRAIL_CAPACITY;
    if (s._trailCount < maxLen) s._trailCount++;
    else if (s._trailCount > maxLen) s._trailCount = maxLen;
  }
}

function drawTrails() {
  if (!balls || balls.length === 0) return;
  const ctx = drawingContext;
  const pt = world.physicsTime || 0;
  const maxLen = EFFECT_QUALITY[effectQuality].maxTrailLen;

  ctx.save();
  ctx.lineCap = 'round';
  let lastStroke = '';

  for (let i = 0; i < balls.length; i++) {
    const s = balls[i];
    if (!s || s.removed || !s._trailCount || s._trailCount < 2) continue;

    const count = Math.min(s._trailCount, maxLen);
    const mat = MATERIALS[s._c20Material] || MATERIALS.wood;
    const trailCss = mat.trailCss;
    if (trailCss !== lastStroke) {
      ctx.strokeStyle = trailCss;
      lastStroke = trailCss;
    }

    const launched = s._launchedUntil && pt < s._launchedUntil;
    const baseAlpha = launched ? 0.42 : 0.24;
    const baseWidth = launched ? 6 : 4;

    const tx = s._trailX;
    const ty = s._trailY;
    const head = s._trailHead;

    for (let k = 1; k < count; k++) {
      const idxNew = (head - k + MAX_TRAIL_CAPACITY) % MAX_TRAIL_CAPACITY;
      const idxOld = (head - k - 1 + MAX_TRAIL_CAPACITY) % MAX_TRAIL_CAPACITY;
      const ratio = 1 - k / count;
      const alpha = ratio * ratio * baseAlpha;
      if (alpha <= 0.015) continue;

      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1, baseWidth * ratio);
      ctx.beginPath();
      ctx.moveTo(tx[idxOld], ty[idxOld]);
      ctx.lineTo(tx[idxNew], ty[idxNew]);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function clearAllTrails() {
  if (!balls) return;
  for (let i = 0; i < balls.length; i++) {
    balls[i]._trailCount = 0;
  }
}

// ── Forces (Attract / Repel), Explosion & Distance Joints ────
function applyForceField(mode, targetX, targetY) {
  if (!balls || balls.length === 0 || world.isLocked()) return;
  if (!forceVec) forceVec = new planck.Vec2(0, 0);

  const isAttract = mode === 'attract';
  const radius = forceRadius;
  const radiusSq = radius * radius;
  const dir = isAttract ? 1 : -1;
  const modeGain = isAttract ? 1 : 1.15;

  for (let i = 0; i < balls.length; i++) {
    const s = balls[i];
    if (!s || s.removed || !s.body || !s.body.isDynamic()) continue;

    const dx = targetX - s.x;
    const dy = targetY - s.y;
    const distSq = dx * dx + dy * dy;
    if (distSq > radiusSq) continue;

    const dist = Math.sqrt(distSq);
    if (dist < 1 && isAttract) continue;

    // Avoid division by zero at the cursor center with softened denominator
    const softDist = Math.max(dist, 24);
    const invLen = dist > 0.001 ? 1 / dist : 0;
    const nx = dist > 0.001 ? dx * invLen : Math.cos(i * 2.39996);
    const ny = dist > 0.001 ? dy * invLen : Math.sin(i * 2.39996);

    const t = 1 - dist / radius;
    const falloff = t * t * (isAttract ? Math.min(1, dist / softDist + 0.15) : 1);
    const massFactor = Math.max(0.5, Math.min(s.mass || 1, 3));
    const mag = Math.min(MAX_FORCE_PER_BODY, forceStrength * 0.45 * modeGain * falloff * massFactor);

    forceVec.x = nx * mag * dir;
    forceVec.y = ny * mag * dir;
    s.body.applyForceToCenter(forceVec, true);

    // Clamp extreme velocities so continuous force fields remain stable
    const spd = Math.hypot(s.vel.x, s.vel.y);
    if (spd > MAX_FIELD_SPEED) {
      const k = MAX_FIELD_SPEED / spd;
      s.vel.x *= k;
      s.vel.y *= k;
    }
  }
}

function triggerExplosion(cx, cy) {
  // Respect pause semantics: do not apply hidden impulses while simulation is paused
  if (isPaused || !balls || world.isLocked()) return 0;
  if (!forceVec) forceVec = new planck.Vec2(0, 0);

  const radius = explodeRadius;
  const radiusSq = radius * radius;
  const pt = world.physicsTime || 0;
  let affected = 0;

  for (let i = 0; i < balls.length; i++) {
    const s = balls[i];
    if (!s || s.removed || !s.body || !s.body.isDynamic()) continue;

    const dx = s.x - cx;
    const dy = s.y - cy;
    const distSq = dx * dx + dy * dy;
    if (distSq > radiusSq) continue;

    const dist = Math.sqrt(distSq);
    let nx;
    let ny;
    if (dist < 0.01) {
      // Deterministic outward spread if body sits exactly at blast center
      const a = i * 2.39996;
      nx = Math.cos(a);
      ny = Math.sin(a);
    } else {
      nx = dx / dist;
      ny = dy / dist;
    }

    const falloff = 1 - dist / radius;
    const gain = 0.25 + 0.75 * falloff;
    const mass = s.body.getMass() || 1;
    // Scale impulse relative to mass with a velocity-delta cap to prevent tunneling.
    // Planck.js applies linear impulse directly as deltaV = impulse / mass.
    const dv = Math.min(MAX_EXPLOSION_DV, (explodeStrength * 0.55 * gain) / Math.max(0.55, Math.sqrt(mass)));
    const imp = dv * mass;

    forceVec.x = nx * imp;
    forceVec.y = ny * imp - (0.08 * mass * gain);
    s.body.applyLinearImpulse(forceVec, s.body.getWorldCenter(), true);
    s._launchedUntil = pt + 0.9;
    affected++;
  }

  // Restrained pooled shockwave + radial flecks (respects Effects toggle & reduced motion)
  if (effectsEnabled) {
    emitRing(cx, cy, 12, radius * 0.9, [255, 209, 102], 0.34);
    emitExplosionBurst(cx, cy);
  }

  return affected;
}

function emitExplosionBurst(cx, cy) {
  const tier = EFFECT_QUALITY[effectQuality];
  const count = Math.min(tier.perImpact * 2, tier.maxParticles - activeParticles);
  for (let i = 0; i < count; i++) {
    const p = nextParticleSlot();
    if (!p) break;
    const a = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
    const spd = 80 + Math.random() * 140;
    p.active = true;
    p.x = cx;
    p.y = cy;
    p.vx = Math.cos(a) * spd;
    p.vy = Math.sin(a) * spd;
    p.age = 0;
    p.life = 0.22 + Math.random() * 0.2;
    p.size = 1.8;
    p.css = EXPLOSION_FX_CSS;
    p.spark = true;
    activeParticles++;
  }
}

function hasLinkBetween(a, b) {
  for (let i = 0; i < distanceLinks.length; i++) {
    const l = distanceLinks[i];
    if ((l.spriteA === a && l.spriteB === b) || (l.spriteA === b && l.spriteB === a)) {
      return true;
    }
  }
  return false;
}

function createDistanceLink(spriteA, spriteB, opts = null) {
  if (world.isLocked()) return null;
  if (!spriteA || !spriteB || spriteA === spriteB) return null;
  if (spriteA.removed || spriteB.removed || !spriteA.body || !spriteB.body) return null;
  if (!spriteA.body.isDynamic() || !spriteB.body.isDynamic()) return null;
  if (distanceLinks.length >= MAX_JOINTS) return null;
  if (hasLinkBetween(spriteA, spriteB)) return null;

  const def = {
    frequencyHz: opts && Number.isFinite(opts.frequencyHz) ? opts.frequencyHz : JOINT_FREQUENCY_HZ,
    dampingRatio: opts && Number.isFinite(opts.dampingRatio) ? opts.dampingRatio : JOINT_DAMPING_RATIO,
    collideConnected: opts && typeof opts.collideConnected === 'boolean' ? opts.collideConnected : true,
  };
  if (opts && Number.isFinite(opts.length) && opts.length > 0) {
    def.length = opts.length;
  }

  const joint = world.createJoint(
    new planck.DistanceJoint(
      def,
      spriteA.body,
      spriteB.body,
      spriteA.body.getWorldCenter(),
      spriteB.body.getWorldCenter()
    )
  );

  const link = { spriteA, spriteB, joint };
  distanceLinks.push(link);
  spriteA.sleeping = false;
  spriteB.sleeping = false;
  updateJointCountUI();
  return link;
}

function removeLinksForSprite(sprite) {
  if (!sprite || distanceLinks.length === 0 || world.isLocked()) return;
  let removed = false;
  for (let i = distanceLinks.length - 1; i >= 0; i--) {
    const l = distanceLinks[i];
    if (l.spriteA === sprite || l.spriteB === sprite) {
      try { world.destroyJoint(l.joint); } catch {}
      distanceLinks.splice(i, 1);
      removed = true;
    }
  }
  if (removed) updateJointCountUI();
}

function clearAllLinks() {
  if (world.isLocked()) return;
  for (let i = distanceLinks.length - 1; i >= 0; i--) {
    try { world.destroyJoint(distanceLinks[i].joint); } catch {}
  }
  distanceLinks.length = 0;
  connectFirstSprite = null;
  updateConnectHint();
  updateJointCountUI();
}

function rescaleLinksAfterResize() {
  if (distanceLinks.length === 0) return;
  const meter = world.meterSize || 60;
  const maxLen = Math.max(W, H) / meter;
  for (let i = distanceLinks.length - 1; i >= 0; i--) {
    const l = distanceLinks[i];
    if (!l.spriteA || !l.spriteB || l.spriteA.removed || l.spriteB.removed || !l.joint) {
      try { if (l.joint && !world.isLocked()) world.destroyJoint(l.joint); } catch {}
      distanceLinks.splice(i, 1);
      continue;
    }
    const distM = Math.hypot(l.spriteB.x - l.spriteA.x, l.spriteB.y - l.spriteA.y) / meter;
    if (typeof l.joint.setLength === 'function') {
      l.joint.setLength(constrain(distM, 0.25, maxLen));
    }
  }
  updateJointCountUI();
}

function cleanupSpriteRefs(s) {
  if (!s) return;
  if (s === grabbedSprite) releaseGrab(false);
  if (s === selectedSprite) deselectSprite();
  if (s === hoverSprite) hoverSprite = null;
  if (s === connectFirstSprite) {
    connectFirstSprite = null;
    updateConnectHint();
  }
  removeLinksForSprite(s);
}

function drawDistanceLinks() {
  const ctx = drawingContext;
  ctx.save();
  ctx.lineCap = 'round';

  // Pass 1: dark outer casing for all rods
  ctx.strokeStyle = 'rgba(7, 8, 12, 0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < distanceLinks.length; i++) {
    const l = distanceLinks[i];
    if (!l.spriteA || !l.spriteB || l.spriteA.removed || l.spriteB.removed) continue;
    ctx.moveTo(l.spriteA.x, l.spriteA.y);
    ctx.lineTo(l.spriteB.x, l.spriteB.y);
  }
  ctx.stroke();

  // Pass 2: bright inner rod for all links
  ctx.strokeStyle = 'rgba(210, 224, 248, 0.88)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < distanceLinks.length; i++) {
    const l = distanceLinks[i];
    if (!l.spriteA || !l.spriteB || l.spriteA.removed || l.spriteB.removed) continue;
    ctx.moveTo(l.spriteA.x, l.spriteA.y);
    ctx.lineTo(l.spriteB.x, l.spriteB.y);
  }
  ctx.stroke();

  // Pass 3: anchor pin outer rings
  ctx.fillStyle = '#0c101b';
  ctx.beginPath();
  for (let i = 0; i < distanceLinks.length; i++) {
    const l = distanceLinks[i];
    if (!l.spriteA || !l.spriteB || l.spriteA.removed || l.spriteB.removed) continue;
    const ax = l.spriteA.x;
    const ay = l.spriteA.y;
    const bx = l.spriteB.x;
    const by = l.spriteB.y;
    ctx.moveTo(ax + 3.2, ay);
    ctx.arc(ax, ay, 3.2, 0, Math.PI * 2);
    ctx.moveTo(bx + 3.2, by);
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
  }
  ctx.fill();

  // Pass 4: anchor pin inner dots
  ctx.fillStyle = '#69db7c';
  ctx.beginPath();
  for (let i = 0; i < distanceLinks.length; i++) {
    const l = distanceLinks[i];
    if (!l.spriteA || !l.spriteB || l.spriteA.removed || l.spriteB.removed) continue;
    const ax = l.spriteA.x;
    const ay = l.spriteA.y;
    const bx = l.spriteB.x;
    const by = l.spriteB.y;
    ctx.moveTo(ax + 1.8, ay);
    ctx.arc(ax, ay, 1.8, 0, Math.PI * 2);
    ctx.moveTo(bx + 1.8, by);
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.restore();
}

// ── Overlays (hover, selection, force field, connect preview, slingshot) ─
function drawOverlays() {
  if (
    hoverSprite &&
    !hoverSprite.removed &&
    hoverSprite !== selectedSprite &&
    hoverSprite !== grabbedSprite &&
    hoverSprite !== connectFirstSprite &&
    (toolMode === 'grab' || toolMode === 'select' || toolMode === 'erase' || toolMode === 'connect')
  ) {
    let hoverColor = [143, 168, 255, 130];
    if (toolMode === 'erase') hoverColor = [242, 132, 140, 155];
    else if (toolMode === 'connect') hoverColor = [105, 219, 124, 150];
    drawShapeOutline(hoverSprite, 4, 1.5, hoverColor);
  }

  if (connectFirstSprite && !connectFirstSprite.removed && toolMode === 'connect') {
    drawShapeOutline(connectFirstSprite, 5, 2.1, [105, 219, 124, 235]);
    if (fieldState.hasHover) {
      const ctx = drawingContext;
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(105, 219, 124, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(connectFirstSprite.x, connectFirstSprite.y);
      ctx.lineTo(fieldState.hoverX, fieldState.hoverY);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (selectedSprite && !selectedSprite.removed) {
    drawShapeOutline(selectedSprite, 4, 2, [143, 168, 255, 235]);
  }

  // Attract / Repel / Explode radius indicators
  if (toolMode === 'attract' || toolMode === 'repel') {
    const showAt = fieldState.active ? fieldState : (fieldState.hasHover ? { x: fieldState.hoverX, y: fieldState.hoverY } : null);
    if (showAt) {
      const isAttract = toolMode === 'attract';
      const active = fieldState.active;
      const rgb = isAttract ? [143, 168, 255] : [242, 132, 140];
      const ctx = drawingContext;
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${active ? 0.55 : 0.28})`;
      ctx.lineWidth = active ? 1.6 : 1.1;
      ctx.beginPath();
      ctx.arc(showAt.x, showAt.y, forceRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle directional ticks when active (and reduced motion not set)
      if (active && !prefersReducedMotion) {
        const inner = isAttract ? forceRadius * 0.28 : forceRadius * 0.18;
        const outer = isAttract ? forceRadius * 0.56 : forceRadius * 0.46;
        ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.45)`;
        ctx.lineWidth = 1.4;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          ctx.beginPath();
          ctx.moveTo(showAt.x + c * inner, showAt.y + s * inner);
          ctx.lineTo(showAt.x + c * outer, showAt.y + s * outer);
          ctx.stroke();
        }
      }

      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${active ? 0.85 : 0.45})`;
      ctx.beginPath();
      ctx.arc(showAt.x, showAt.y, active ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (toolMode === 'explode' && fieldState.hasHover) {
    const ctx = drawingContext;
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(fieldState.hoverX, fieldState.hoverY, explodeRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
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
    const mat = MATERIALS[activeMaterial] || MATERIALS.wood;
    noFill();
    stroke(mat.fxRgb[0], mat.fxRgb[1], mat.fxRgb[2], 210);
    strokeWeight(1.6);
    circle(launchState.startX, launchState.startY, 16);

    if (dragDist >= LAUNCH_DRAG_THRESHOLD) {
      const rawVx = dx * LAUNCH_SCALE;
      const rawVy = dy * LAUNCH_SCALE;
      const speed = Math.hypot(rawVx, rawVy);
      const clampedRatio = speed > MAX_LAUNCH_SPEED ? MAX_LAUNCH_SPEED / speed : 1;
      const power = Math.min(speed / MAX_LAUNCH_SPEED, 1);

      stroke(236, 239, 247, 90);
      strokeWeight(1.3);
      line(launchState.startX, launchState.startY, launchState.currX, launchState.currY);
      noStroke();
      fill(236, 239, 247, 170);
      circle(launchState.currX, launchState.currY, 7);

      const arrowLen = Math.min(dragDist * clampedRatio, 160);
      const nx = dx / dragDist;
      const ny = dy / dragDist;
      const tipX = launchState.startX + nx * arrowLen;
      const tipY = launchState.startY + ny * arrowLen;

      // Subtle forward velocity cue dots
      noStroke();
      fill(power > 0.8 ? 255 : 143, power > 0.8 ? 209 : 168, power > 0.8 ? 102 : 255, 110);
      for (let t = 0.25; t <= 0.75; t += 0.25) {
        circle(launchState.startX + nx * arrowLen * t, launchState.startY + ny * arrowLen * t, 3.2);
      }

      if (power > 0.8) stroke(255, 209, 102, 230);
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

function drawShapeOutline(s, pad, weight, rgba) {
  push();
  noFill();
  stroke(rgba[0], rgba[1], rgba[2], rgba[3]);
  strokeWeight(weight);

  if (s.shape === 'circle') {
    translate(s.x, s.y);
    circle(0, 0, s.d + pad * 2);
    pop();
    return;
  }

  const fxt = s.body ? s.body.getFixtureList() : null;
  const shape = fxt ? fxt.getShape() : null;
  const verts = shape && shape.m_vertices ? shape.m_vertices : null;
  if (verts && verts.length >= 3) {
    const meter = world.meterSize || 60;
    const xf = s.body.getTransform();
    const cos = xf.q.c;
    const sin = xf.q.s;
    const tx = xf.p.x;
    const ty = xf.p.y;
    beginShape();
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i];
      const px = (cos * v.x - sin * v.y + tx) * meter;
      const py = (sin * v.x + cos * v.y + ty) * meter;
      const ox = px - s.x;
      const oy = py - s.y;
      const len = Math.hypot(ox, oy) || 1;
      vertex(px + (ox / len) * pad, py + (oy / len) * pad);
    }
    endShape(CLOSE);
    pop();
    return;
  }

  translate(s.x, s.y);
  rotate(s.rotation);
  const r = Math.max(s.w, s.h) * 0.62 + pad + 1;
  circle(0, 0, r * 2);
  pop();
}

// ── Responsive resize ────────────────────────────────────────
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

    cancelActiveInteraction();
    hoverSprite = null;
    clearAllTrails();
    clearParticlesAndRings();

    const oldW = W;
    const oldH = H;
    W = newW;
    H = newH;

    const targetDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (pixelDensity() !== targetDpr) pixelDensity(targetDpr);

    // Reposition bodies and rebuild walls/backdrop BEFORE resizeCanvas(),
    // because p5.js triggers a synchronous redraw() inside resizeCanvas().
    repositionBodies(oldW, oldH, W, H);
    rescaleLinksAfterResize();
    rebuildWalls();
    rebuildBackground();
    resizeCanvas(W, H);
    refreshCanvasRect();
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

// ── Unified pointer pipeline (mouse + touch) ─────────────────
function initPointerEvents() {
  const el = cnv.elt;
  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', onPointerUp);
  el.addEventListener('pointercancel', onPointerCancel);
  el.addEventListener('pointerleave', () => {
    hoverSprite = null;
    fieldState.hasHover = false;
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('blur', cancelActiveInteraction);
  window.addEventListener('scroll', invalidateCanvasRect, { passive: true });
  document.addEventListener('visibilitychange', () => {
    invalidateCanvasRect();
    if (document.hidden) cancelActiveInteraction();
  });
}

function refreshCanvasRect() {
  canvasRect = cnv?.elt ? cnv.elt.getBoundingClientRect() : null;
}

function invalidateCanvasRect() {
  canvasRect = null;
}

function getCanvasPoint(e) {
  if (!canvasRect) refreshCanvasRect();
  return {
    x: e.clientX - (canvasRect ? canvasRect.left : 0),
    y: e.clientY - (canvasRect ? canvasRect.top : 0),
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
    hoverSprite = null;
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
    if (hit) {
      const mat = MATERIALS[hit._c20Material] || MATERIALS.wood;
      emitRing(hit.x, hit.y, 10, 32, mat.fxRgb, 0.22);
      deleteSprite(hit);
    }
    return;
  }

  if (toolMode === 'attract' || toolMode === 'repel') {
    activePointerId = e.pointerId;
    safeSetCapture(e.pointerId);
    fieldState.active = true;
    fieldState.mode = toolMode;
    fieldState.x = pt.x;
    fieldState.y = pt.y;
    fieldState.hoverX = pt.x;
    fieldState.hoverY = pt.y;
    fieldState.hasHover = true;
    return;
  }

  if (toolMode === 'explode') {
    triggerExplosion(pt.x, pt.y);
    return;
  }

  if (toolMode === 'connect') {
    const hit = pickDynamicSprite(pt.x, pt.y);
    if (!hit) {
      connectFirstSprite = null;
      updateConnectHint();
      return;
    }
    if (!connectFirstSprite || connectFirstSprite.removed) {
      connectFirstSprite = hit;
      updateConnectHint();
      return;
    }
    if (connectFirstSprite === hit) {
      // Clicking the same body cancels pending selection (no self-connection)
      connectFirstSprite = null;
      updateConnectHint();
      return;
    }
    const created = createDistanceLink(connectFirstSprite, hit);
    if (created) {
      emitRing(hit.x, hit.y, 8, 28, [105, 219, 124], 0.24);
    }
    connectFirstSprite = null;
    updateConnectHint(created ? 'Connected.' : (distanceLinks.length >= MAX_JOINTS ? 'Max connections reached.' : 'Already connected.'));
  }
}

function onPointerMove(e) {
  const pt = getCanvasPoint(e);
  fieldState.hoverX = pt.x;
  fieldState.hoverY = pt.y;
  fieldState.hasHover = pt.x >= 0 && pt.x <= W && pt.y >= 0 && pt.y <= H;

  if (activePointerId === null) {
    if (
      e.pointerType === 'mouse' &&
      (toolMode === 'grab' || toolMode === 'select' || toolMode === 'erase' || toolMode === 'connect')
    ) {
      hoverSprite = pickDynamicSprite(pt.x, pt.y);
    } else if (hoverSprite) {
      hoverSprite = null;
    }
    return;
  }

  if (e.pointerId !== activePointerId) return;

  if (fieldState.active) {
    fieldState.x = constrain(pt.x, 0, W);
    fieldState.y = constrain(pt.y, 0, H);
    return;
  }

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

  if (fieldState.active) {
    fieldState.active = false;
    return;
  }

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
      const spawned = spawnShape(startX, startY, vx, vy, true);
      if (spawned) {
        const mat = MATERIALS[spawned._c20Material] || MATERIALS.wood;
        emitRing(startX, startY, 10, 42, mat.fxRgb, 0.3);
      }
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
  fieldState.active = false;
  hoverSprite = null;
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
  grabJoint.maxForce = Math.min(1200, Math.max(180, sprite.mass * 220));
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
    if (spd > 6) {
      grabbedSprite._launchedUntil = (world.physicsTime || 0) + 0.9;
    }
  }
  grabbedSprite = null;
  document.body.classList.remove('is-dragging');
}

// ── Fixture property helpers (Planck.js direct access) ───────
function clampProp(name, value) {
  const lim = PROP_LIMITS[name];
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.min(lim.max, Math.max(lim.min, n));
}

function getFixtureProps(sprite) {
  const fxt = sprite?.body ? sprite.body.getFixtureList() : null;
  if (!fxt) return { density: 0, friction: 0, restitution: 0 };
  return {
    density: fxt.getDensity(),
    friction: fxt.getFriction(),
    restitution: fxt.getRestitution(),
  };
}

function applyFixtureProperty(sprite, name, rawValue) {
  if (!sprite || sprite.removed || !sprite.body) return null;
  const clamped = clampProp(name, rawValue);
  if (clamped === null) return null;

  for (let fxt = sprite.body.getFixtureList(); fxt; fxt = fxt.getNext()) {
    if (name === 'density') fxt.setDensity(clamped);
    else if (name === 'friction') fxt.setFriction(clamped);
    else if (name === 'restitution') fxt.setRestitution(clamped);
  }

  if (name === 'density') {
    sprite.body.resetMassData();
  }

  const preset = MATERIALS[sprite._c20Material];
  if (preset) {
    const props = getFixtureProps(sprite);
    const modified =
      Math.abs(props.density - preset.density) > PRESET_EPSILON ||
      Math.abs(props.friction - preset.friction) > PRESET_EPSILON ||
      Math.abs(props.restitution - preset.restitution) > PRESET_EPSILON;
    sprite._c20Custom = modified;
  } else {
    sprite._c20Custom = true;
  }

  if (sprite === selectedSprite) {
    syncInspectorMaterialBadge(sprite);
    updateInspectorTelemetry(sprite);
    syncInspectorInputs(sprite, name);
  }

  return clamped;
}

function applyMaterialToSprite(sprite, materialKey) {
  const mat = MATERIALS[materialKey] || MATERIALS.wood;
  sprite._c20Material = materialKey in MATERIALS ? materialKey : 'wood';
  sprite._c20Custom = false;

  sprite.color = mat.color;
  sprite.stroke = mat.stroke;
  sprite.strokeWeight = mat.strokeWeight;

  if (sprite.body) {
    for (let fxt = sprite.body.getFixtureList(); fxt; fxt = fxt.getNext()) {
      fxt.setDensity(mat.density);
      fxt.setFriction(mat.friction);
      fxt.setRestitution(mat.restitution);
    }
    sprite.body.resetMassData();
  }
}

// ── Picking, selection & removal ─────────────────────────────
function pickDynamicSprite(x, y) {
  if (!balls || balls.length === 0) return null;
  const meter = world.meterSize || 60;
  if (!pickVec) pickVec = new planck.Vec2(0, 0);
  pickVec.x = x / meter;
  pickVec.y = y / meter;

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
  syncInspectorMaterialBadge(sprite);
  syncInspectorInputs(sprite);
  updateInspectorTelemetry(sprite);
}

function deselectSprite() {
  selectedSprite = null;
  if (ui.inspector) ui.inspector.hidden = true;
}

function syncInspectorMaterialBadge(sprite) {
  if (!ui.inspectorMaterial) return;
  const preset = MATERIALS[sprite._c20Material];
  if (sprite._c20Custom) {
    ui.inspectorMaterial.textContent = 'Custom';
    ui.inspectorMaterial.classList.add('is-custom');
  } else {
    ui.inspectorMaterial.textContent = preset ? preset.label : 'Custom';
    ui.inspectorMaterial.classList.remove('is-custom');
  }
}

function syncInspectorInputs(sprite, skipProp) {
  const props = getFixtureProps(sprite);
  if (skipProp !== 'density') {
    const val = props.density.toFixed(1);
    if (ui.inputDensity) ui.inputDensity.value = val;
    if (ui.inputDensityNum) ui.inputDensityNum.value = val;
  }
  if (skipProp !== 'friction') {
    const val = props.friction.toFixed(2);
    if (ui.inputFriction) ui.inputFriction.value = val;
    if (ui.inputFrictionNum) ui.inputFrictionNum.value = val;
  }
  if (skipProp !== 'restitution') {
    const val = props.restitution.toFixed(2);
    if (ui.inputRestitution) ui.inputRestitution.value = val;
    if (ui.inputRestitutionNum) ui.inputRestitutionNum.value = val;
  }
}

function updateInspectorTelemetry(sprite) {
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
  cleanupSpriteRefs(sprite);
  sprite._trailCount = 0;
  sprite.remove();
  updateShapeCountUI(true);
}

function formatShapeType(shape) {
  if (shape === 'circle') return 'Circle';
  if (shape === 'box') return 'Box';
  return 'Polygon';
}

// ── Keyboard shortcuts ───────────────────────────────────────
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
  else if (key === '4') chooseShape(4);
  else if (key === '5') chooseShape(5);
  else if (key === 'l' || key === 'L') setToolMode(toolMode === 'launch' ? 'spawn' : 'launch');
  else if (key === 'g' || key === 'G') setToolMode('grab');
  else if (key === 'v' || key === 'V') setToolMode('select');
  else if (key === 'e' || key === 'E') setToolMode('erase');
  else if (key === 'a' || key === 'A') setToolMode('attract');
  else if (key === 'r' || key === 'R') setToolMode('repel');
  else if (key === 'x' || key === 'X') setToolMode('explode');
  else if (key === 'j' || key === 'J') setToolMode('connect');
  else if (key === 's' || key === 'S') toggleScenesPanel();
  else if (key === 'p' || key === 'P') togglePause();
  else if (key === '.' || key === '>') stepOnce();
  else if (key === 'c' || key === 'C') clearShapes();
  else if ((key === 'Delete' || key === 'Backspace' || keyCode === 46 || keyCode === 8) && selectedSprite) {
    if (event) event.preventDefault();
    deleteSprite(selectedSprite);
    return false;
  } else if (key === 'Escape') {
    if (pendingSceneLoad) {
      cancelPendingSceneLoad(true);
      return;
    }
    if (ui.scenesPanel && !ui.scenesPanel.hidden) {
      closeScenesPanel(true);
      return;
    }
    if (ui.settingsPanel && !ui.settingsPanel.hidden) {
      closeSettings(true);
      return;
    }
    cancelActiveInteraction();
    connectFirstSprite = null;
    updateConnectHint();
    deselectSprite();
  }
}

// ── Spawn a physics shape ────────────────────────────────────
function spawnShape(x, y, initVx, initVy, isSlingshot = false) {
  if (balls.length >= MAX_SHAPES) {
    const oldest = balls[0];
    cleanupSpriteRefs(oldest);
    oldest.remove();
  }

  const sizeScale = W < 500 ? 0.85 : 1;

  let s;
  let shapeKey;
  let sizeMeta;
  if (shapeMode === 1) {
    const d = random(26, 52) * sizeScale;
    s = new balls.Sprite(x, y, d);
    shapeKey = 'circle';
    sizeMeta = { d };
  } else if (shapeMode === 2) {
    const sz = random(24, 48) * sizeScale;
    const h = sz * random(0.65, 1.35);
    s = new balls.Sprite(x, y, sz, h);
    s.rotation = random(-20, 20);
    shapeKey = 'box';
    sizeMeta = { w: sz, h };
  } else if (shapeMode === 3) {
    const side = random(30, 52) * sizeScale;
    s = new balls.Sprite(x, y, side, 'triangle');
    s.rotation = random(0, 360);
    shapeKey = 'triangle';
    sizeMeta = { side };
  } else if (shapeMode === 4) {
    const side = random(18, 30) * sizeScale;
    s = new balls.Sprite(x, y, side, 'pentagon');
    s.rotation = random(0, 360);
    shapeKey = 'pentagon';
    sizeMeta = { side };
  } else {
    const side = random(14, 26) * sizeScale;
    s = new balls.Sprite(x, y, side, 'hexagon');
    s.rotation = random(0, 360);
    shapeKey = 'hexagon';
    sizeMeta = { side };
  }

  s._c20Type = SHAPE_NAMES[shapeMode];
  s._c20Shape = shapeKey;
  s._c20Size = sizeMeta;
  s._trailCount = 0;
  s._lastFxTime = -1;
  s._launchedUntil = isSlingshot ? (world.physicsTime || 0) + LAUNCH_TRAIL_DURATION_SEC : 0;

  applyMaterialToSprite(s, activeMaterial);

  s.vel.x = typeof initVx === 'number' ? initVx : random(-2.5, 2.5);
  s.vel.y = typeof initVy === 'number' ? initVy : random(-1.5, 1);

  if (!isSlingshot && effectsEnabled && !isPaused) {
    const mat = MATERIALS[activeMaterial] || MATERIALS.wood;
    emitRing(x, y, 8, 28, mat.fxRgb, 0.24);
  }

  updateShapeCountUI();
  return s;
}

// ── Static boundary walls & ramps ────────────────────────────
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
    wall.friction = 0.45;
    wall.bounciness = 0.2;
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

// ── Tool, material, effects & mode actions ───────────────────
function chooseShape(mode) {
  shapeMode = mode;
  if (toolMode !== 'spawn' && toolMode !== 'launch') {
    setToolMode('spawn');
  } else {
    syncToolButtons();
  }
}

function setActiveMaterial(key) {
  if (!(key in MATERIALS)) return;
  activeMaterial = key;
  if (!ui.materialButtons) return;
  for (const btn of ui.materialButtons) {
    const active = btn.dataset.material === key;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

function setToolMode(mode) {
  if (toolMode !== mode) {
    cancelActiveInteraction();
    if (mode !== 'select') deselectSprite();
    if (mode !== 'connect') connectFirstSprite = null;
    toolMode = mode;
  }

  document.body.classList.remove(
    'mode-spawn', 'mode-launch', 'mode-grab', 'mode-select', 'mode-erase',
    'mode-attract', 'mode-repel', 'mode-explode', 'mode-connect'
  );
  document.body.classList.add(`mode-${toolMode}`);

  syncToolButtons();
  syncToolPanel();
  updateEmptyHint();
}

function syncToolPanel() {
  if (!ui.toolPanel) return;
  const showPanel = toolMode === 'attract' || toolMode === 'repel' || toolMode === 'explode' || toolMode === 'connect';
  ui.toolPanel.hidden = !showPanel;
  if (!showPanel) return;

  const titles = { attract: 'Attract field', repel: 'Repel field', explode: 'Explosion', connect: 'Distance joints' };
  if (ui.toolPanelTitle) ui.toolPanelTitle.textContent = titles[toolMode] || '';
  if (ui.forceControls) ui.forceControls.hidden = !(toolMode === 'attract' || toolMode === 'repel');
  if (ui.explodeControls) ui.explodeControls.hidden = toolMode !== 'explode';
  if (ui.connectControls) ui.connectControls.hidden = toolMode !== 'connect';
  if (ui.jointCountBadge) ui.jointCountBadge.hidden = toolMode !== 'connect';
  if (toolMode === 'connect') {
    updateJointCountUI();
    updateConnectHint();
  }
}

function updateJointCountUI() {
  if (ui.jointCountBadge) {
    ui.jointCountBadge.textContent = `${distanceLinks.length} / ${MAX_JOINTS}`;
  }
}

function updateConnectHint(customMsg) {
  if (!ui.connectHint) return;
  if (customMsg) {
    ui.connectHint.textContent = customMsg;
  } else if (connectFirstSprite && !connectFirstSprite.removed) {
    ui.connectHint.textContent = 'Select a second shape to connect. Esc cancels.';
  } else {
    ui.connectHint.textContent = 'Click two dynamic shapes to connect.';
  }
}

function setForceRadius(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return;
  forceRadius = Math.min(FORCE_RADIUS_MAX, Math.max(FORCE_RADIUS_MIN, n));
  if (ui.inputForceRadius) ui.inputForceRadius.value = String(forceRadius);
  if (ui.forceRadiusValue) ui.forceRadiusValue.textContent = `${forceRadius} px`;
}

function setForceStrength(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return;
  forceStrength = Math.min(FORCE_STRENGTH_MAX, Math.max(FORCE_STRENGTH_MIN, n));
  if (ui.inputForceStrength) ui.inputForceStrength.value = String(forceStrength);
  if (ui.forceStrengthValue) ui.forceStrengthValue.textContent = String(forceStrength);
}

function setExplodeRadius(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return;
  explodeRadius = Math.min(EXPLODE_RADIUS_MAX, Math.max(EXPLODE_RADIUS_MIN, n));
  if (ui.inputExplodeRadius) ui.inputExplodeRadius.value = String(explodeRadius);
  if (ui.explodeRadiusValue) ui.explodeRadiusValue.textContent = `${explodeRadius} px`;
}

function setExplodeStrength(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return;
  explodeStrength = Math.min(EXPLODE_STRENGTH_MAX, Math.max(EXPLODE_STRENGTH_MIN, n));
  if (ui.inputExplodeStrength) ui.inputExplodeStrength.value = String(explodeStrength);
  if (ui.explodeStrengthValue) ui.explodeStrengthValue.textContent = String(explodeStrength);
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

function setEffectsEnabled(enabled) {
  effectsEnabled = Boolean(enabled);
  if (!effectsEnabled) clearParticlesAndRings();
  if (ui.toggleEffects) ui.toggleEffects.checked = effectsEnabled;
  syncQualityButtonsState();
}

function setTrailsEnabled(enabled) {
  trailsEnabled = Boolean(enabled);
  if (!trailsEnabled) clearAllTrails();
  if (ui.toggleTrails) ui.toggleTrails.checked = trailsEnabled;
  syncQualityButtonsState();
}

function setEffectQuality(quality) {
  if (!(quality in EFFECT_QUALITY)) return;
  effectQuality = quality;
  const tier = EFFECT_QUALITY[quality];
  if (balls) {
    for (let i = 0; i < balls.length; i++) {
      if (balls[i]._trailCount > tier.maxTrailLen) {
        balls[i]._trailCount = tier.maxTrailLen;
      }
    }
  }
  if (!tier.rings) {
    for (let i = 0; i < ringPool.length; i++) ringPool[i].active = false;
    activeRings = 0;
  }
  syncQualityButtonsState();
}

function syncQualityButtonsState() {
  const disabled = !effectsEnabled && !trailsEnabled;
  if (!ui.qualityButtons) return;
  for (const btn of ui.qualityButtons) {
    const active = btn.dataset.quality === effectQuality;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.disabled = disabled;
  }
}

function syncReducedMotionBadge() {
  if (ui.reducedMotionBadge) {
    ui.reducedMotionBadge.hidden = !prefersReducedMotion;
  }
}

// ── World & playback actions ─────────────────────────────────
function setGravity(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return;
  gravityY = Math.min(GRAVITY_MAX, Math.max(GRAVITY_MIN, n));
  world.gravity.y = gravityY;

  if (balls) {
    for (let i = 0; i < balls.length; i++) {
      balls[i].sleeping = false;
    }
  }

  if (ui.inputGravity) ui.inputGravity.value = String(gravityY);
  if (ui.gravityValue) ui.gravityValue.textContent = gravityY.toFixed(1);
}

function shakeWorld() {
  const pt = world.physicsTime || 0;
  for (let i = 0; i < balls.length; i++) {
    const s = balls[i];
    s.sleeping = false;
    s.vel.x += random(-12, 12);
    s.vel.y += random(-16, -4);
    if (!isPaused) s._launchedUntil = pt + 0.6;
  }

  if (balls.length > 0 && !isPaused) {
    emitRing(W * 0.5, H * 0.5, 24, Math.min(W, H) * 0.28, [143, 168, 255], 0.34);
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

function stepOnce() {
  if (!isPaused) return;
  if (fieldState.active) {
    applyForceField(fieldState.mode, fieldState.x, fieldState.y);
  }
  const dt = (1 / (world.updateRate || 60)) * simSpeed;
  world.physicsUpdate(dt);
  if (selectedSprite) updateInspectorTelemetry(selectedSprite);
}

function clearShapes() {
  cancelActiveInteraction();
  deselectSprite();
  clearAllLinks();
  clearAllTrails();
  clearParticlesAndRings();
  if (!balls) return;
  for (let i = balls.length - 1; i >= 0; i--) {
    balls[i].remove();
  }
  updateShapeCountUI(true);
}

// ── Cached background gradient & dot grid ────────────────────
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

// ── Floating HTML UI bindings ────────────────────────────────
function bindInspectorProperty(rangeEl, numEl, propName, decimals) {
  if (rangeEl) {
    rangeEl.addEventListener('input', () => {
      if (!selectedSprite) return;
      const applied = applyFixtureProperty(selectedSprite, propName, rangeEl.value);
      if (applied !== null && numEl) numEl.value = applied.toFixed(decimals);
    });
  }
  if (numEl) {
    numEl.addEventListener('change', () => {
      if (!selectedSprite) return;
      const applied = applyFixtureProperty(selectedSprite, propName, numEl.value);
      if (applied !== null) {
        numEl.value = applied.toFixed(decimals);
        if (rangeEl) rangeEl.value = applied.toFixed(decimals);
      } else {
        const current = getFixtureProps(selectedSprite)[propName];
        numEl.value = current.toFixed(decimals);
      }
    });
  }
}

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
  ui.btnScenes = document.getElementById('btn-scenes');
  ui.scenesPanel = document.getElementById('scenes-panel');
  ui.btnSaveJson = document.getElementById('btn-save-json');
  ui.btnLoadJson = document.getElementById('btn-load-json');
  ui.btnQuickSave = document.getElementById('btn-quick-save');
  ui.btnQuickLoad = document.getElementById('btn-quick-load');
  ui.sceneFileInput = document.getElementById('scene-file-input');
  ui.sceneConfirm = document.getElementById('scene-confirm');
  ui.sceneConfirmText = document.getElementById('scene-confirm-text');
  ui.btnConfirmReplace = document.getElementById('btn-confirm-replace');
  ui.btnConfirmCancel = document.getElementById('btn-confirm-cancel');
  ui.sceneStatus = document.getElementById('scene-status');
  ui.presetList = document.getElementById('preset-list');
  ui.statusToast = document.getElementById('status-toast');
  ui.inputGravity = document.getElementById('input-gravity');
  ui.gravityValue = document.getElementById('gravity-value');
  ui.btnResetGravity = document.getElementById('btn-reset-gravity');
  ui.toggleEffects = document.getElementById('toggle-effects');
  ui.toggleTrails = document.getElementById('toggle-trails');
  ui.reducedMotionBadge = document.getElementById('reduced-motion-badge');
  ui.toggleGrid = document.getElementById('toggle-grid');
  ui.toggleHints = document.getElementById('toggle-hints');

  ui.inspector = document.getElementById('object-inspector');
  ui.inspectorSwatch = document.getElementById('inspector-swatch');
  ui.inspectorType = document.getElementById('inspector-type');
  ui.inspectorMaterial = document.getElementById('inspector-material');
  ui.inspectorMass = document.getElementById('inspector-mass');
  ui.inspectorSpeed = document.getElementById('inspector-speed');
  ui.inputDensity = document.getElementById('input-density');
  ui.inputDensityNum = document.getElementById('input-density-num');
  ui.inputFriction = document.getElementById('input-friction');
  ui.inputFrictionNum = document.getElementById('input-friction-num');
  ui.inputRestitution = document.getElementById('input-restitution');
  ui.inputRestitutionNum = document.getElementById('input-restitution-num');
  ui.btnDeselect = document.getElementById('btn-deselect');
  ui.btnDeleteSelected = document.getElementById('btn-delete-selected');

  ui.toolPanel = document.getElementById('tool-panel');
  ui.toolPanelTitle = document.getElementById('tool-panel-title');
  ui.jointCountBadge = document.getElementById('joint-count-badge');
  ui.forceControls = document.getElementById('force-controls');
  ui.explodeControls = document.getElementById('explode-controls');
  ui.connectControls = document.getElementById('connect-controls');
  ui.connectHint = document.getElementById('connect-hint');
  ui.btnClearJoints = document.getElementById('btn-clear-joints');
  ui.inputForceRadius = document.getElementById('input-force-radius');
  ui.forceRadiusValue = document.getElementById('force-radius-value');
  ui.inputForceStrength = document.getElementById('input-force-strength');
  ui.forceStrengthValue = document.getElementById('force-strength-value');
  ui.inputExplodeRadius = document.getElementById('input-explode-radius');
  ui.explodeRadiusValue = document.getElementById('explode-radius-value');
  ui.inputExplodeStrength = document.getElementById('input-explode-strength');
  ui.explodeStrengthValue = document.getElementById('explode-strength-value');

  ui.shapeButtons = Array.from(document.querySelectorAll('.tool-btn[data-shape]'));
  ui.modeButtons = Array.from(document.querySelectorAll('.tool-btn[data-mode]'));
  ui.speedButtons = Array.from(document.querySelectorAll('.speed-btn[data-speed]'));
  ui.materialButtons = Array.from(document.querySelectorAll('.mat-btn[data-material]'));
  ui.qualityButtons = Array.from(document.querySelectorAll('.quality-btn[data-quality]'));

  for (const btn of ui.shapeButtons) {
    btn.addEventListener('click', () => chooseShape(Number(btn.dataset.shape)));
  }

  for (const btn of ui.materialButtons) {
    btn.addEventListener('click', () => setActiveMaterial(btn.dataset.material));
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

  for (const btn of ui.qualityButtons) {
    btn.addEventListener('click', () => setEffectQuality(btn.dataset.quality));
  }

  bindInspectorProperty(ui.inputDensity, ui.inputDensityNum, 'density', 1);
  bindInspectorProperty(ui.inputFriction, ui.inputFrictionNum, 'friction', 2);
  bindInspectorProperty(ui.inputRestitution, ui.inputRestitutionNum, 'restitution', 2);

  ui.inputGravity?.addEventListener('input', (e) => setGravity(e.target.value));
  ui.btnResetGravity?.addEventListener('click', () => setGravity(DEFAULT_GRAVITY));

  ui.toggleEffects?.addEventListener('change', (e) => setEffectsEnabled(e.target.checked));
  ui.toggleTrails?.addEventListener('change', (e) => setTrailsEnabled(e.target.checked));

  ui.inputForceRadius?.addEventListener('input', (e) => setForceRadius(e.target.value));
  ui.inputForceStrength?.addEventListener('input', (e) => setForceStrength(e.target.value));
  ui.inputExplodeRadius?.addEventListener('input', (e) => setExplodeRadius(e.target.value));
  ui.inputExplodeStrength?.addEventListener('input', (e) => setExplodeStrength(e.target.value));
  ui.btnClearJoints?.addEventListener('click', clearAllLinks);

  ui.btnShake?.addEventListener('click', shakeWorld);
  ui.btnPause?.addEventListener('click', togglePause);
  ui.btnStep?.addEventListener('click', stepOnce);
  ui.btnClear?.addEventListener('click', clearShapes);
  ui.btnDeselect?.addEventListener('click', deselectSprite);
  ui.btnDeleteSelected?.addEventListener('click', () => {
    if (selectedSprite) deleteSprite(selectedSprite);
  });

  ui.btnSettings?.addEventListener('click', toggleSettings);

  ui.btnScenes?.addEventListener('click', toggleScenesPanel);
  ui.btnSaveJson?.addEventListener('click', exportSceneToFile);
  ui.btnLoadJson?.addEventListener('click', () => ui.sceneFileInput?.click());
  ui.sceneFileInput?.addEventListener('change', onSceneFileSelected);
  ui.btnQuickSave?.addEventListener('click', quickSaveScene);
  ui.btnQuickLoad?.addEventListener('click', quickLoadScene);
  ui.btnConfirmReplace?.addEventListener('click', confirmPendingSceneLoad);
  ui.btnConfirmCancel?.addEventListener('click', cancelPendingSceneLoad);

  ui.toggleGrid?.addEventListener('change', (e) => {
    showGrid = e.target.checked;
    rebuildBackground();
  });

  ui.toggleHints?.addEventListener('change', (e) => {
    document.body.classList.toggle('hide-hints', !e.target.checked);
  });

  document.addEventListener('pointerdown', (e) => {
    if (ui.settingsPanel && !ui.settingsPanel.hidden) {
      if (!ui.settingsPanel.contains(e.target) && !ui.btnSettings.contains(e.target)) {
        closeSettings();
      }
    }
    if (ui.scenesPanel && !ui.scenesPanel.hidden) {
      if (!ui.scenesPanel.contains(e.target) && !ui.btnScenes.contains(e.target)) {
        closeScenesPanel();
      }
    }
  });

  renderPresetList();
  refreshQuickLoadState();
  setActiveMaterial(activeMaterial);
  setGravity(DEFAULT_GRAVITY);
  setForceRadius(forceRadius);
  setForceStrength(forceStrength);
  setExplodeRadius(explodeRadius);
  setExplodeStrength(explodeStrength);
  setEffectsEnabled(effectsEnabled);
  setTrailsEnabled(trailsEnabled);
  setEffectQuality(effectQuality);
  syncReducedMotionBadge();
  setToolMode('spawn');
  setSimSpeed(1);
}

function toggleSettings() {
  if (!ui.settingsPanel) return;
  const opening = ui.settingsPanel.hidden;
  if (opening) {
    closeScenesPanel(false);
    lastFocusedBeforeSettings = document.activeElement instanceof HTMLElement ? document.activeElement : ui.btnSettings;
    ui.settingsPanel.hidden = false;
    ui.btnSettings?.setAttribute('aria-expanded', 'true');
    focusFirstInPanel(ui.settingsPanel);
  } else {
    closeSettings(true);
  }
}

function closeSettings(restoreFocus = false) {
  if (!ui.settingsPanel || ui.settingsPanel.hidden) return;
  ui.settingsPanel.hidden = true;
  ui.btnSettings?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) restoreFocusTarget(lastFocusedBeforeSettings, ui.btnSettings);
  lastFocusedBeforeSettings = null;
}

function toggleScenesPanel() {
  if (!ui.scenesPanel) return;
  const opening = ui.scenesPanel.hidden;
  if (opening) {
    closeSettings(false);
    refreshQuickLoadState();
    lastFocusedBeforeScenes = document.activeElement instanceof HTMLElement ? document.activeElement : ui.btnScenes;
    ui.scenesPanel.hidden = false;
    ui.btnScenes?.setAttribute('aria-expanded', 'true');
    focusFirstInPanel(ui.scenesPanel);
  } else {
    closeScenesPanel(true);
  }
}

function closeScenesPanel(restoreFocus = false) {
  if (!ui.scenesPanel || ui.scenesPanel.hidden) return;
  cancelPendingSceneLoad(false);
  ui.scenesPanel.hidden = true;
  ui.btnScenes?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) restoreFocusTarget(lastFocusedBeforeScenes, ui.btnScenes);
  lastFocusedBeforeScenes = null;
}

function focusFirstInPanel(panel) {
  if (!panel) return;
  const target = panel.querySelector('button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])');
  if (target && typeof target.focus === 'function') target.focus();
}

function restoreFocusTarget(preferred, fallback) {
  const target = preferred && preferred.isConnected && !preferred.hidden ? preferred : fallback;
  if (target && typeof target.focus === 'function') target.focus();
}

// ── Scene serialization, validation & restoration ────────────
function roundVal(n, places = 3) {
  const f = Math.pow(10, places);
  return Math.round(n * f) / f;
}

function serializeCurrentScene(name = 'C20 Scene') {
  const idBySprite = new Map();
  const bodies = [];
  const meter = world.meterSize || 60;

  for (let i = 0; i < balls.length; i++) {
    const s = balls[i];
    if (!s || s.removed || !s.body) continue;

    const id = `b${i + 1}`;
    idBySprite.set(s, id);

    const shapeKey = s._c20Shape || (s.shape === 'circle' ? 'circle' : s.shape === 'box' ? 'box' : 'triangle');
    let size;
    if (s._c20Size) {
      size = { ...s._c20Size };
    } else if (shapeKey === 'circle') {
      size = { d: roundVal(s.d, 2) };
    } else if (shapeKey === 'box') {
      size = { w: roundVal(s.w, 2), h: roundVal(s.h, 2) };
    } else {
      size = { side: roundVal(s.w, 2) };
    }

    // Round serialized numbers cleanly so output is deterministic and readable
    for (const k of Object.keys(size)) size[k] = roundVal(size[k], 2);

    const props = getFixtureProps(s);
    const matKey = s._c20Material in MATERIALS ? s._c20Material : 'wood';

    bodies.push({
      id,
      shape: shapeKey,
      x: roundVal(s.x, 2),
      y: roundVal(s.y, 2),
      rotation: roundVal(s.rotation, 2),
      vx: roundVal(s.vel?.x ?? 0, 3),
      vy: roundVal(s.vel?.y ?? 0, 3),
      angularVelocity: roundVal(s.body.getAngularVelocity?.() ?? 0, 3),
      size,
      material: matKey,
      custom: Boolean(s._c20Custom),
      props: {
        density: roundVal(props.density, 3),
        friction: roundVal(props.friction, 3),
        restitution: roundVal(props.restitution, 3),
      },
    });
  }

  const joints = [];
  for (let i = 0; i < distanceLinks.length; i++) {
    const l = distanceLinks[i];
    const idA = idBySprite.get(l.spriteA);
    const idB = idBySprite.get(l.spriteB);
    if (!idA || !idB || !l.joint) continue;

    const lenPx = (l.joint.getLength ? l.joint.getLength() : 0) * meter;
    const freq = l.joint.getFrequency ? l.joint.getFrequency() : JOINT_FREQUENCY_HZ;
    const damp = l.joint.getDampingRatio ? l.joint.getDampingRatio() : JOINT_DAMPING_RATIO;
    const collide = typeof l.joint.getCollideConnected === 'function'
      ? Boolean(l.joint.getCollideConnected())
      : true;

    joints.push({
      a: idA,
      b: idB,
      length: roundVal(Math.max(1, lenPx), 2),
      frequencyHz: roundVal(freq, 2),
      dampingRatio: roundVal(damp, 2),
      collideConnected: collide,
    });
  }

  return {
    schemaVersion: SCENE_SCHEMA_VERSION,
    name,
    ref: { width: W, height: H },
    gravity: roundVal(gravityY, 2),
    bodies,
    joints,
  };
}

function createSpriteFromSceneBody(b, scaleX, scaleY, sizeScale) {
  const x = b.x * scaleX;
  const y = b.y * scaleY;
  let s;
  let shapeName;
  let savedSize;

  if (b.shape === 'circle') {
    const d = constrain(b.size.d * sizeScale, SCENE_BOUNDS.circleMin, SCENE_BOUNDS.circleMax);
    s = new balls.Sprite(x, y, d);
    shapeName = 'Circle';
    savedSize = { d };
  } else if (b.shape === 'box') {
    const w = constrain(b.size.w * sizeScale, SCENE_BOUNDS.boxMin, SCENE_BOUNDS.boxMax);
    const h = constrain(b.size.h * sizeScale, SCENE_BOUNDS.boxMin, SCENE_BOUNDS.boxMax);
    s = new balls.Sprite(x, y, w, h);
    shapeName = 'Box';
    savedSize = { w, h };
  } else if (b.shape === 'triangle') {
    const side = constrain(b.size.side * sizeScale, SCENE_BOUNDS.triSideMin, SCENE_BOUNDS.triSideMax);
    s = new balls.Sprite(x, y, side, 'triangle');
    shapeName = 'Triangle';
    savedSize = { side };
  } else if (b.shape === 'pentagon') {
    const side = constrain(b.size.side * sizeScale, SCENE_BOUNDS.polySideMin, SCENE_BOUNDS.polySideMax);
    s = new balls.Sprite(x, y, side, 'pentagon');
    shapeName = 'Pentagon';
    savedSize = { side };
  } else {
    const side = constrain(b.size.side * sizeScale, SCENE_BOUNDS.polySideMin, SCENE_BOUNDS.polySideMax);
    s = new balls.Sprite(x, y, side, 'hexagon');
    shapeName = 'Hexagon';
    savedSize = { side };
  }

  s._c20Type = shapeName;
  s._c20Shape = b.shape;
  s._c20Size = savedSize;
  s._trailCount = 0;
  s._lastFxTime = -1;
  s._launchedUntil = 0;

  // Apply base material styling and custom/preset fixture properties
  applyMaterialToSprite(s, b.material);
  if (b.custom) {
    applyFixtureProperty(s, 'density', b.props.density);
    applyFixtureProperty(s, 'friction', b.props.friction);
    applyFixtureProperty(s, 'restitution', b.props.restitution);
  } else {
    // Still honor exact serialized props if within valid range
    for (let fxt = s.body.getFixtureList(); fxt; fxt = fxt.getNext()) {
      fxt.setDensity(b.props.density);
      fxt.setFriction(b.props.friction);
      fxt.setRestitution(b.props.restitution);
    }
    s.body.resetMassData();
  }

  s.rotation = b.rotation;
  s.vel.x = b.vx;
  s.vel.y = b.vy;
  if (s.body && typeof s.body.setAngularVelocity === 'function') {
    s.body.setAngularVelocity(b.angularVelocity);
  }
  s.sleeping = false;
  return s;
}

function applyValidatedScene(scene, displayLabel) {
  if (world.isLocked()) {
    setSceneStatus('Physics step in progress. Try loading again.', true);
    return { ok: false, error: 'World is locked.' };
  }

  const label = displayLabel || scene.name || 'Scene';
  const scaleX = W / scene.ref.width;
  const scaleY = H / scene.ref.height;
  // Preserve aspect on exact/similar viewports; gently adapt sizes across mobile/desktop
  const sizeScale = Math.min(scaleX, scaleY);
  const meter = world.meterSize || 60;

  // Clear current scene only after full validation has already succeeded
  clearShapes();
  setGravity(scene.gravity);

  const idToSprite = new Map();
  for (let i = 0; i < scene.bodies.length; i++) {
    const b = scene.bodies[i];
    const s = createSpriteFromSceneBody(b, scaleX, scaleY, sizeScale);
    idToSprite.set(b.id, s);
  }

  for (let i = 0; i < scene.joints.length; i++) {
    const j = scene.joints[i];
    const sprA = idToSprite.get(j.a);
    const sprB = idToSprite.get(j.b);
    if (!sprA || !sprB) continue;
    const scaledLenM = Math.max(0.1, (j.length * sizeScale) / meter);
    createDistanceLink(sprA, sprB, {
      length: scaledLenM,
      frequencyHz: j.frequencyHz,
      dampingRatio: j.dampingRatio,
      collideConnected: j.collideConnected,
    });
  }

  updateShapeCountUI(true);
  updateJointCountUI();
  const msg = `Loaded "${label}" (${scene.bodies.length} shapes${scene.joints.length ? `, ${scene.joints.length} joints` : ''}).`;
  setSceneStatus(msg, false);
  showToast(msg, false);
  return { ok: true };
}

function requestLoadScene(raw, label, opts = {}) {
  const result = validateScene(raw);
  if (!result.ok) {
    setSceneStatus(result.error, true);
    showToast(result.error, true);
    return result;
  }

  if (!opts.skipConfirm && balls && balls.length > 0) {
    pendingSceneLoad = { scene: result.scene, label: label || result.scene.name };
    lastFocusedBeforeConfirm = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (ui.sceneConfirmText) {
      ui.sceneConfirmText.textContent = `Replace current scene (${balls.length} shapes) with "${pendingSceneLoad.label}"?`;
    }
    if (ui.sceneConfirm) ui.sceneConfirm.hidden = false;
    ui.btnConfirmReplace?.focus();
    return { ok: true, pending: true };
  }

  return applyValidatedScene(result.scene, label);
}

function confirmPendingSceneLoad() {
  if (!pendingSceneLoad) return;
  const { scene, label } = pendingSceneLoad;
  cancelPendingSceneLoad(false);
  applyValidatedScene(scene, label);
  restoreFocusTarget(lastFocusedBeforeConfirm, ui.btnSaveJson);
  lastFocusedBeforeConfirm = null;
}

function cancelPendingSceneLoad(restoreFocus = true) {
  pendingSceneLoad = null;
  if (ui.sceneConfirm) ui.sceneConfirm.hidden = true;
  if (restoreFocus && lastFocusedBeforeConfirm) {
    restoreFocusTarget(lastFocusedBeforeConfirm, ui.btnScenes);
    lastFocusedBeforeConfirm = null;
  }
}

function exportSceneToFile() {
  try {
    const data = serializeCurrentScene('C20 Scene');
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'c20-scene.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const msg = `Exported c20-scene.json (${data.bodies.length} shapes).`;
    setSceneStatus(msg, false);
    showToast(msg, false);
  } catch (err) {
    const msg = 'Failed to export scene JSON.';
    setSceneStatus(msg, true);
    showToast(msg, true);
  }
}

function onSceneFileSelected(e) {
  const input = e.target;
  const file = input?.files?.[0];
  if (!file) return;

  const isJsonName = file.name.toLowerCase().endsWith('.json');
  const isJsonMime = !file.type || file.type === 'application/json' || file.type === 'text/json';
  if (!isJsonName && !isJsonMime) {
    input.value = '';
    setSceneStatus('Please select a .json scene file.', true);
    showToast('Please select a .json scene file.', true);
    return;
  }

  if (file.size > MAX_SCENE_FILE_BYTES) {
    input.value = '';
    setSceneStatus(`Scene file exceeds ${Math.round(MAX_SCENE_FILE_BYTES / 1024)} KB limit.`, true);
    showToast('Scene file is too large.', true);
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    input.value = '';
    let parsed;
    try {
      parsed = JSON.parse(String(reader.result));
    } catch {
      setSceneStatus('Invalid JSON syntax. Current scene kept.', true);
      showToast('Invalid JSON file.', true);
      return;
    }
    requestLoadScene(parsed, file.name.replace(/\.json$/i, ''));
  };
  reader.onerror = () => {
    input.value = '';
    setSceneStatus('Could not read the selected file.', true);
    showToast('Could not read file.', true);
  };
  reader.readAsText(file);
}

function quickSaveScene() {
  try {
    const data = serializeCurrentScene('Quick Save');
    const json = JSON.stringify(data);
    if (json.length > MAX_SCENE_FILE_BYTES) {
      setSceneStatus('Scene exceeds local storage size limit.', true);
      return;
    }
    localStorage.setItem(QUICK_SAVE_KEY, json);
    refreshQuickLoadState();
    setSceneStatus(`Saved locally (${data.bodies.length} shapes).`, false);
    showToast('Quick-saved to browser storage.', false);
  } catch {
    setSceneStatus('Local storage is unavailable or full.', true);
    showToast('Quick Save unavailable.', true);
  }
}

function quickLoadScene() {
  try {
    const rawText = localStorage.getItem(QUICK_SAVE_KEY);
    if (!rawText) {
      setSceneStatus('No local Quick Save found.', true);
      return;
    }
    if (rawText.length > MAX_SCENE_FILE_BYTES) {
      setSceneStatus('Saved scene exceeds size limit.', true);
      return;
    }
    const parsed = JSON.parse(rawText);
    requestLoadScene(parsed, 'Quick Save');
  } catch {
    setSceneStatus('Could not load local Quick Save.', true);
    showToast('Quick Load failed.', true);
  }
}

function refreshQuickLoadState() {
  if (!ui.btnQuickLoad) return;
  let exists = false;
  try {
    exists = Boolean(localStorage.getItem(QUICK_SAVE_KEY));
  } catch {
    exists = false;
  }
  ui.btnQuickLoad.disabled = !exists;
}

function renderPresetList() {
  if (!ui.presetList || typeof EXPERIMENT_PRESETS === 'undefined') return;
  ui.presetList.textContent = '';

  for (const preset of EXPERIMENT_PRESETS) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-item';
    btn.dataset.preset = preset.id;

    const title = document.createElement('span');
    title.className = 'preset-title';
    title.textContent = preset.title;

    const desc = document.createElement('span');
    desc.className = 'preset-desc';
    desc.textContent = preset.description;

    btn.appendChild(title);
    btn.appendChild(desc);
    btn.addEventListener('click', () => requestLoadScene(preset.scene, preset.title));
    li.appendChild(btn);
    ui.presetList.appendChild(li);
  }
}

function setSceneStatus(msg, isError) {
  if (!ui.sceneStatus) return;
  ui.sceneStatus.textContent = msg;
  ui.sceneStatus.classList.toggle('is-error', Boolean(isError));
  ui.sceneStatus.hidden = !msg;
}

function showToast(msg, isError) {
  if (!ui.statusToast) return;
  ui.statusToast.textContent = msg;
  ui.statusToast.classList.toggle('is-error', Boolean(isError));
  ui.statusToast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    ui.statusToast.hidden = true;
    toastTimer = 0;
  }, 2800);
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
  if (toolMode === 'launch') ui.emptyHint.textContent = 'Press and pull back to aim and launch';
  else if (toolMode === 'attract') ui.emptyHint.textContent = 'Hold to attract nearby shapes';
  else if (toolMode === 'repel') ui.emptyHint.textContent = 'Hold to repel nearby shapes';
  else if (toolMode === 'explode') ui.emptyHint.textContent = 'Click or tap to trigger an explosion';
  else if (toolMode === 'connect') ui.emptyHint.textContent = 'Click two shapes to connect them';
  else ui.emptyHint.textContent = 'Click or tap anywhere to drop a shape';
}
