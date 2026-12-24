// ─────────────────────────────────────────────
//  p5.play v3 + Planck.js  –  Physics Playground
//  Click to drop shapes, Space to shake world
// ─────────────────────────────────────────────

// ── Config ──────────────────────────────────
const W = 640, H = 480;

// Shape mode: 1=circle, 2=box, 3=triangle
let shapeMode = 1;

// Sprite groups
let balls;       // falling physics objects
let walls;       // static boundary walls

// Colour palette
const PALETTE = [
  '#ff6b6b', '#ffa94d', '#ffe066',
  '#69db7c', '#4dabf7', '#cc5de8', '#f06595'
];

let cnv;         // p5 canvas reference
let bgGfx;       // off-screen background gradient + static grid

// ── p5 setup ────────────────────────────────
function setup() {
  cnv = createCanvas(W, H);
  cnv.parent('canvas-container');

  // p5.play v3 uses Planck.js (Box2D) under the hood; world gravity
  world.gravity.y = 10;

  // Draw sprites manually inside draw() so the HUD renders above them
  allSprites.autoDraw = false;

  buildWalls();
  balls = new Group();

  // Pre-render background gradient and static dot grid once
  bgGfx = createGraphics(W, H);
  drawBackground(bgGfx);
  drawGrid(bgGfx);
}

// ── p5 draw loop ─────────────────────────────
function draw() {
  // Static background + baked dot grid
  image(bgGfx, 0, 0);

  // Draw all sprites explicitly before the HUD (p5.play v3 replaced drawSprites())
  allSprites.draw();

  // HUD: shape selector
  drawHUD();

  // Remove sprites that fell off the bottom (no per-frame array clone)
  for (let i = balls.length - 1; i >= 0; i--) {
    if (balls[i].y > H + 60) balls[i].remove();
  }
}

// ── Input ────────────────────────────────────
function mousePressed(event) {
  if (event && event.button !== 0) return;
  if (cnv && event && event.target !== cnv.elt) return;
  if (mouseX < 0 || mouseX > W || mouseY < 0 || mouseY > H) return;
  spawnShape(mouseX, mouseY);
}

function keyPressed(event) {
  if (key === ' ' || keyCode === 32) {
    if (event) event.preventDefault();
    shakeWorld();
    return false;
  }
  if (key === '1') shapeMode = 1;
  if (key === '2') shapeMode = 2;
  if (key === '3') shapeMode = 3;
}

// ── Spawn a physics shape ────────────────────
function spawnShape(x, y) {
  // Cap total on-screen shapes to keep perf smooth
  if (balls.length >= 80) balls[0].remove();

  let s;
  if (shapeMode === 1) {
    // Circle
    s = new balls.Sprite(x, y, random(24, 56));
  } else if (shapeMode === 2) {
    // Box
    let sz = random(20, 50);
    s = new balls.Sprite(x, y, sz, sz * random(0.6, 1.4));
    s.rotation = random(-20, 20);
  } else {
    // Triangle (p5.play v3 regular polygon constructor)
    s = new balls.Sprite(x, y, random(28, 54), 'triangle');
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
}

// ── Build static boundary walls ─────────────
function buildWalls() {
  walls = new Group();

  const defs = [
    // [x,      y,         w,    h,   label]
    [W / 2,   H + 15,    W,    30,  'floor'],
    [-15,     H / 2,     30,   H,   'left'],
    [W + 15,  H / 2,     30,   H,   'right'],
    // Two angled ramps in the middle
    [W * 0.27, H * 0.55, 180,  14,  'ramp1'],
    [W * 0.73, H * 0.72, 180,  14,  'ramp2'],
    // Shelf
    [W * 0.5,  H * 0.35, 120,  12,  'shelf'],
  ];

  const angles = { ramp1: -22, ramp2: 22, shelf: 0 };

  for (let [x, y, w, h, lbl] of defs) {
    let wall = new walls.Sprite(x, y, w, h, 'static');
    wall.color   = '#1e1e3a';
    wall.stroke  = '#3a3a6a';
    wall.strokeWeight = 2;
    if (angles[lbl]) wall.rotation = angles[lbl];
  }
}

// ── Shake all dynamic sprites ────────────────
function shakeWorld() {
  for (let s of balls) {
    s.vel.x += random(-12, 12);
    s.vel.y += random(-16, -4);
  }
}

// ── Background gradient (off-screen) ─────────
function drawBackground(g) {
  const ctx = g.drawingContext;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgb(18, 14, 42)');
  grad.addColorStop(1, 'rgb(10, 8, 24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

// ── Subtle dot-grid (baked into off-screen bg) ─
function drawGrid(g) {
  g.stroke(255, 255, 255, 8);
  g.strokeWeight(1);
  let step = 32;
  for (let x = step; x < W; x += step)
    for (let y = step; y < H; y += step)
      g.point(x, y);
}

// ── On-canvas HUD ────────────────────────────
function drawHUD() {
  noStroke();
  textSize(12);
  textAlign(LEFT, TOP);

  const labels = ['● Circle', '■ Box', '▲ Triangle'];
  for (let i = 0; i < 3; i++) {
    let active = (shapeMode === i + 1);
    fill(active ? '#cc99ff' : 'rgba(180,170,220,0.4)');
    rect(10, 10 + i * 26, 88, 22, 5);
    fill(active ? '#1a0033' : 'rgba(200,190,255,0.7)');
    text(`[${i + 1}] ${labels[i]}`, 16, 14 + i * 26);
  }

  // Count
  fill('rgba(200,190,255,0.5)');
  textAlign(RIGHT, TOP);
  text(`Shapes: ${balls.length}`, W - 10, 10);
}
