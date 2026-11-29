Typography Garden

A generative botanical typography studio built with React 18, vanilla CSS, HTML5 Canvas 2D, and Framer Motion. The application renders dynamic typography where stems, thorns, leaves and flowers grow around typed letters in real time.

Key capabilities include:
- Generative typography that reacts to typing, backspace, space, enter and double‑click actions.
- A set of 31 predefined color palettes plus a live custom palette editor.
- Over 20 flower variants with a mixed selection mode.
- Interactive UI controls for toggling butterflies, adjusting stem density, regrowing or clearing the garden.
- Poster mode with multiple aspect ratios and motion presets, supporting export to PNG, SVG, GIF and video formats.
- A reusable interactive hover button component that links to the developer's GitHub profile.

The project uses the following stack:
- React 18 for component architecture and state management.
- Framer Motion for spring‑physics animations and UI transitions.
- Vanilla CSS implementing glass‑morphism effects and responsive styling.
- HTML5 Canvas 2D for procedural drawing of botanical elements.
- Vite as the development server and build tool.

To run the project locally:
1. Install dependencies with `npm install`.
2. Start the development server using `npm run dev`.
3. Open http://localhost:5173 in a browser.

Available npm scripts:
- `npm run dev` – launch Vite development server.
- `npm run build` – create a production build.
- `npm test` – execute unit tests.

The repository includes a .gitignore, package.json, and all source files needed to push the project to GitHub. After committing the changes, simply add a remote and push the master branch.

License: MIT.