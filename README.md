# miranda-k.github.io

Miranda Kong's personal site, drawn as a set of engineering drawings. Each section is a "sheet": Miranda as a rotating 3D line drawing, then project parts that draw themselves in and assemble from exploded views as you scroll. Built with three.js and a small line-art renderer.

## Editing

- **Text, notes and sheets:** `index.html` (each numbered note's `data-anchor` / `data-part` points at a named point or part in the model)
- **Models:** `src/models.js` (Miranda, brake mount, yaw stack, wake-up arm)
- **Line-art renderer:** `src/engine.js`
- **Page behaviour:** `src/site.js`
- **Colours (blueprint and white paper):** the CSS variables at the top of `style.css`

After changing anything in `src/`, rebuild the bundle and commit `js/site.js`:

```sh
npm install
npm run build   # or: npm run watch
```

Preview locally with any static server, for example `python3 -m http.server`.
