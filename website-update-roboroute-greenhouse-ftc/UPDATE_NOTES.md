# Update: RoboRoute, smart greenhouse, FTC 21908

Built on your current main (commit 5b6369e). Copy these files over your repo, check it locally, then commit.

## Files
- projects.html (replace)
- index.html (replace; only the Competitive Robotics bottom-sheet text changed)
- img/ (9 new images; nothing existing is removed or renamed)

## What changed
- New project section "RoboRoute" (from your ICS4U reflection and slides): A* search, Swing GUI, floor-plan parsing, project lead. 3 images: GUI route, room tooltip, prototype robot.
- New project section "Smart greenhouse" (from the TDJ4M design journal, Nov 2024, Arduino): scale design, frame build, soldering and circuit, debugging. 3 images: finished greenhouse, electronics, Fritzing diagram.
- Both are in the side index after MagNet, and their one-line entries under "More builds" were removed, since they now have full sections.
- Competitive Robotics: new "FTC 21908, Power Play 2022-23" block (team lead, lead builder, driver, won Ontario provincials) with 3 photos; the timeline line now reads "2022-23 · FTC 21908" instead of "Competed at provincials"; intro and the home-page sheet mention it.
- No JS or CSS changes, so you don't need to rebuild. (Running npm run build is still fine.)

## Check before committing
- The old "More builds" greenhouse line said Raspberry Pi · Python · KiCad · Jan 2026 (servo vents, pump, UV lights, KiCad PCB). The journal only describes the Arduino build from Nov 2024, so the new section follows the journal. If there was a later Pi/KiCad version, add it back as a second paragraph.
