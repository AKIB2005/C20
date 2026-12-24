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
- **Settings** — Toggle background dot grid and keyboard keycap hints

## Getting Started

1. **Clone the repo:**
   ```bash
   git clone https://github.com/AKIB2005/C20.git
   cd C20
   ```

2. **Open `index.html` in your browser** — no build step needed!

> Libraries are loaded via CDN, so you need an internet connection to run the project.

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

C20 is built with vanilla JavaScript, HTML, and CSS, without a frontend framework or build step.

- **JavaScript:** Application logic, input handling, and simulation controls.
- **p5.js (v1.11.4):** Canvas rendering and animation.
- **p5.play (v3.31.0):** Sprite management and physics integration.
- **Planck.js (v1.4.2):** 2D rigid-body physics.
- **HTML5 and CSS3:** Responsive interface and layout.

### Technical Evolution

C20 began as a small p5.js physics experiment. The project has since been updated to use compatible, explicitly versioned dependencies, replacing its earlier Matter.js integration with Planck.js to support the current p5.play runtime.

The application continues to use p5.js. q5.js is a separate alternative and is not part of the current implementation.

## Live Demo

Enable GitHub Pages:  
**Settings → Pages → Branch: main → Save**  
Your project will be live at: `https://akib2005.github.io/C20`

## License

MIT
