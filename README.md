# miranda-k.github.io

Miranda Kong's personal site. A ceiling-hung claw arm writes the name in neon, then roams a table of projects; click one and the claw picks it up while a panel opens with the write-up and photos. Built with three.js. Below the hero, the same content is a plain readable page.

## Editing

- **Text, projects, experience, photos:** `index.html` (the panels clone these sections)
- **Scene (arm, table, props):** `src/claw.js`
- **Side panel:** `src/panel.js`
- **Image viewer:** `src/lightbox.js`
- **Styles:** `home.css`

After changing anything in `src/`, rebuild the bundle and commit `js/claw.js`:

```sh
npm install
npm run build   # or: npm run watch
```

Preview locally with any static server, for example `python3 -m http.server`.
