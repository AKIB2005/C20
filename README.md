# C20 — Physics Lab

An interactive, responsive 2D physics sandbox built with [p5.js](https://p5js.org/), [p5.play](https://p5play.org/), and [Planck.js](https://piqnt.com/planck.js/).

## Project Background

C20 originally started as a small physics playground built with p5.js and p5.play. The project is being gradually improved into a more interactive, responsive physics sandbox.

q5.js is a newer alternative in the creative-coding ecosystem, with its own game-development tooling. C20 currently retains its verified p5.js and p5.play implementation for compatibility and stability.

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

## Built With

- [p5.js v1.11.4](https://p5js.org/) — Creative coding library
- [p5.play v3.31.0](https://p5play.org/) — Game library built on top of p5.js
- [Planck.js v1.4.2](https://piqnt.com/planck.js/) — 2D physics engine (Box2D port required by p5.play v3)

## Live Demo

Enable GitHub Pages:  
**Settings → Pages → Branch: main → Save**  
Your project will be live at: `https://akib2005.github.io/C20`

## License

MIT
