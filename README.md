<a id="top"></a>

<div align="center">

# C20 Lab

An interactive 2D physics lab built with vanilla JavaScript and Planck.js.

<p>
  <a href="https://c20-sigma.vercel.app/"><img alt="Live Demo" src="https://img.shields.io/badge/Live%20Demo-c20--sigma.vercel.app-3b4d7a?style=flat-square&labelColor=0f121c&logo=vercel&logoColor=eceff7" /></a>
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-Vanilla-232a3b?style=flat-square&labelColor=0f121c&logo=javascript&logoColor=8fa8ff" />
  <img alt="p5.js 1.11.4" src="https://img.shields.io/badge/p5.js-1.11.4-2c3650?style=flat-square&labelColor=0f121c&logo=p5dotjs&logoColor=c7d2e2" />
  <img alt="p5.play 3.31.0" src="https://img.shields.io/badge/p5.play-3.31.0-364468?style=flat-square&labelColor=0f121c" />
  <img alt="Planck.js 1.4.2" src="https://img.shields.io/badge/Planck.js-1.4.2-2d4a5a?style=flat-square&labelColor=0f121c" />
  <a href="https://c20-sigma.vercel.app/"><img alt="Deployed on Vercel" src="https://img.shields.io/badge/Deployed%20on-Vercel-1c2233?style=flat-square&labelColor=0f121c&logo=vercel&logoColor=eceff7" /></a>
</p>

<p>
  <a href="https://c20-sigma.vercel.app/">Live Demo</a> ·
  <a href="#overview">Overview</a> ·
  <a href="#features">Features</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#controls">Controls</a> ·
  <a href="#presets-and-save-format">Presets &amp; Save Format</a> ·
  <a href="#architecture-and-performance">Architecture</a>
</p>

</div>

---

<a id="overview"></a>

## ◈ Overview

**C20 Lab** is a responsive, Obsidian-themed 2D rigid-body physics sandbox for exploring gravity, collisions, materials, force fields, and constrained structures right in the browser. It is built with plain HTML, CSS, and JavaScript using pinned CDN libraries—no framework, bundler, or build step required.

Launch the live app at **[c20-sigma.vercel.app](https://c20-sigma.vercel.app/)**.

<a id="features"></a>

## ✦ Features

- **Shapes & Materials:** Five convex shapes (`Circle`, `Box`, `Triangle`, `Pentagon`, `Hexagon`) and four relative material presets (`Wood`, `Rubber`, `Metal`, `Ice`) with live editable `density`, `friction`, and `restitution`.
- **Force & Joint Tools:** Unified mouse/touch pointer pipeline with click-to-drop, pull-back slingshot launch, `GrabberJoint` drag/throw, `Select` inspector, `Erase`, bounded `Attract`/`Repel` fields, single-trigger radial `Explode` impulses, and damped Planck.js `DistanceJoint` links.
- **Visual Effects:** Pre-allocated material-aware impact particles, bounded typed-array motion trails, hover and polygon selection outlines, and subtle shockwave rings across `Low`, `Medium`, and `High` quality tiers.
- **Scene Persistence & Accessibility:** Versioned JSON export/import (`c20-scene.json`), single-slot `localStorage` Quick Save/Load (`c20.quicksave.v1`), four deterministic presets, inline replacement confirmation, live `prefers-reduced-motion: reduce` support, semantic list markup, and keyboard focus management.

<a id="quick-start"></a>

## ▸ Quick Start

No package installation or build step is required for the application itself. Python or Node.js is only used below to serve the static files locally, and an internet connection is needed to load the pinned CDN libraries.

1. **Clone the repository**

   ```bash
   git clone https://github.com/AKIB2005/C20.git
   cd C20
   ```

2. **Start a local HTTP server**

   ```bash
   python -m http.server 4179
   ```

   On Windows, use `py -m http.server 4179` if `python` is unavailable. Alternatively, with Node.js:

   ```bash
   npx --yes serve .
   ```

3. **Open the app**

   Visit **http://localhost:4179** (or the local URL printed by `serve`).

<a id="controls"></a>

## ⌘ Controls

| Input | Action |
| :-- | :-- |
| `1`–`5` | Select shape: Circle, Box, Triangle, Pentagon, Hexagon |
| Click / tap canvas | Drop the active shape with the selected material |
| `L` | Slingshot launch — press and pull back to aim and set velocity |
| `G` | Grab and throw dynamic shapes (mouse or touch) |
| `V` | Select a shape to inspect mass/speed and edit density, friction, restitution |
| `E` | Erase individual dynamic shapes (static walls unaffected) |
| `A` / `R` | Attract / Repel — press and hold to apply bounded force fields (`80–360 px`, `10–120`) |
| `X` | Explode — single radial impulse (`80–400 px`, `5–40`); inactive while paused |
| `J` | Connect — link two dynamic shapes with a distance joint (max `40`, no self/duplicate links) |
| `Space` | Shake active bodies upward |
| `P` / `.` | Pause or resume / advance one physics step while paused |
| `S` | Toggle the Scenes & Presets popover |
| `Del` / `Backspace` | Delete the currently selected shape |
| `C` | Clear all dynamic shapes and joints |
| `Esc` | Cancel confirmation prompt, close open popover, cancel drag/link, or deselect |

Material presets (`Wood`, `Rubber`, `Metal`, `Ice`), speed presets (`0.25×`, `0.5×`, `1×`), gravity (`0–25`, default `10`), effect toggles/quality, grid, and keycap hints are also available from the floating HUD and Settings panel.

<a id="presets-and-save-format"></a>

## ⊞ Experiment Presets & Save Format

Four built-in experiments are defined as pure data and loaded through the same validated pipeline used for imported files:

| Preset | Setup | Focus |
| :-- | :-- | :-- |
| **Material Bounce Lab** | 6 bodies · gravity `10` | Compare rebound and sliding across all four materials |
| **Pendulum Lab** | 5 bodies · 4 joints · gravity `10` | Connected-body motion across the center shelf |
| **Chain Reaction** | 7 bodies · 4 joints · gravity `10` | Collision propagation through linked bodies |
| **Gravity Lab** | 7 bodies · gravity `2.5` | All five shapes drifting under low gravity |

- **Schema (`schemaVersion: 1`):** Exports logical reference canvas dimensions, gravity, dynamic bodies (stable IDs, shape, size, position, rotation, linear/angular velocity, material, custom flag, fixture properties), and distance joints (`a`, `b`, `length`, `frequencyHz`, `dampingRatio`, `collideConnected`). Transient UI state and particle effects are excluded.
- **Export & Quick Save:** Downloads portable `c20-scene.json` files or saves a single local slot in `localStorage` under `c20.quicksave.v1`.
- **Validation safeguards:** Imported `.json` files are capped at **128 KB** and validated completely before modifying the active world—enforcing finite in-range numbers, supported shapes/materials, unique IDs, valid joint endpoints, no self-links or duplicate pairs, **80-body / 40-joint** caps, and prototype-pollution-safe plain-object reconstruction.

<a id="architecture-and-performance"></a>

## ◆ Architecture & Performance

```text
C20/
├── index.html    # Entry point, pinned CDN scripts, and floating HUD
├── scenes.js     # Scene schema v1, validator, and experiment presets
├── sketch.js     # Physics loop, tools, batched canvas effects, and UI bindings
├── style.css     # Obsidian design tokens, glass controls, and responsive rules
├── vercel.json   # Clean URLs and static security headers for Vercel
└── README.md     # Project documentation
```

- **Stack:** `p5.js` `1.11.4`, `p5.play` `3.31.0`, and `Planck.js` `1.4.2` loaded from cdnjs. Uses Planck.js (not Matter.js) and p5.js (not q5.js).
- **Phase 8 verified baseline (`1440×900`, `DPR 1`, headless, `0` console errors):**

  | Load | Chrome `159` | Edge `159` |
  | :-- | :-- | :-- |
  | 12 bodies | `61 FPS` · `16.50 ms` avg · `0.037 ms` FX/joint draw | `60 FPS` · `16.60 ms` avg · `0.047 ms` FX/joint draw |
  | 80 bodies | `60 FPS` · `16.59 ms` avg · `0.070 ms` FX/joint draw | `61 FPS` · `16.51 ms` avg · `0.050 ms` FX/joint draw |
  | 80 bodies + 40 joints | `60 FPS` · `16.54 ms` avg · `0.143 ms` FX/joint draw | `60 FPS` · `16.54 ms` avg · `0.203 ms` FX/joint draw |

- **Optimizations & accessibility:** Fixed particle/ring pools, cached color strings with `ctx.globalAlpha`, 4-pass batched distance-joint rendering, inline transform math for polygon outlines, cached canvas bounds for pointer input, live `prefers-reduced-motion: reduce` support, semantic preset list markup (`<ul><li><button>`), visible `:focus-visible` outlines, and popover focus entry/restoration on toggle and `Esc`.

<a id="known-limitations"></a>

## ⓘ Known Limitations

- **Browser & device coverage:** Automated functional verification ran on desktop Chrome and Edge; Firefox (`162`) was verified via headless layout screenshot only; Safari and physical mobile devices are untested.
- **Single-slot Quick Save:** `localStorage` (`c20.quicksave.v1`) stores one scene per browser origin and does not sync across browsers or devices.
- **File-based sharing:** Scenes are shared via `c20-scene.json`; URL-encoded sharing is not implemented.
- **Compact mobile tap targets:** While no visible control is under `32 px` tall, compact floating controls on `375 px` screens remain below the `44×44 px` guideline to avoid horizontal overflow; long toast messages truncate with ellipsis beside the speed pill.
- **Cross-viewport scaling:** Restoring a scene across sharply different aspect ratios scales dimensions proportionally and can alter tight ramp clearances.
- **External CDN dependency:** An active internet connection is required on first load to fetch pinned libraries from cdnjs.
- **Issues & feedback:** Report bugs or suggestions on [GitHub Issues](https://github.com/AKIB2005/C20/issues).

---

<div align="center">
  <a href="https://c20-sigma.vercel.app/">Live Demo</a> · <a href="#top">Back to top ↑</a>
</div>
