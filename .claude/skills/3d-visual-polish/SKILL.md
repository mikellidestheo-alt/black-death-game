---
name: 3d-visual-polish
description: Use for every 3D game or app (Three.js, or Babylon.js if named). Adds the higher-quality look to the renderer from the start - tone mapping, MSAA, soft shadows, ambient occlusion, bloom, colour grade - with a quality switch for iPad, phone and PC. Also covers a lighter polish pass for 2D games.
---

# 3D visual polish

Theo wants every game to look better than flat-shaded boxes under a single light. This was
proven on Victorian Life (Three.js, Lambert materials, no assets beyond textures drawn in code):
the same scenes gained real shadows, contact darkening, glow and mood without new art.
Do this at the start of the project, not as a late extra, and keep it switchable.

## What to build

Copy `reference/Graphics.ts` (in this skill folder) to `src/core/Graphics.ts` and wire it in.
It is tested with Three.js 0.170 to 0.187 and strict TypeScript. It gives you:

- **Tone mapping** (ACES Filmic) with a per-level exposure, rendered through a half-float target
  with **4x MSAA** (so no jagged edges, even with `antialias: false`).
- **Soft shadows** from the sun, fitted to the scene automatically, plus one lamp shadow when a
  single strong point light lights a room.
- **Ambient occlusion** (GTAO) that darkens corners, floor edges and the undersides of props.
  This is the biggest single win for flat-shaded geometry.
- **Bloom** (threshold about 0.88 so only genuinely bright things glow).
- **Colour grade**: cool shadows, warm highlights, soft vignette, very light film grain.
- **Quality tiers**: `?fx=off` (the original renderer, for comparison and as a fallback),
  `?fx=low`, `?fx=high`. Default is `high` on desktop and iPad, `low` on phones and Android tablets.
  When no `?fx=` is given, `high` steps itself down to `low` if the first 150 frames are slow.

### Wiring it in

1. In the engine: `this.gfx = new Graphics(renderer, scene, camera)` right after creating the
   renderer. Replace the render call with `this.gfx.render(dt)`. Call
   `this.gfx.setSize(w, h, pixelRatio)` from the resize handler. Keep the renderer
   `autoClear = false`, and set `renderer.info.autoReset = false` if you read draw-call counts.
   Anything drawn after the main scene (screen-fade, transitions) can still call
   `renderer.render` after `gfx.render`.
2. After each level or room has finished loading (its lights and meshes exist), call
   `gfx.prepareScene(scene)` then `gfx.setMood('daylightInterior')` (or your own `Mood`).
3. Keep scene lights simple: one `AmbientLight` or `HemisphereLight`, one `DirectionalLight` as the
   sun, and a few `PointLight`s for lamps. `prepareScene` does the shadow set-up itself.
4. Add a `Mood` per level. The presets in `MOODS` are starting points: `nightInterior`,
   `daylightInterior`, `smokyAmber`, `coldStone` were tuned by eye; `outdoorDay` and `neutral`
   are starting points (Greekopolis and Roman Cyprus use their own bright daylight moods, exposure 1.0). Re-tune by looking at screenshots (below), not by guessing.

### Rules learned the hard way

- **Walls, floors and ceilings must not cast shadows**, or the sun cannot get into a room and the
  interior goes black. `prepareScene` skips meshes larger than 5.5 m, double-sided and
  transparent ones, and unlit ones. Build rooms from big shell meshes plus smaller props and
  this works. If a game has huge props that should cast, raise `SHELL_SIZE`.
- **Only one point-light shadow**, and only when exactly one strong lamp lights the area. Several
  point-light shadows will wreck iPad and phone frame rates.
- **Unlit materials** (`MeshBasicMaterial` with a texture: signs, plaques, clocks, portraits,
  blackboards) ignore the lights, so the higher exposure blows them out and bloom smears the
  words. `setMood` already scales these back. Never let text bloom. If a game needs glowing
  text on purpose, handle that one object separately.
- Three.js 0.186 has no `PCFSoftShadowMap` (it is removed); the code uses `PCFShadowMap`.
- ACES with high exposure can look too dark or washed out. If a level looks muddy, raise
  `exposure` first, then lower `vignette`, before touching anything else.
- Size: on Victorian Life this added about 14 KB gzip (424 to 438 KB). Not worth worrying about.
- **Bright, colourful palettes (child-friendly, Mediterranean): pass `toneMapping: THREE.NeutralToneMapping`.**
  ACES drains saturation (Greekopolis and Roman Cyprus looked washed out until switched). Keep exposure near 1.0.
  Use ACES only for dark, moody scenes.
- **Games that already manage their own shadows or quality level** (Greekopolis, Roman Cyprus): construct with
  `shadows: false`, and `governor: false` if the game has its own fps watchdog. Map the game's levels onto tiers
  and call `gfx.setTier()` from its quality-change hook. For several scenes (hub plus worlds, or town plus
  interiors) use `gfx.render(dt, scene, camera)` and `gfx.setMood(mood, scene)` on every scene change.
- **Pin automatic quality during screenshots.** Headless software rendering runs at about 1 fps, so any fps
  watchdog silently drops the level mid-shot and the "high" picture lacks shadows or AO. Add a debug switch that
  sets the game's auto-quality off (Greekopolis: `?shot` does it).
- **AO artifacts:** GTAO can show hatch stripes where two surfaces are coplanar (z-fighting at the open edge of a
  room: a wall band as long as the wall). Fix the geometry (make the trim 1-2 cm longer), not the AO settings.
- iPad detection: `/iPad/` or a Macintosh user agent with `maxTouchPoints > 1`. Make sure the game's own quality
  detection treats iPad as high too (it often sees "touch" and picks low).

## Babylon.js games

Do not port the Three file. Copy `reference/GraphicsBabylon.ts` (used in Medieval-Religious-Life, Babylon 9) to
`src/engine/Graphics.ts`. It uses `DefaultRenderingPipeline` (4x MSAA, ACES, bloom, vignette, grain, colour
curves) plus `SSAO2RenderingPipeline` on the high tier, the same `?fx=off|low|high` switch, the same iPad and
phone defaults and a slow-frame governor. Create it once the player camera exists
(`new Graphics(scene, camera)`), call `gfx.update(dt)` each frame, and call `gfx.setHour(hour)` (or change the
`GRADES` table to your own moods) when the look should change. Night and dusk scenes need a higher exposure than
Three.js ones (about 1.6) or they crush to black. If the game needs shadows, add a `ShadowGenerator` on the sun with
`usePercentageCloserFiltering`, and keep the rule that big shell meshes do not cast. Tuned by screenshot on one game
only: re-tune per game.

## Make the models themselves better

Post-processing helps most when the geometry and materials are consistent:

- Pick **one palette and one texture size** and recolour imported assets to match. Mixed packs
  are what make games look cheap.
- Prefer **stylised low-poly** over realism. It ages well and runs on iPads.
- If Blender is connected (Claude's Blender connector or BlenderMCP, on a PC), build or tweak
  assets there, **bake lighting and ambient occlusion into the textures**, and export GLB with
  Draco compression and textures of 1024 px or less. Log every external asset in `CREDITS.md`.

## Check it by looking

Before saying the visuals are done:

1. Build, serve with `vite preview`, and take screenshots with Playwright using
   `/usr/bin/google-chrome` and the flags `--use-gl=angle --use-angle=swiftshader
   --enable-unsafe-swiftshader --ignore-gpu-blocklist --no-sandbox`. Expose a debug hook such as
   `window.__game` behind `?debug` so a script can load a level and move the camera.
2. Hide HUD and menus with CSS for clean frames (`body > *:not(#app){display:none !important}`).
3. Take each level twice, `?fx=off` and `?fx=high`, from at least two camera positions, and
   compare side by side. Look for: black faces that should be brown or grey, text that glows,
   interiors that went dark, shadow acne (striping on surfaces), halos around beams.
4. Check the browser console for errors, and that `?fx=low` also runs.
5. Software rendering cannot judge frame rate. Tell Theo to test on a real iPad and offer
   `?fx=low` if it feels slow.

## Pure-black surfaces

Never use pure black (`0x000000`, `0x030303`) for doors, counters, furniture or "dark" walls.
Use a dark brown or grey with a texture so shadows and occlusion have something to modulate.
Pure black reads as a hole in the scene.

## 2D games

No post-processing needed. Do the lighter version of the same idea:

- Layered soft shadows (`box-shadow` or SVG filters) so cards, tokens and buttons sit above the page.
- One consistent palette and a subtle paper or vignette texture in the background.
- A gentle animation on important changes (a short ease-in, a soft glow on correct answers).
- Use the `frontend-design` and `ui-ux-pro-max` skills for layout, type and colour.
