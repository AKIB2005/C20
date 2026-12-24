// ─────────────────────────────────────────────────────────────
//  C20  –  Scene Schema, Validation & Built-in Presets (v1)
//  Pure data + strict validation (zero DOM or engine globals).
// ─────────────────────────────────────────────────────────────

const SCENE_SCHEMA_VERSION = 1;
const MAX_SCENE_FILE_BYTES = 128 * 1024;
const QUICK_SAVE_KEY = 'c20.quicksave.v1';

const VALID_SHAPES = new Set(['circle', 'box', 'triangle', 'pentagon', 'hexagon']);
const VALID_MATERIALS = new Set(['wood', 'rubber', 'metal', 'ice']);

const SCENE_BOUNDS = {
  refMin: 100,
  refMax: 8000,
  maxShapes: 80,
  maxJoints: 40,
  maxIdLen: 64,
  maxNameLen: 80,
  circleMin: 10,
  circleMax: 200,
  boxMin: 10,
  boxMax: 200,
  triSideMin: 10,
  triSideMax: 200,
  polySideMin: 8,
  polySideMax: 120,
  maxSpeed: 50,
  maxAngVel: 40,
  gravityMin: 0,
  gravityMax: 25,
  densityMin: 0.1,
  densityMax: 10,
  frictionMin: 0,
  frictionMax: 1,
  restitutionMin: 0,
  restitutionMax: 1,
  freqMin: 0,
  freqMax: 30,
  dampMin: 0,
  dampMax: 2,
  jointLenMin: 1,
  jointLenMax: 8000,
};

function isPlainObject(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function isFiniteInRange(v, min, max) {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

function validateScene(raw) {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Scene must be a JSON object.' };
  }

  if (raw.schemaVersion !== SCENE_SCHEMA_VERSION) {
    return { ok: false, error: `Unsupported schema version (expected ${SCENE_SCHEMA_VERSION}).` };
  }

  const name = hasOwn(raw, 'name') && typeof raw.name === 'string'
    ? raw.name.trim().slice(0, SCENE_BOUNDS.maxNameLen) || 'Untitled Scene'
    : 'Untitled Scene';

  if (!isPlainObject(raw.ref) || !hasOwn(raw.ref, 'width') || !hasOwn(raw.ref, 'height')) {
    return { ok: false, error: 'Missing logical reference dimensions (ref.width, ref.height).' };
  }
  if (
    !isFiniteInRange(raw.ref.width, SCENE_BOUNDS.refMin, SCENE_BOUNDS.refMax) ||
    !isFiniteInRange(raw.ref.height, SCENE_BOUNDS.refMin, SCENE_BOUNDS.refMax)
  ) {
    return { ok: false, error: 'Reference canvas dimensions are out of range.' };
  }
  const ref = { width: raw.ref.width, height: raw.ref.height };

  if (!hasOwn(raw, 'gravity') || !isFiniteInRange(raw.gravity, SCENE_BOUNDS.gravityMin, SCENE_BOUNDS.gravityMax)) {
    return { ok: false, error: `Gravity must be a number between ${SCENE_BOUNDS.gravityMin} and ${SCENE_BOUNDS.gravityMax}.` };
  }

  if (!Array.isArray(raw.bodies)) {
    return { ok: false, error: 'Scene bodies must be an array.' };
  }
  if (raw.bodies.length > SCENE_BOUNDS.maxShapes) {
    return { ok: false, error: `Too many bodies (${raw.bodies.length}). Maximum is ${SCENE_BOUNDS.maxShapes}.` };
  }

  if (!Array.isArray(raw.joints)) {
    return { ok: false, error: 'Scene joints must be an array.' };
  }
  if (raw.joints.length > SCENE_BOUNDS.maxJoints) {
    return { ok: false, error: `Too many joints (${raw.joints.length}). Maximum is ${SCENE_BOUNDS.maxJoints}.` };
  }

  const seenIds = new Set();
  const bodies = [];

  for (let i = 0; i < raw.bodies.length; i++) {
    const b = raw.bodies[i];
    if (!isPlainObject(b)) {
      return { ok: false, error: `Body #${i + 1} must be an object.` };
    }
    if (!hasOwn(b, 'id') || typeof b.id !== 'string' || b.id.length === 0 || b.id.length > SCENE_BOUNDS.maxIdLen) {
      return { ok: false, error: `Body #${i + 1} has an invalid ID.` };
    }
    if (seenIds.has(b.id)) {
      return { ok: false, error: `Duplicate body ID "${b.id}".` };
    }
    seenIds.add(b.id);

    if (!hasOwn(b, 'shape') || typeof b.shape !== 'string' || !VALID_SHAPES.has(b.shape)) {
      return { ok: false, error: `Body "${b.id}" has an unsupported shape type.` };
    }

    if (
      !hasOwn(b, 'x') || !hasOwn(b, 'y') ||
      !isFiniteInRange(b.x, -ref.width, ref.width * 2) ||
      !isFiniteInRange(b.y, -ref.height, ref.height * 2)
    ) {
      return { ok: false, error: `Body "${b.id}" has invalid position coordinates.` };
    }

    if (!hasOwn(b, 'rotation') || !isFiniteInRange(b.rotation, -36000, 36000)) {
      return { ok: false, error: `Body "${b.id}" has an invalid rotation.` };
    }

    if (
      !hasOwn(b, 'vx') || !hasOwn(b, 'vy') ||
      !isFiniteInRange(b.vx, -SCENE_BOUNDS.maxSpeed, SCENE_BOUNDS.maxSpeed) ||
      !isFiniteInRange(b.vy, -SCENE_BOUNDS.maxSpeed, SCENE_BOUNDS.maxSpeed)
    ) {
      return { ok: false, error: `Body "${b.id}" has invalid linear velocity.` };
    }

    const angVel = hasOwn(b, 'angularVelocity') ? b.angularVelocity : 0;
    if (!isFiniteInRange(angVel, -SCENE_BOUNDS.maxAngVel, SCENE_BOUNDS.maxAngVel)) {
      return { ok: false, error: `Body "${b.id}" has invalid angular velocity.` };
    }

    if (!isPlainObject(b.size)) {
      return { ok: false, error: `Body "${b.id}" is missing size metadata.` };
    }
    let size;
    if (b.shape === 'circle') {
      if (!hasOwn(b.size, 'd') || !isFiniteInRange(b.size.d, SCENE_BOUNDS.circleMin, SCENE_BOUNDS.circleMax)) {
        return { ok: false, error: `Body "${b.id}" has an invalid circle diameter.` };
      }
      size = { d: b.size.d };
    } else if (b.shape === 'box') {
      if (
        !hasOwn(b.size, 'w') || !hasOwn(b.size, 'h') ||
        !isFiniteInRange(b.size.w, SCENE_BOUNDS.boxMin, SCENE_BOUNDS.boxMax) ||
        !isFiniteInRange(b.size.h, SCENE_BOUNDS.boxMin, SCENE_BOUNDS.boxMax)
      ) {
        return { ok: false, error: `Body "${b.id}" has invalid box dimensions.` };
      }
      size = { w: b.size.w, h: b.size.h };
    } else if (b.shape === 'triangle') {
      if (!hasOwn(b.size, 'side') || !isFiniteInRange(b.size.side, SCENE_BOUNDS.triSideMin, SCENE_BOUNDS.triSideMax)) {
        return { ok: false, error: `Body "${b.id}" has an invalid triangle side length.` };
      }
      size = { side: b.size.side };
    } else {
      if (!hasOwn(b.size, 'side') || !isFiniteInRange(b.size.side, SCENE_BOUNDS.polySideMin, SCENE_BOUNDS.polySideMax)) {
        return { ok: false, error: `Body "${b.id}" has an invalid polygon side length.` };
      }
      size = { side: b.size.side };
    }

    if (!hasOwn(b, 'material') || typeof b.material !== 'string' || !VALID_MATERIALS.has(b.material)) {
      return { ok: false, error: `Body "${b.id}" has an invalid material preset.` };
    }

    const custom = hasOwn(b, 'custom') ? b.custom : false;
    if (typeof custom !== 'boolean') {
      return { ok: false, error: `Body "${b.id}" has an invalid custom flag.` };
    }

    if (!isPlainObject(b.props)) {
      return { ok: false, error: `Body "${b.id}" is missing physics properties.` };
    }
    if (
      !hasOwn(b.props, 'density') || !isFiniteInRange(b.props.density, SCENE_BOUNDS.densityMin, SCENE_BOUNDS.densityMax) ||
      !hasOwn(b.props, 'friction') || !isFiniteInRange(b.props.friction, SCENE_BOUNDS.frictionMin, SCENE_BOUNDS.frictionMax) ||
      !hasOwn(b.props, 'restitution') || !isFiniteInRange(b.props.restitution, SCENE_BOUNDS.restitutionMin, SCENE_BOUNDS.restitutionMax)
    ) {
      return { ok: false, error: `Body "${b.id}" has out-of-range physics properties.` };
    }

    bodies.push({
      id: b.id,
      shape: b.shape,
      x: b.x,
      y: b.y,
      rotation: b.rotation,
      vx: b.vx,
      vy: b.vy,
      angularVelocity: angVel,
      size,
      material: b.material,
      custom,
      props: {
        density: b.props.density,
        friction: b.props.friction,
        restitution: b.props.restitution,
      },
    });
  }

  const seenPairs = new Set();
  const joints = [];

  for (let i = 0; i < raw.joints.length; i++) {
    const j = raw.joints[i];
    if (!isPlainObject(j)) {
      return { ok: false, error: `Joint #${i + 1} must be an object.` };
    }
    if (!hasOwn(j, 'a') || typeof j.a !== 'string' || !hasOwn(j, 'b') || typeof j.b !== 'string') {
      return { ok: false, error: `Joint #${i + 1} is missing valid endpoint IDs.` };
    }
    if (j.a === j.b) {
      return { ok: false, error: `Joint #${i + 1} cannot connect body "${j.a}" to itself.` };
    }
    if (!seenIds.has(j.a) || !seenIds.has(j.b)) {
      return { ok: false, error: `Joint #${i + 1} references a missing body ID.` };
    }

    const pairKey = j.a < j.b ? `${j.a}\0${j.b}` : `${j.b}\0${j.a}`;
    if (seenPairs.has(pairKey)) {
      return { ok: false, error: `Duplicate joint between "${j.a}" and "${j.b}".` };
    }
    seenPairs.add(pairKey);

    if (!hasOwn(j, 'length') || !isFiniteInRange(j.length, SCENE_BOUNDS.jointLenMin, SCENE_BOUNDS.jointLenMax)) {
      return { ok: false, error: `Joint #${i + 1} has an invalid rest length.` };
    }
    if (!hasOwn(j, 'frequencyHz') || !isFiniteInRange(j.frequencyHz, SCENE_BOUNDS.freqMin, SCENE_BOUNDS.freqMax)) {
      return { ok: false, error: `Joint #${i + 1} has an invalid frequencyHz.` };
    }
    if (!hasOwn(j, 'dampingRatio') || !isFiniteInRange(j.dampingRatio, SCENE_BOUNDS.dampMin, SCENE_BOUNDS.dampMax)) {
      return { ok: false, error: `Joint #${i + 1} has an invalid dampingRatio.` };
    }
    if (!hasOwn(j, 'collideConnected') || typeof j.collideConnected !== 'boolean') {
      return { ok: false, error: `Joint #${i + 1} has an invalid collideConnected flag.` };
    }

    joints.push({
      a: j.a,
      b: j.b,
      length: j.length,
      frequencyHz: j.frequencyHz,
      dampingRatio: j.dampingRatio,
      collideConnected: j.collideConnected,
    });
  }

  return {
    ok: true,
    scene: {
      schemaVersion: SCENE_SCHEMA_VERSION,
      name,
      ref,
      gravity: raw.gravity,
      bodies,
      joints,
    },
  };
}

// ── Built-in deterministic experiment presets (pure data) ────
const EXPERIMENT_PRESETS = [
  {
    id: 'material-bounce',
    title: 'Material Bounce Lab',
    description: 'Compare Rubber, Wood, Metal, and Ice rebound and ramp glide.',
    scene: {
      schemaVersion: 1,
      name: 'Material Bounce Lab',
      ref: { width: 1200, height: 750 },
      gravity: 10,
      bodies: [
        { id: 'm1', shape: 'circle', x: 260, y: 170, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { d: 44 }, material: 'rubber', custom: false, props: { density: 1.2, friction: 0.75, restitution: 0.85 } },
        { id: 'm2', shape: 'circle', x: 420, y: 170, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { d: 44 }, material: 'wood', custom: false, props: { density: 1.0, friction: 0.45, restitution: 0.28 } },
        { id: 'm3', shape: 'circle', x: 780, y: 170, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { d: 44 }, material: 'metal', custom: false, props: { density: 4.5, friction: 0.3, restitution: 0.16 } },
        { id: 'm4', shape: 'box', x: 960, y: 170, rotation: 0, vx: -1.5, vy: 0, angularVelocity: 0, size: { w: 42, h: 36 }, material: 'ice', custom: false, props: { density: 0.8, friction: 0.03, restitution: 0.18 } },
        { id: 'm5', shape: 'box', x: 340, y: 95, rotation: 8, vx: 0, vy: 0, angularVelocity: 0, size: { w: 38, h: 38 }, material: 'rubber', custom: false, props: { density: 1.2, friction: 0.75, restitution: 0.85 } },
        { id: 'm6', shape: 'box', x: 860, y: 95, rotation: -6, vx: 0, vy: 0, angularVelocity: 0, size: { w: 38, h: 38 }, material: 'metal', custom: false, props: { density: 4.5, friction: 0.3, restitution: 0.16 } },
      ],
      joints: [],
    },
  },
  {
    id: 'pendulum-lab',
    title: 'Pendulum Lab',
    description: 'Swinging distance-joint chain balanced across the center shelf.',
    scene: {
      schemaVersion: 1,
      name: 'Pendulum Lab',
      ref: { width: 1200, height: 750 },
      gravity: 10,
      bodies: [
        { id: 'p1', shape: 'box', x: 600, y: 215, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { w: 54, h: 36 }, material: 'metal', custom: true, props: { density: 8.5, friction: 0.9, restitution: 0.1 } },
        { id: 'p2', shape: 'circle', x: 470, y: 295, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { d: 34 }, material: 'wood', custom: false, props: { density: 1.0, friction: 0.45, restitution: 0.28 } },
        { id: 'p3', shape: 'hexagon', x: 360, y: 390, rotation: 0, vx: 2.5, vy: 0, angularVelocity: 0, size: { side: 20 }, material: 'rubber', custom: false, props: { density: 1.2, friction: 0.75, restitution: 0.85 } },
        { id: 'p4', shape: 'circle', x: 730, y: 295, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { d: 34 }, material: 'wood', custom: false, props: { density: 1.0, friction: 0.45, restitution: 0.28 } },
        { id: 'p5', shape: 'pentagon', x: 840, y: 390, rotation: 0, vx: -2.5, vy: 0, angularVelocity: 0, size: { side: 22 }, material: 'ice', custom: false, props: { density: 0.8, friction: 0.03, restitution: 0.18 } },
      ],
      joints: [
        { a: 'p1', b: 'p2', length: 152, frequencyHz: 6, dampingRatio: 0.65, collideConnected: true },
        { a: 'p2', b: 'p3', length: 145, frequencyHz: 6, dampingRatio: 0.65, collideConnected: true },
        { a: 'p1', b: 'p4', length: 152, frequencyHz: 6, dampingRatio: 0.65, collideConnected: true },
        { a: 'p4', b: 'p5', length: 145, frequencyHz: 6, dampingRatio: 0.65, collideConnected: true },
      ],
    },
  },
  {
    id: 'chain-reaction',
    title: 'Chain Reaction',
    description: 'Linked bodies struck by a fast metal projectile.',
    scene: {
      schemaVersion: 1,
      name: 'Chain Reaction',
      ref: { width: 1200, height: 750 },
      gravity: 10,
      bodies: [
        { id: 'c0', shape: 'circle', x: 180, y: 280, rotation: 0, vx: 17, vy: -3, angularVelocity: 0, size: { d: 42 }, material: 'metal', custom: false, props: { density: 4.5, friction: 0.3, restitution: 0.16 } },
        { id: 'c1', shape: 'box', x: 470, y: 280, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { w: 36, h: 48 }, material: 'wood', custom: false, props: { density: 1.0, friction: 0.45, restitution: 0.28 } },
        { id: 'c2', shape: 'pentagon', x: 585, y: 280, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { side: 24 }, material: 'rubber', custom: false, props: { density: 1.2, friction: 0.75, restitution: 0.85 } },
        { id: 'c3', shape: 'hexagon', x: 700, y: 280, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { side: 22 }, material: 'ice', custom: false, props: { density: 0.8, friction: 0.03, restitution: 0.18 } },
        { id: 'c4', shape: 'triangle', x: 820, y: 280, rotation: 18, vx: 0, vy: 0, angularVelocity: 0, size: { side: 44 }, material: 'rubber', custom: false, props: { density: 1.2, friction: 0.75, restitution: 0.85 } },
        { id: 'c5', shape: 'circle', x: 540, y: 470, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { d: 34 }, material: 'wood', custom: false, props: { density: 1.0, friction: 0.45, restitution: 0.28 } },
        { id: 'c6', shape: 'circle', x: 660, y: 470, rotation: 0, vx: 0, vy: 0, angularVelocity: 0, size: { d: 34 }, material: 'wood', custom: false, props: { density: 1.0, friction: 0.45, restitution: 0.28 } },
      ],
      joints: [
        { a: 'c1', b: 'c2', length: 115, frequencyHz: 5, dampingRatio: 0.7, collideConnected: true },
        { a: 'c2', b: 'c3', length: 115, frequencyHz: 5, dampingRatio: 0.7, collideConnected: true },
        { a: 'c3', b: 'c4', length: 120, frequencyHz: 5, dampingRatio: 0.7, collideConnected: true },
        { a: 'c5', b: 'c6', length: 120, frequencyHz: 4.5, dampingRatio: 0.7, collideConnected: true },
      ],
    },
  },
  {
    id: 'gravity-lab',
    title: 'Gravity Lab',
    description: 'All five shapes drifting in low gravity (2.5) for tuning tests.',
    scene: {
      schemaVersion: 1,
      name: 'Gravity Lab',
      ref: { width: 1200, height: 750 },
      gravity: 2.5,
      bodies: [
        { id: 'g1', shape: 'circle', x: 240, y: 240, rotation: 0, vx: 4.2, vy: -1.5, angularVelocity: 1.2, size: { d: 40 }, material: 'rubber', custom: false, props: { density: 1.2, friction: 0.75, restitution: 0.85 } },
        { id: 'g2', shape: 'box', x: 420, y: 310, rotation: 22, vx: -2.4, vy: -2.6, angularVelocity: -1.5, size: { w: 42, h: 36 }, material: 'wood', custom: false, props: { density: 1.0, friction: 0.45, restitution: 0.28 } },
        { id: 'g3', shape: 'triangle', x: 600, y: 180, rotation: 60, vx: 2.8, vy: 1.2, angularVelocity: 2.1, size: { side: 44 }, material: 'ice', custom: false, props: { density: 0.8, friction: 0.03, restitution: 0.18 } },
        { id: 'g4', shape: 'pentagon', x: 780, y: 300, rotation: 15, vx: -3.2, vy: -1.8, angularVelocity: -1.8, size: { side: 24 }, material: 'metal', custom: false, props: { density: 4.5, friction: 0.3, restitution: 0.16 } },
        { id: 'g5', shape: 'hexagon', x: 960, y: 230, rotation: 30, vx: -4.0, vy: 0.8, angularVelocity: 1.4, size: { side: 22 }, material: 'rubber', custom: false, props: { density: 1.2, friction: 0.75, restitution: 0.85 } },
        { id: 'g6', shape: 'circle', x: 520, y: 510, rotation: 0, vx: 3.1, vy: -3.5, angularVelocity: 0.5, size: { d: 34 }, material: 'ice', custom: false, props: { density: 0.8, friction: 0.03, restitution: 0.18 } },
        { id: 'g7', shape: 'hexagon', x: 700, y: 530, rotation: 0, vx: -2.6, vy: -3.1, angularVelocity: -0.9, size: { side: 20 }, material: 'wood', custom: false, props: { density: 1.0, friction: 0.45, restitution: 0.28 } },
      ],
      joints: [],
    },
  },
];
