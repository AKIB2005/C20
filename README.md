# C20 — Physics Lab

An interactive, responsive 2D physics sandbox built with [p5.js](https://p5js.org/), [p5.play](https://p5play.org/), and [Planck.js](https://piqnt.com/planck.js/).

## About C20

C20 is a browser-based 2D physics playground built with JavaScript, p5.js, p5.play, and Planck.js.

It allows users to create geometric objects and observe their interactions with gravity, collisions, and static obstacles.

The project began as a small p5.js experiment and has since been expanded with responsive controls and additional sandbox functionality.

## Controls

- **Click / Tap** anywhere on the canvas to drop the selected shape with the active material (default mode)
- **`1`–`5`** (or bottom tool dock) — Circle, Box, Triangle, Pentagon, Hexagon
- **Material presets** (`Wood`, `Rubber`, `Metal`, `Ice`) — Select the material applied to newly spawned shapes (relative sandbox parameters, not calibrated real-world units)
- **`L`** (or Launch tool) — Slingshot launch mode: press at the spawn point and pull back to aim forward and set launch power (tap without dragging to drop normally)
- **`G`** (or Grab tool) — Grab and throw existing dynamic shapes using mouse or touch
- **`V`** (or Select tool) — Select a dynamic shape to inspect its type, material badge (`Custom` when edited), mass, and speed, and edit its live `Density`, `Friction`, and `Restitution`
- **`E`** (or Erase tool) — Remove individual dynamic shapes without affecting static obstacles
- **`A` / `R`** (or Attract / Repel tools) — Press and hold on the canvas to pull nearby dynamic shapes toward or push them away from the pointer (bounded falloff, adjustable radius `80–360 px` and strength `10–120`, inactive while paused)
- **`X`** (or Explode tool) — Click or tap to trigger a single radial impulse with adjustable radius (`80–400 px`) and strength (`5–40`); respects Pause and triggers no hidden impulses while paused
- **`J`** (or Connect tool) — Click two dynamic shapes to link them with a damped Planck.js `DistanceJoint` (`frequencyHz: 5`, `dampingRatio: 0.7`, max `40` connections); prevents self-connections, duplicate pairs, and static-wall links
- **`S`** (or Scenes button) — Open the Scenes popover to export/import JSON scenes, use browser Quick Save/Quick Load, or load built-in experiment presets
- **`Space`** (or Shake button) — Launch shapes upward with a random impulse
- **`P`** (or Pause button) — Pause / Resume simulation
- **`.`** (or Step button, while paused) — Advance exactly one physics step at the active speed preset
- **Speed presets (`0.25×`, `0.5×`, `1×`)** — Adjust simulation time scale
- **`Del` / `Backspace`** (or inspector Delete button) — Delete the currently selected shape
- **`C`** (or Clear button) — Clear all active dynamic shapes
- **`Esc`** — Cancel a pending scene-replacement prompt, close open popovers (`Scenes` / `Settings`), cancel an active drag or pending connection, or deselect an object
- **Settings** — Adjust bounded world gravity (`0.0–25.0`, default `10.0`) with reset; toggle collision effects, motion trails, and effect quality (`Low`, `Medium`, `High`); and toggle background dot grid and keyboard keycap hints

## Scenes, Presets & Sharing

- **Versioned JSON format (`schemaVersion: 1`):** Scenes export as human-readable `c20-scene.json` files containing logical reference canvas dimensions, gravity, dynamic bodies (stable scene-local IDs, shape type and dimensions, position, rotation, linear and angular velocity, material preset, and custom fixture properties), and distance joints (endpoint IDs, rest length, `frequencyHz`, `dampingRatio`, and `collideConnected`). Transient UI state, particle effects, and live engine objects are excluded.
- **Safe import validation:** Imported JSON files (max `128 KB`, `.json` only) are fully validated before modifying the active world. Invalid syntax, unsupported schema versions, missing fields, non-finite or out-of-range numbers, invalid shapes or materials, duplicate IDs, missing joint endpoints, self-connections, duplicate pairs, and counts above `80` bodies or `40` joints are rejected while preserving the current scene. Reconstruction builds plain objects to prevent prototype pollution and respects `world.isLocked()`.
- **Local Quick Save / Quick Load:** Stores a single scene slot in browser `localStorage` under `c20.quicksave.v1` (bounded to `128 KB`). Availability depends on browser storage permissions and persists only in the current browser origin.
- **Built-in experiment presets:** Defined as pure data and routed through the same validated loader, with an inline confirmation prompt before replacing a non-empty scene:
  - **Material Bounce Lab** — Compare Rubber, Wood, Metal, and Ice rebound and ramp glide
  - **Pendulum Lab** — Swinging distance-joint chain balanced across the center shelf
  - **Chain Reaction** — Linked bodies struck by a fast metal projectile
  - **Gravity Lab** — All five shapes drifting in low gravity (`2.5`) for tuning tests
- **Sharing:** Scenes are shared by exporting and importing `c20-scene.json` files. URL-encoded sharing is not implemented; no scene data is sent to a server.
- **Persistence limitations:** Cross-viewport loads scale positions and dimensions proportionally to the active canvas, which can slightly alter aspect-dependent interactions (such as tight ramp clearances). Quick Save holds one local slot and does not sync across devices.

## Visual Effects & Motion

- **Collision particles:** Material-aware visual feedback driven by Planck.js `post-solve` impulses (`Wood` dust, `Rubber` flecks, `Metal` spark streaks, `Ice` shards). Emission uses a mass-independent velocity-delta threshold, per-body cooldown, and a fixed pre-allocated particle pool (`160` max slots) so resting contacts do not emit particles and paused frames do not advance effects.
- **Motion trails:** Optional short, tapered trails for fast-moving and slingshot-launched bodies using bounded per-body typed-array buffers (`Float32Array`). Trails sample only when simulation time advances and clear automatically on disable, clear, delete, or resize.
- **Interaction feedback:** Subtle hover outlines on dynamic bodies in Grab, Select, and Erase modes, exact polygon selection outlines, directional slingshot power cues, and lightweight spawn/erase/shake rings (enabled at `Medium` and `High` quality).
- **Effect quality & reduced motion:** `Low`, `Medium`, and `High` presets adjust particle caps (`48` / `96` / `160`), emission counts, trail lengths (`5` / `8` / `12`), and feedback rings. Narrow/low-core environments default to `Low` quality with trails off. When `prefers-reduced-motion: reduce` is active, effects and trails default to off and quality defaults to `Low`.

## Getting Started

To run C20 locally:

1. Clone the repository:
   ```bash
   git clone https://github.com/AKIB2005/C20.git
   cd C20
   ```

2. Start a local HTTP server:
   ```bash
   npx --yes serve .
   ```

3. Open the `localhost` URL printed by the command in a modern web browser.

> Node.js is required for the optional `npx` command above; the application itself has no build step. External libraries are loaded via CDN, so an active internet connection is required to run C20.

## Project Structure

```text
C20/
├── index.html    # Entry point, CDN libraries, and floating HUD controls
├── scenes.js     # Scene schema v1, validation rules, and built-in presets
├── sketch.js     # Responsive canvas, physics setup, input, and UI bindings
├── style.css     # Design tokens, glass controls, and responsive styles
├── .gitignore    # Ignores OS/editor junk and old vendor files
└── README.md     # Project documentation
```

## Technology

C20 is built with vanilla JavaScript, HTML5, and CSS3, with no frontend framework or build step. External libraries are pinned and loaded via cdnjs in `index.html`:

- **JavaScript:** Application logic, input handling, and simulation controls.
- **p5.js (`v1.11.4`):** Canvas rendering and animation loop.
- **p5.play (`v3.31.0`):** Sprite management and physics integration.
- **Planck.js (`v1.4.2`):** 2D rigid-body physics engine required by p5.play v3.
- **HTML5 & CSS3:** Floating UI controls, design tokens, and responsive layout.

### Runtime Updates

- Replaced the unused/incompatible Matter.js dependency (`0.19.0`) with Planck.js (`1.4.2`), matching p5.play v3's physics engine requirement.
- Pinned p5.js (`1.11.4`), Planck.js (`1.4.2`), and p5.play (`3.31.0`) to verified compatible versions, replacing the unpinned `p5play.org/v3/p5play.js` URL.
- Updated `sketch.js` for p5.play v3 compatibility (explicit `allSprites.draw()` with `allSprites.autoDraw = false` instead of removed `drawSprites()`, and regular polygon constructor syntax for triangles).
- Added a unified Pointer Events pipeline for mouse and touch interactions, Planck fixture hit-testing for dynamic bodies, `GrabberJoint` (`MouseJoint`) dragging, pull-back slingshot spawning, exact single-step simulation advancement (`world.physicsUpdate`), and `world.timeScale` speed presets.
- Added centralized material presets (`Wood`, `Rubber`, `Metal`, `Ice`), Pentagon and Hexagon convex polygon shapes with exact vertex selection outlines, live editable fixture properties (`density` with `body.resetMassData()`, `friction`, `restitution`), and bounded gravity controls (`0.0–25.0`, default `10.0`).
- Added pooled collision particles via Planck.js `post-solve`, bounded `Float32Array` motion trails, hover/slingshot feedback cues, configurable effect quality tiers (`Low`, `Medium`, `High`), and `prefers-reduced-motion` handling.
- Added bounded `Attract`/`Repel` force fields (`applyForceToCenter`), single-trigger radial `Explosion` impulses (`applyLinearImpulse`), and `DistanceJoint` connections (`frequencyHz`/`dampingRatio`, max `40`) with safe lifecycle cleanup on erase, clear, and resize.
- Added `scenes.js` with versioned JSON scene serialization/validation (`schemaVersion: 1`), file export/import (`c20-scene.json`), browser `localStorage` Quick Save/Quick Load, four pure-data experiment presets, and inline replacement confirmation.
- C20 uses p5.js directly and does not use q5.js.

## Deployment

C20 is a static site and can be hosted on GitHub Pages directly from the `main` branch without a build step (**Settings → Pages → Deploy from a branch → `main`**).
