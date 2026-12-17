# Prompt for Claude Code: finish the claw-arm portfolio site

Paste everything below the line into Claude Code, opened in a clone of `Miranda-K/Miranda-K.github.io`.

---

I'm Miranda Kong, a 1st-year Mechatronics Engineering student at the University of Waterloo, looking for a Summer 2027 co-op. This repo is my GitHub Pages portfolio. Please turn the claw-arm prototype into my real homepage.

**Where things are**
- Branch `claude/project-thread-t7mnrz`. Run `git fetch origin claude/project-thread-t7mnrz && git checkout claude/project-thread-t7mnrz`.
- `proto/arm/` is the prototype I want: `src/claw.js` (three.js scene), `template.html` (page shell), `build.sh` (bundles with esbuild and inlines into `index.html`). Read `proto/arm/README.md` first.
- The current root `index.html` is an older "blueprint drawing set" version of my portfolio. It already has all my real project write-ups, photos in `img/`, experience and awards. Use it as the source of content, not as the design.

**Look to keep**
- Plum background (#1b1326) with soft purple, pink and yellow glow blooms; neon pink (#ff2f8e) accents; glossy black machinery with brass gears.
- Fonts: Mrs Saint Delafield for my name (signature style), Jost with wide letter-spacing for text, DM Mono for the HUD numbers.
- The claw hangs from the top of the screen (no base), writes my name in neon on the "glass", then roams the table, which fills the bottom half of the screen.

**What to build**
1. Make the claw scene the top section of the root `index.html`, built from `src/` with a normal `npm run build` (put the scene source under `src/`, output to `js/`), instead of the inlined prototype.
2. Clicking a project object: the claw grabs it, lifts it toward the camera, and a side panel slides in with that project's write-up and photos, taken from the current `index.html` sections (Parking brake mount, Yaw stack redesign, Wake-Up Arm, BridgeNow, MagNet). Esc or a close button puts the object back.
3. Yarn ball opens an About panel (Waterloo Mechatronics, Midnight Sun solar car and WATurbine teams, interests: fashion, sustainability, vintage, skiing, crocheting). Film camera opens Contact (email and LinkedIn/GitHub from the current site).
4. The nav links (Projects, Experience, About, Contact) should work: Projects scrolls to or opens the table, Experience shows the experience/awards content from the current site.
5. Below the hero, keep a plain, readable list of projects and experience for recruiters and screen readers, styled to match.
6. Phone layout: make the name bigger, keep the table and objects tappable, and keep the teach-pendant panel from covering the buttons.
7. Respect `prefers-reduced-motion` (show the finished name and a still arm), and keep good performance on laptops (cap pixel ratio, pause rendering when the tab is hidden or the hero is off-screen).

**Rules**
- Never invent numbers or results. WATurbine FEA results are still pending, so say nothing about them.
- Keep my phone number off the site. Don't link the resume PDF (it contains the phone number).
- Don't use `bridgenow-architecture` images (they show an internal IP address).
- Commit to the branch above and keep PR #1 updated. Don't merge.

Show me screenshots (desktop and phone) after each major step.
