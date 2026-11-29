# Typography Garden

A generative botanical typography studio built with **React 18**, **pure CSS**, **HTML5 Canvas 2D**, and **Framer Motion**.

---

## Features

- **Generative Botanical Typography**: As you type words in **Fraunces**, stems, thorns, leaves, tendrils, and flowers dynamically sprout, weave, and wrap around letter contours in real time.
- **31 Handcrafted Color Palettes + Customizer**: Includes *Rose noir*, *Paper*, *Midnight*, *Citrus*, *Moss*, *Botanical*, *Espresso*, *Matcha*, *Cobalt*, *Terracotta*, *Plum*, *Ice*, *Emerald*, *Bordeaux*, *Sakura*, and a live 5-color custom palette builder with shuffle.
- **21 Botanical Flower Varietals + Mixed**:
  - Rose, Sakura, Poppy, Gerbera Daisy, Chrysanthemum, Lily, Alstroemeria, Marigold, Petunia, Pansy, Sunflower, Hydrangea, Geranium, Daisy, Daffodil, Tulip, Dandelion, Carnation, Clover Flower, Lotus, Cosmos, and Mixed.
- **Interactive Gestures & Controls**:
  - **Typing**: Instant organic growth with spring physics.
  - **Backspace**: Natural withering decay animation.
  - **Space / Enter**: Cuts stems and starts flourishes or new lines.
  - **Click / Tap**: Spawns fluttering butterflies that perch on blooming flowers.
  - **Double-click / Double-tap**: Plants blooming flowers directly on the canvas.
  - **Settings & Collapsible Commands**: Toggle line boil, toggle butterflies, adjust stem density (`0.5×–1.6×`), regrow, or clear the garden.
- **Poster Studio & Export Suite**:
  - 4 Aspect Ratios: `1:1`, `4:5`, `9:16`, `16:9`
  - 7 Motion Presets: `Breathe`, `Grow & wither`, `Typed`, `Gust`, `Reach`, `Scatter`, `Visitor`
  - Play / Pause preview, Video Export (`MP4` / `WebM`), Animated GIF, PNG Frames (`.zip`), and single-frame `PNG` / `SVG` snapshots with export cancellation.

---

## Tech Stack

- **React 18** (Functional components, hooks, canvas lifecycle coordination)
- **Framer Motion** (Spring-physics mode toggle & toast transitions)
- **Vanilla CSS** (Glassmorphism, CSS variables, reduced-motion & responsive layouts)
- **HTML5 Canvas 2D** (Procedural botanical geometry, Bezier splines, boil jitter)
- **Vite** (Fast development server and optimized production bundling)

---

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Production build
- `npm test` — Run unit tests (`node --test`)
