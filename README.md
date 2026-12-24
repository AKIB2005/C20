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
- **`Space`** (or Shake button) — Launch shapes upward with a random impulse
- **`P`** (or Pause button) — Pause / Resume simulation
- **`.`** (or Step button, while paused) — Advance exactly one physics step at the active speed preset
- **Speed presets (`0.25×`, `0.5×`, `1×`)** — Adjust simulation time scale
- **`Del` / `Backspace`** (or inspector Delete button) — Delete the currently selected shape
- **`C`** (or Clear button) — Clear all active dynamic shapes
- **`Esc`** — Close the Settings panel, cancel an active drag, or deselect an object
- **Settings** — Adjust bounded world gravity (`0.0–25.0`, default `10.0`) with reset, and toggle background dot grid and keyboard keycap hints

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
- C20 uses p5.js directly and does not use q5.js.

## Deployment

C20 is a static site and can be hosted on GitHub Pages directly from the `main` branch without a build step (**Settings → Pages → Deploy from a branch → `main`**).
