# miranda-k.github.io

Miranda Kong's personal site. A ceiling-hung claw arm writes the name in neon, then roams a table of projects; click one and the claw lifts it above a bottom sheet with a short preview and an "Open page" link. Built with three.js.

## Pages

- `index.html`: claw hero, About me, links to the other pages. The hidden `.sheet-src` blocks are the bottom-sheet previews, one per table object (`data-prop` matches the prop id in `src/claw.js`).
- `projects.html`: every project in full, one section each (`#brake`, `#yaw`, `#wake`, `#bridgenow`, `#magnet`, `#robotics`, `#hackathons`, `#more`).
- `experience.html`, `contact.html`.

## Editing

- **Project write-ups and photos:** `projects.html` (and the matching preview in `index.html`)
- **Scene (arm, table, props):** `src/claw.js`
- **Bottom sheet:** `src/panel.js`
- **Image viewer + project index:** `src/lightbox.js`, `src/pages.js`
- **Styles:** `home.css`

After changing anything in `src/`, rebuild the bundles and commit `js/`:

```sh
npm install
npm run build   # or: npm run watch
```

Preview locally with any static server, for example `python3 -m http.server`.
