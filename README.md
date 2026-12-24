<a id="top"></a>

<div align="center">

# ⚛️ C20

### An Interactive 2D Physics Lab

**Create. Experiment. Break things. Discover physics.**

A responsive, browser-based physics sandbox for exploring gravity, motion, collisions, materials, and connected objects — no installation or build step required.

<p>
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=111111" />
  <img alt="p5.js 1.11.4" src="https://img.shields.io/badge/p5.js-1.11.4-ED225D?style=for-the-badge&logo=p5dotjs&logoColor=white" />
  <img alt="p5.play 3.31.0" src="https://img.shields.io/badge/p5.play-3.31.0-6C63FF?style=for-the-badge" />
  <img alt="Planck.js 1.4.2" src="https://img.shields.io/badge/Planck.js-1.4.2-16A085?style=for-the-badge" />
</p>

<p>
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-controls">Controls</a> ·
  <a href="#-experiment-presets">Experiments</a> ·
  <a href="#-save-load--share">Save & Share</a>
</p>

</div>

---

## 🌌 About C20

**C20** turns a browser tab into a hands-on 2D physics playground. Drop shapes into the world, change how they behave, push them around with forces, connect them into moving structures, and save experiments to revisit later.

Built with **p5.js**, **p5.play**, and **Planck.js**, the project combines a minimal dark interface with real rigid-body physics. Everything runs client-side in the browser.

## ✨ Features

| Experience | What you can do |
| :-- | :-- |
| **🔷 Five shapes** | Spawn circles, boxes, triangles, pentagons, and hexagons. |
| **🪵 Four materials** | Experiment with Wood, Rubber, Metal, and Ice, each with different physical properties. |
| **🎛️ Live property editing** | Select an object and adjust density, friction, and restitution while the simulation runs. |
| **🖐️ Direct manipulation** | Grab, throw, erase, or launch objects using a slingshot gesture. |
| **🧲 Force fields** | Pull and push bodies with adjustable Attract and Repel tools. |
| **💥 Explosions** | Send nearby objects flying with a bounded radial impulse. |
| **🔗 Distance joints** | Connect bodies to build swinging chains and linked structures. |
| **🌠 Visual feedback** | See material-aware collision particles, motion trails, hover outlines, and subtle shockwaves. |
| **⏯️ Simulation control** | Pause, single-step, change speed, adjust gravity, or clear the scene. |
| **💾 Scene persistence** | Export/import JSON experiments, use browser Quick Save, or load built-in presets. |

### 🧪 Designed for experimentation

- **Responsive canvas and controls** for desktop, tablet, and smaller screens.
- **Adjustable physics** with gravity from `0` to `25` and simulation speeds of `0.25×`, `0.5×`, and `1×`.
- **Bounded simulations** with up to **80 active dynamic bodies** and **40 distance joints**.
- **Configurable effects** with Low, Medium, and High quality settings and support for `prefers-reduced-motion`.
- **Zero-build architecture:** plain HTML, CSS, and JavaScript with pinned libraries loaded from a CDN.

---

## 🚀 Quick Start

### 1. Clone the repository

```bash
git clone https://github.com/AKIB2005/C20.git
cd C20
```

### 2. Start a local server

**Option A — Python 3**

```bash
python -m http.server 4179
```

On Windows, `py -m http.server 4179` is an alternative if the `python` command isn't available.

**Option B — Node.js**

```bash
npx --yes serve .
```

### 3. Open the lab

For the Python command, visit **http://localhost:4179**. For the Node.js command, open the local URL displayed in your terminal.

> [!NOTE]
> C20 requires **no build process or package installation for the application itself**. Python or Node.js is only used here to serve the static files locally. An internet connection is needed to load the pinned libraries from their CDN URLs.

---

## 🎮 Controls

### Shapes and basic interactions

| Input | Action |
| :-- | :-- |
| `1` · `2` · `3` · `4` · `5` | Circle · Box · Triangle · Pentagon · Hexagon |
| Click / tap the canvas | Drop the active shape using the selected material |
| `G` | **Grab** an object and throw it |
| `V` | **Select** an object to inspect or edit its properties |
| `E` | **Erase** a dynamic object |
| `L` | **Launch** using a pull-back slingshot gesture |
| `Del` / `Backspace` | Delete the currently selected object |

### Advanced physics tools

| Key | Tool | Interaction |
| :--: | :-- | :-- |
| `A` | 🧲 Attract | Press and hold to pull nearby bodies toward the pointer. |
| `R` | ↗️ Repel | Press and hold to push nearby bodies away. |
| `X` | 💥 Explode | Click or tap once to apply a radial impulse. |
| `J` | 🔗 Connect | Select two dynamic bodies to create a distance joint. |

Attract, Repel, and Explode include contextual controls for **radius and strength**. Connect supports up to **40 joints** and prevents self-links and duplicate connections.

### Simulation and interface

| Input | Action |
| :-- | :-- |
| `P` | Pause / resume |
| `.` | Advance one physics step while paused |
| `Space` | Shake active bodies |
| `C` | Clear active dynamic bodies |
| `S` | Open the Scenes menu |
| `Esc` | Dismiss a prompt, close a panel, cancel an interaction, or deselect |
| Settings panel | Adjust gravity, visual effects, motion trails, quality, and display preferences |

The interface also provides speed presets (`0.25×`, `0.5×`, `1×`) and material selections (**Wood**, **Rubber**, **Metal**, **Ice**) without requiring keyboard shortcuts.

---

## 🧪 Experiment Presets

Start exploring immediately with four built-in scenes, available from the **Scenes** menu (`S`).

| Preset | Setup | Explore |
| :-- | :-- | :-- |
| **🏀 Material Bounce Lab** | 6 bodies · gravity `10` | Compare rebound and sliding across different materials. |
| **🕰️ Pendulum Lab** | 5 bodies · 4 joints | Observe connected-body movement under gravity. |
| **⛓️ Chain Reaction** | 7 bodies · 4 joints | Watch collisions propagate through linked objects. |
| **🌙 Gravity Lab** | 7 bodies · gravity `2.5` | Explore geometric shapes in low gravity. |

Loading a preset replaces the current scene. C20 asks for confirmation when the existing scene contains user-created bodies.

## 💾 Save, Load & Share

Your experiments don't need to disappear when you close the tab.

| Action | Behavior |
| :-- | :-- |
| **Export JSON** | Download the current setup as `c20-scene.json`. |
| **Import JSON** | Restore a saved experiment from a local `.json` file. |
| **Quick Save** | Save one scene to this browser's `localStorage`. |
| **Quick Load** | Restore the browser's saved scene when available. |
| **Share a scene** | Send someone the exported JSON file to import in C20. |

**Scene format:** `schemaVersion: 1`, including shapes, materials, positions, rotations, velocities, gravity, custom fixture properties, and distance joints. Transient visual effects and active pointer gestures are not saved.

**Import safeguards:** Files are limited to **128 KB**. Imported data is validated before the existing scene is changed, including supported shapes and materials, finite values, valid joint endpoints, and the **80-body / 40-joint** caps.

> [!IMPORTANT]
> **Sharing is file-based, not URL-based.** Quick Save is a single local browser slot and does not sync between devices. Importing on a differently sized viewport scales scene dimensions, which may slightly change tight spatial arrangements.

---

## 🌠 Visual Effects

- **Material-aware impact particles:** warm Wood dust, Rubber flecks, Metal sparks, and Ice shards.
- **Motion trails:** short, tapered traces for fast-moving bodies, sampled only as simulation time advances.
- **Interaction feedback:** hover outlines, slingshot guidance, and lightweight spawn, erase, shake, and explosion rings.
- **Performance options:** Low, Medium, and High quality; Effects and Trails can be toggled independently.
- **Reduced motion:** detected browser preferences influence default effects settings.

Visual effects are cosmetic. Turning them off does **not** disable the physics tools.

## 🧰 Tech Stack

| Technology | Version | Role |
| :-- | :-- | :-- |
| **JavaScript / HTML5 / CSS3** | Native browser APIs | App logic, interface, and responsive styling |
| [**p5.js**](https://p5js.org/) | `1.11.4` | Rendering and animation loop |
| [**p5.play**](https://p5play.org/) | `3.31.0` | Sprites and physics integration |
| [**Planck.js**](https://piqnt.com/planck.js/) | `1.4.2` | Rigid-body simulation, contacts, forces, and joints |

The project uses **Planck.js**, not Matter.js, and does **not** use q5.js or a frontend build framework.

### 📁 Project Structure

```text
C20/
├── index.html    # Entry point and floating interface
├── sketch.js     # Physics simulation, interaction tools, UI bindings
├── scenes.js     # Versioned scene validation and experiment presets
├── style.css     # Dark theme and responsive layouts
├── .gitignore    # Repository ignore rules
└── README.md     # Project documentation
```

---

## 🛡️ Design & Reliability

C20 prioritizes predictable simulation behavior and bounded browser resource usage:

- **Physics controls are bounded** to avoid extreme forces and invalid numeric states.
- **Distance joints are cleaned up** when connected bodies are removed or a scene is cleared.
- **Collision visuals use fixed-size pools** rather than an unlimited number of particles.
- **JSON scenes are validated before loading**, with unsupported payloads rejected without replacing the current experiment.
- **Local-first operation:** scene export and Quick Save work in the browser without a project backend.

### Known limitations

- CDN libraries require an internet connection when loading the application.
- JSON files are used for sharing; there are no shareable scene URLs.
- Quick Save stores one scene per browser origin, subject to local storage availability.
- Restoring a scene across dramatically different aspect ratios may change certain clearances.
- Performance and touch behavior have been checked in automated desktop Chrome testing; physical-device and broader cross-browser verification should not be assumed.

## 🌐 Deployment

C20 is a static project and can be hosted on a static-site platform without a build step. For GitHub Pages, configure **Settings → Pages → Deploy from a branch → `main`** (select the repository root as appropriate).

No live deployment URL is listed here until the hosted site is verified.

## 🤝 Feedback & Contributions

Suggestions and bug reports are welcome through the repository's [GitHub Issues](https://github.com/AKIB2005/C20/issues).

---

<div align="center">

**⚛️ C20 — A small world for big physics experiments.**

[Back to top ↑](#top)

</div>
