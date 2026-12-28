# CLAUDE.md: standing rules for this project

Read this file, `PROGRESS.md` and `DECISIONS.md` before doing anything. These rules come from
the project owner (Theo, a teacher in Cyprus) and apply to every session and every model.
Replace the "What this is" section with the real brief once the project starts.

## What this is
**Black Death: Blame the Flea** is a free 3D browser game about the Black Death for ages 11 to 14 (KS3), set in an
invented Dorset village, 1348 to 1350. It lasts about 40 minutes in six chapters. By day the player is a villager who
tries what people believed; by night the player is the flea, who shows what really happened. The game is free and its
worksheets are sold, so every asset must allow commercial use. Main device: current iPad Air, landscape.

**`BUILD_PLAN.md` is the approved brief. Follow it phase by phase and stop at every STOP.** Never ship anything from
`art/reference/`. Theo's own folder, `~/Claude/Black Death: Blame the Flea/`, is read-only.

### Working in this repo
- `npm run dev` to work, `npm test`, `npm run build`, `npm run ipad` to serve the built game to an iPad on the same Wi-Fi.
- `/models.html` is the model viewer. `?fx=off|low|high`, `?time=day|night`, `?debug` (exposes `window.__game`), `?shot` (pins quality).
- Blender: `python3 tools/blender_run.py <script.py>` sends a script to the open Blender (add-on on port 9876). Blender is a
  Flatpak, so its `/tmp` is not ours: write files inside this repo.
- Flea: `tools/blender/flea.py` (shape and faces), `flea_stage.py` (paint, studio), `flea_bake.py`, `flea_rig.py`, `flea_export.py`,
  then `npm run model:flea`. `BUILD_FLEA.py` runs the lot.
- Textures: `node tools/textures/paint.mjs` paints `src/scene/surfaces/`. What each chapter downloads: `src/game/needs.ts`. Hidden finds: `src/rules/finds.ts`.
- Speed: `node tools/shots/bench.mjs http://localhost:4173` (run it on its own; other work on the laptop spoils the figures). `node tools/export/look.mjs` lists what is inside a model.
- Other models: `CAST.py` (people), `BEAST.py` (animals), `PROPS.py`, all in `tools/blender/`.
- Chapters are scripts in `src/chapters/`, told through `src/ui/Director.ts`. All student-facing words are in `src/i18n/en.json`. Rules and right answers are in `src/rules/`.
- Speech and questions place themselves (`src/rules/layout.ts`, `World.seen()`). Pass the speaker's `Actor`, or a point, to `dir.say` so the box can sit beside it. `play.mjs` reports any box that covers a face.
- Poses: `src/scene/Actor.ts`. Resting hands are fitted for each person by `tools/film/hands.py` into `src/scene/hands.json`: run it again for a new or changed person, and save `art/film/poses.json` again with `export.mjs` before rendering the film. Check with `tools/shots/lineup.mjs`.
- Opening film: `tools/film/`. `export.mjs` (needs `npm run dev`) saves the game's scenes, `film.py -- <shot> frames` renders a shot from `shots.py` in Blender, `title.mjs` draws the end title, `cut.py` joins it all into
  `public/film/` and writes the caption times. Words are in `en.json`. Frames and voice files stay in `art/film/`, which is not in the repo. Ask Theo before recording anything in ElevenLabs. Check with `tools/shots/film.mjs`.
- Sound effects: raw files in `art/sounds/` (not in the repo), `tools/sounds/cut.py` trims them into `public/sounds/`, `tools/sounds/check.py` looks for clicks. Loudness and the made-in-code versions are in `src/core/Sounds.ts`.
- Overlay styles are split up in `src/styles/`: change colours and fonts in `tokens.css`.
- Play tests, on a built game served on port 4173: `node tools/shots/play.mjs http://localhost:4173 <out> 1180x820 all quiet pace=5` plays it all and reports problems
  (also `wrong`, `keys`, `shots`, `fx=off`, `set=largeText:true`, or a chapter number). `tools/shots/extras.mjs` checks menus, settings and offline play.

## First thing in a new project
1. The `frontend-design` and `ui-ux-pro-max` skills are already in `.claude/skills/`. Use them for all UI work.
   For 3D games also use `3d-visual-polish` (see "Visual quality" below).
2. Run the `asset-and-mechanic-scout` skill (in `.claude/skills/`). It works out the mechanics and
   assets this project needs, finds the best open sources, checks licences, shows Theo a short
   plan, then brings everything in and records it in `CREDITS.md`.
   Run it again whenever a new feature needs art, models, sound or a new mechanic.

## Visual quality (every game)
Theo wants a higher-quality look in all future games, not flat boxes under one light.
- 3D: use the `3d-visual-polish` skill from the start of the project. It adds tone mapping, MSAA,
  soft shadows, ambient occlusion, bloom and a colour grade, with a `?fx=off|low|high` switch.
  Do not leave it until the end. Pure-black surfaces are not allowed (use a textured dark brown or
  grey), and text must never glow or wash out.
- 2D: use the lighter polish notes at the end of that skill.
- Always compare `?fx=off` and `?fx=high` screenshots before calling the visuals done.
- Theo's students use current iPad Air or newer, so iPad gets the full set by default; phones and
  Android tablets get the lighter set. Tell him to test on a real iPad.

## Stack defaults (follow the brief if it says otherwise)
- Theo always says whether a game is 2D or 3D.
- 3D: Three.js (Babylon.js only if named), Vite, TypeScript (strict), Vitest.
- 2D: plain HTML/CSS/JS with SVG for text, choice and map games; Canvas or Phaser for
  animation-heavy ones.
- Must work on PC, iPad and Android: touch and keyboard, phone-friendly performance.
- Phone layout, not just phone performance: games are often designed on iPad and look oversized on a phone.
  Sizes that scale with screen width (`vw`, `clamp(..vw..)`) come out at tablet size on a sideways phone, which is
  wide but only about 390px tall. Add a phone block from the start, e.g. `@media (max-height: 500px), (max-width: 600px)`,
  that shrinks captions, objective banners, dialogue boxes, fact cards and HUD buttons (keep tap targets at least 44px),
  and keep the bottom caption between the two touch sticks. Screenshot at 844x390 and 390x844 as well as iPad
  before calling the UI done. (Lesson from Victorian Life, 2026-12-19.)
- Hosting: a Cloudflare Worker named `black-death`, built from `main` (see the plan).
- No accounts, no backend, no analytics unless the brief asks. Progress in `localStorage`.

## Licensing
- Every external asset and every borrowed mechanic is logged in `CREDITS.md`.
- CC0, MIT, Apache-2.0, BSD and SIL OFL are fine. CC BY needs its credit line in `CREDITS.md`
  and on the in-game credits screen. Non-commercial (NC) only if the project will never be sold,
  and marked **NC**. No GPL/CC BY-SA copied in, nothing with an unclear licence.
- Write down in `CREDITS.md` whether this project is free use only or may be sold on Tes.

## Working agreement
- Work autonomously; record decisions in `DECISIONS.md` and progress in `PROGRESS.md`.
- Test yourself (`npm test`, `npm run build`) and check visuals with screenshots before saying
  something is done.
- Keep messages to Theo short; he often reads them on his phone.
