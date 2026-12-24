# C20 — Physics Lab

An interactive, responsive 2D physics sandbox built with [p5.js](https://p5js.org/), [p5.play](https://p5play.org/), and [Planck.js](https://piqnt.com/planck.js/).

## About C20

C20 is a browser-based 2D physics playground built with JavaScript, p5.js, p5.play, and Planck.js.

It allows users to create geometric objects and observe their interactions with gravity, collisions, and static obstacles.

The project began as a small p5.js experiment and has since been expanded with responsive controls and additional sandbox functionality.

## Controls

- **Click / Tap** anywhere on the canvas to drop the selected shape
- **`1` / `2` / `3`** (or bottom tool dock) — Circle, Box, Triangle
- **`Space`** (or Shake button) — Launch shapes upward with a random impulse
- **`P`** (or top toolbar) — Pause / Resume simulation
- **`C`** (or Clear button) — Clear all active shapes
- **`Esc`** — Close the Settings panel
- **Settings** — Toggle background dot grid and keyboard keycap hints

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
- C20 uses p5.js directly and does not use q5.js.

## Deployment

C20 is a static site and can be hosted on GitHub Pages directly from the `main` branch without a build step (**Settings → Pages → Deploy from a branch → `main`**).
