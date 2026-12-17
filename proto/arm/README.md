# Claw arm hero (prototype)

A three.js scene: a robotic claw arm hangs from the upper left of the screen, laser-writes
"Miranda Kong" in neon on the glass of the screen, then roams a table of project objects.
Hovering an object makes the claw reach for it and shows a label.

- `src/claw.js`: the whole scene (renderer, arm IK, name tracing, props, hover labels).
- `template.html`: page shell (fonts, HUD, pendant, CSS). `/*BUNDLE*/` is replaced by the built JS.
- `build.sh`: `npm install` once at the repo root, then `./proto/arm/build.sh` writes `index.html`
  (one self-contained file; open it through any local server, e.g. `python3 -m http.server`).
- `src/pen-arm-old.js`: the earlier desk-arm version, kept for reference.

Key knobs in `src/claw.js`:
- `NAME`, `FONT`: the signature text and font (Google Font loaded in template.html).
- `C`: palette. `PANE`: size and position of the glass the name is written on.
- `S`, `L1`, `L2`, `HS`: shoulder position, link lengths, claw scale.
- `TABLE`, `PS`, and the `addProp(...)` calls: table size, prop scale, and each project's
  position, title and one-line description.
