# miranda-k.github.io

Miranda Kong's personal site. The top of the page is a 3D workshop built with three.js: every object in the room is a project, and clicking one flies the camera over and opens its write-up.

## Editing

- **Project text in the 3D panels:** `src/projects.js`
- **The 3D scene:** `src/main.js`. The `LOOK` object at the top sets the character's hair, skin and outfit colours.
- **The scrolling portfolio below:** `index.html` and `style.css`

After changing anything in `src/`, rebuild the bundle and commit `js/workshop.js`:

```sh
npm install
npm run build   # or: npm run watch
```

Preview locally with any static server, for example `python3 -m http.server`.
