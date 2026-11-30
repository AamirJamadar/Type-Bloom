<div align="center">

# 🌸 Type Bloom

**An Interactive Generative Botanical Typography Studio**

Watch your words take root and bloom into living vines, leaves, and flowers in real time.

[![Live Demo](https://img.shields.io/badge/Live_Demo-type--bloom.vercel.app-7C3AED?style=for-the-badge&logo=vercel&logoColor=white)](https://type-bloom.vercel.app/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-11.11-FF0055?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![License: MIT](https://img.shields.io/badge/License-MIT-059669?style=for-the-badge)](LICENSE)

<br />

<a href="https://type-bloom.vercel.app/">
  <img src="public/preview.png" alt="Type Bloom Showcase Banner" width="100%" style="border-radius: 12px; box-shadow: 0 12px 40px rgba(0,0,0,0.4);" />
</a>

<br />

### ✨ [Explore Live Demo at type-bloom.vercel.app](https://type-bloom.vercel.app/) ✨

</div>

---

## 🌿 Overview

**Type Bloom** blends kinetic typography, generative art, and organic botany. Built with **React 18**, **HTML5 Canvas 2D**, and **Framer Motion**, it procedurally calculates letter contours and spawns branching vine tendrils, thorns, leaves, and blooming botanical petals around every letter you type.

Whether composing poetry, crafting posters, or playing with procedural nature simulations, **Type Bloom** turns every keystroke into an evolving digital greenhouse.

---

## ✨ Features

- 🌺 **Real-Time Generative Botany**: Algorithmic vine growth, natural stem curvature, dynamic thorn generation, and staggered petal unfurling across typed typography.
- 🌸 **20+ Botanical Flower Species**: Choose from curated botanical species including:
  - *Sakura, Poppy, Lotus, Cosmos, Rose, Gerbera, Chrysanthemum, Lily, Alstroemeria, Marigold, Petunia, Pansy, Sunflower*, plus an eclectic **Mixed** mode.
- 🎨 **31 Predefined Palettes + Custom Studio**: Hand-crafted color harmonies ranging from twilight ink and botanical emeralds to neon pastels, plus a real-time custom palette creator.
- 🖼️ **Poster & Studio Mode**:
  - Flexible aspect ratio presets: **1:1 (Square)**, **4:5 (Social)**, **9:16 (Story/Mobile)**, and **16:9 (Cinematic)**.
  - Multi-resolution scaling: Download at **1x**, **2x (Retina)**, or **3x (Ultra HD)**.
  - Scaled exports in **PNG**, vector **SVG**, animated **GIF**, and **WebM** video formats.
- 🦋 **Living Atmosphere**: Drifting petals, floating fireflies with radial glows, soft procedural wind sway, and fluttering butterflies that wander through your garden.
- 🎶 **Generative Soundscape**: Built-in Web Audio API engine featuring soothing bubble typing sounds, blossom chimes, and ambient tranquility.
- ⏳ **Cinematic Loading Experience**: Minimalist pure black splash screen with animated letter scatter physics and a bottom-left `Consolas` progress counter.
- 🐞 **Interactive Dark Rainbow Action Button**: Custom expanding pill component with a full-loop dark rainbow gradient hugging its exact curves.

---

## 🎮 How to Interact

| Action | Control / Gesture | Description |
| :--- | :--- | :--- |
| **Plant & Grow** | `A – Z`, `0 – 9`, Punctuation | Type characters to spawn letterforms and initiate procedural botanical growth. |
| **New Line** | `Enter` | Create multi-line botanical verses and structured layouts. |
| **Natural Wilting** | `Backspace` | Watch blossoms, vines, and letters gently wither and fade out. |
| **Regrow Garden** | `Double-Click Canvas` | Re-seeds random branching seeds, leaf angles, and blossom placement. |
| **Mode Switch** | Top-Right Toggle | Switch between **Type Mode** (infinite typing canvas) and **Poster Mode** (framed studio). |
| **Flower Picker** | Bottom Toolbar | Click on any flower species icon to change the blossom type. |
| **Palette Bar** | Bottom Dots | Click any color dot to instantly transform the garden's color scheme. |
| **Quick Commands** | `COMMANDS >` | Access curated botanical quotes, randomize layouts, and explore presets. |
| **Sound Toggle** | `Music ON / OFF` | Enable or mute real-time procedural typing and bloom audio. |

---

## 🛠️ Tech Stack

- **Framework**: [React 18](https://react.dev/)
- **Build Tool**: [Vite 6](https://vitejs.dev/)
- **Animation**: [Framer Motion](https://www.framer.com/motion/) & CSS `@property` keyframe interpolation
- **Generative Rendering**: HTML5 Canvas 2D procedural growth algorithms
- **Audio Synthesis**: Web Audio API (zero external audio file latency)
- **Styling**: Glassmorphism UI with vanilla modern CSS variables
- **Deployment**: [Vercel](https://vercel.com/)

---

## 🚀 Getting Started

### Prerequisites

Ensure you have **Node.js 18.0.0+** installed:
```bash
node -v
```

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/AamirJamadar/Type-Bloom.git
   cd Type-Bloom
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the local development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🧪 Testing & Building

- **Run Unit Tests:**
  ```bash
  npm test
  ```
  Runs the built-in Node test suite validating garden engine algorithms, color palettes, procedural layout, and poster exporters.

- **Build for Production:**
  ```bash
  npm run build
  ```
  Generates an optimized production bundle in the `dist/` directory.

- **Preview Production Build:**
  ```bash
  npm run preview
  ```

---

## 📂 Project Structure

```
type-bloom/
├── public/                  # Static assets & preview images
│   ├── audio/              # Soundscape audio effects
│   └── preview.png         # High-resolution showcase preview
├── src/
│   ├── components/         # React UI & Studio components
│   │   ├── BotanicalControls.jsx
│   │   ├── CommandsModal.jsx
│   │   ├── InteractiveHoverButton.jsx
│   │   ├── LoadingScreen.jsx
│   │   ├── ModeToggle.jsx
│   │   ├── PaletteBar.jsx
│   │   ├── PosterMode.jsx
│   │   └── SettingsModal.jsx
│   ├── engine/             # Generative Canvas 2D engine
│   │   ├── AudioEngine.js
│   │   ├── GardenEngine.js
│   │   ├── ParticleSystem.js
│   │   ├── flowerAnimator.js
│   │   └── layoutCore.js
│   ├── styles/             # Modular CSS & glassmorphic styling
│   │   ├── interactiveHoverButton.css
│   │   ├── loadingScreen.css
│   │   ├── posterMode.css
│   │   └── style.css
│   ├── App.jsx             # Main application orchestrator
│   └── main.jsx            # Entry point
├── tests/                  # Unit test suite
├── index.html              # HTML shell & Google Fonts
├── package.json
└── vite.config.js
```

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

<div align="center">
  Crafted with 🌸 by <a href="https://github.com/AamirJamadar"><strong>Aamir Jamadar</strong></a>
</div>
