---
name: asset-and-mechanic-scout
description: At the start of any new game or educational app, find the best open assets (art, 3D, audio, fonts) and open-source examples of the mechanics it needs, check licences, and log them in CREDITS.md.
---

# Asset and mechanic scout

Use this at the start of every new game or app project, and again whenever a new
feature needs art, models, sound or a game mechanic the project does not have yet.
The owner is Theo, a secondary teacher in Cyprus. He builds browser games and apps for
his students, shares some free with other teachers, and sells some on Tes. He often
works from his phone, so keep everything he has to read short.

The goal: he should never have to trawl through asset sites or GitHub himself. You do
the search, he approves a short plan, you bring everything into the repo and record it.

## Step 1. Read the brief and the repo

Work out, from his prompt and any `CLAUDE.md`, `README.md` or `DECISIONS.md` in the repo:

- **2D or 3D, and the engine.** He always says whether a game is 2D or 3D. His defaults:
  3D = Three.js (Babylon.js if he names it); 2D = plain HTML/CSS/JS with SVG for text,
  choice and map games, Canvas or Phaser for animation-heavy ones. Usual tooling is
  Vite + TypeScript, Vitest, hosting on Cloudflare Pages. Follow the repo if it differs.
- **Platforms.** Must work on PC, iPad and Android (touch and keyboard), so prefer
  low-poly models, small textures and short compressed audio.
- **The mechanics it needs.** Name them plainly, for example: branching decisions with
  consequences, quiz battle, timed recall, drag-and-drop sorting, map conquest, resource
  management, dialogue tree, inventory, third-person walking, top-down movement,
  city or castle building, turn-based combat, spaced repetition, speech check.
- **The assets it needs.** 3D models, 2D sprites/tiles, UI kit, icons, textures,
  skyboxes/HDRIs, sound effects, music, fonts.
- **Commercial or not.** Ask in one line if the prompt does not say: "Free use only,
  or might you sell this on Tes?" If he is not there to answer, assume it may be sold.

## Step 2. Check the trusted shortlist first

These have been checked and fit his stack. Use them before searching widely.

**Assets (all CC0 unless marked: free for commercial use, no credit required)**

| Source | Good for |
| --- | --- |
| Kenney (kenney.nl) | 2D sprites, tiles, UI packs, icons, 3D kits, sound effects, fonts |
| Quaternius (quaternius.com) | Low-poly 3D: buildings, characters (rigged), nature, vehicles, props. Already used in Greekopolis |
| Poly Haven (polyhaven.com) | Textures, HDRI skies, realistic 3D models |
| ambientCG (ambientcg.com) | Textures, HDRIs, materials |
| OpenGameArt (opengameart.org) | Everything; licence varies per item, so filter to CC0 and read each page |
| itch.io asset pages tagged CC0 | Themed packs; read each page's licence line |
| Poly Pizza (poly.pizza) | Quick low-poly props; mostly **CC BY**, so credit the creator |
| Google Fonts / Fontsource | Fonts under the SIL Open Font Licence (fine to bundle and sell) |

**Mechanics (working open-source code to learn from, then rebuild in his stack)**

| Source | Licence | Good for |
| --- | --- | --- |
| godotengine/godot-demo-projects | MIT | Almost every 2D and 3D mechanic; many demos play in the browser. GDScript, so port the idea, not the code |
| KenneyNL starter kits (City Builder, 3D Platformer, FPS, Basic Scene) | check each repo's LICENSE | Complete small games with Kenney art; good for building, platforming, movement |
| three.js examples (threejs.org/examples, in mrdoob/three.js) | MIT | Cameras, controls, physics, loaders, effects for Three.js |
| Babylon.js Playground and Symbitic/awesome-babylonjs | Apache-2.0 for the engine; samples vary | Babylon.js mechanics and full sample games |
| Phaser examples (phaser.io/examples) | MIT | 2D arcade, tile maps, drag and drop, tweens |
| michelpereira/awesome-open-source-games, Trilarion/opensourcegames, bobeff/open-source-games | lists (each game has its own licence) | Finding a whole open game that already does the mechanic |


**His own repos come first (github.com/mikellidestheo-alt).** If one of these already does the
mechanic, reuse or adapt it before looking anywhere else. Read the repo's README and CLAUDE.md first.

| Mechanic | His repo (stack) |
| --- | --- |
| Historical decisions with consequences and meters | Rising-Sun-Game (plain HTML, all text in one data block), Perestroika-and-Glasnost (React Three Fiber, 5 decisions, 4 indicators), William-Conquers-England (Three.js, Bayeux-style map) |
| Turn-based management with quotas and mini-games | Plan-Fulfilled (plain HTML + Three.js backdrop) |
| Lobbying factions and winning arguments | the-leadership-struggle-1924-1929 (plain HTML, offline) |
| Choose the best advice to a dilemma | Religious-Studies-Game (pixel art) |
| Personality quiz with results | It-s-all-politics (plain HTML, full credits file) |
| Pin cards and link them with string | Synoptic-Links (Vite, iPad-first) |
| Story cutscenes with captions, music and skip | William-Conquers-England (`src/cutscene/`) |
| Walkable 3D town, missions, NPC dialogue | Greekopolis (Three.js) |
| Speech checking, scoring, pre-generated voices | Greek-vocabulary-family (speech matching), Greekopolis (TTS pipeline) |
| Day-in-the-life 3D tasks with procedural art and sound | Medieval-Religious-Life (Babylon.js), Victorian-Life (Three.js) |
| Tap-to-locate 3D map | Treaties-Map-game (Three.js) |
| Point-and-click adventure with AI-art pipeline and music loops | Primary-5-Science-Quest (Phaser; `tools/process_art.py`, `tools/make_loops.py`) |
| Revision game for younger children | P4-Maths-Revision (Three.js) |
| Open-world flying and spellcasting | flying-tapestries-of-arabia (Three.js, Android) |
| Dungeon-building strategy with waves of heroes | Dungeon-master (studied from OpenKeeper, GPL, so rewritten from scratch) |
| Talking avatar answering students live | Socrates, Catholic-Guide (layered face art, TTS) |
| Scenario training app | Hold-the-room (React) |
| No-build classroom game, word search | Feudal-System, Word-search- |
| Offline zip packaging, Cloudflare deploy workflow | Greekopolis, Medieval-Religious-Life (`tools/package-offline.mjs`, `.github/workflows/deploy.yml`) |

## Step 3. Search for anything the shortlist does not cover

Search the web and GitHub for each missing item separately (one search per mechanic or
asset type). Good queries: "<mechanic> open source javascript game github",
"<asset> CC0 low poly", "<asset> CC0 sound effect". Prefer repos that are maintained,
have a clear LICENSE file, and run in a browser.

## Step 4. Licence rules (apply strictly)

- **Use freely:** CC0, public domain, MIT, Apache-2.0, BSD, zlib, SIL OFL (fonts).
- **Use with credit:** CC BY 3.0/4.0. Write the exact credit line into CREDITS.md and
  into the game's own credits screen.
- **Free-use projects only, and mark NC in CREDITS.md:** CC BY-NC. Never in anything
  that might be sold on Tes.
- **Do not use:** CC BY-SA or GPL/LGPL/AGPL code or assets copied into the project (they
  can force the whole game under the same licence), CC BY-ND if you need to change it,
  anything with no stated licence, "free for personal use", rips from commercial games,
  YouTube or other uploads whose licence is not stated, AI-scraped asset dumps.
- **Mechanics:** reading GPL or unlicensed code to understand how something works is
  fine; then write your own version from scratch. Only copy code that is MIT, Apache,
  BSD, zlib or CC0, and keep its copyright notice.
- A repo's code licence often does not cover its art or audio. Check both.
- Never trust a mirror or re-upload; download from the original creator's page.
- If in doubt, leave it out and say so in the plan.
- **AI-generated art or music** (he often makes art and music with Gemini or similar, from
  prompts kept in the repo): record the tool, the date and the prompt file under "Made for
  this project", and note that the tool's terms apply. Flag it for him to confirm those
  terms before anything is sold.
- **Historical images** (portraits, paintings, the Bayeux Tapestry, old photos): the
  artwork may be public domain, but record the exact file page it came from (for example
  its Wikimedia Commons page) and that page's licence. Don't leave the source blank.

Also consider making it in code. His games already generate many models, sounds and
UI art procedurally, which avoids licence questions entirely. Offer that where it would
look as good.

## Step 5. Show a short plan and wait for approval

Before downloading or writing game code, send one compact message he can read on a
phone. One line per item, best pick first, with an alternative where useful:

```
Mechanics
- Branching choices with consequences: rebuild from Rising-Sun-Game (yours)
- Drag-and-drop sorting: Phaser drag example (MIT), rebuilt in plain JS

Assets
- Medieval buildings: Quaternius Medieval Village pack (CC0)
- UI buttons and panels: Kenney UI Pack (CC0)
- Footstep and bell sounds: Kenney Impact Sounds (CC0)
- Music: none found that is clearly CC0 and fits. Option: you supply a track, or I make ambient music in code

Flags
- None / or e.g. "Poly Pizza tree needs a credit line (CC BY)"
```

If he is not around to approve, proceed with the plan and say at the top of the work
which picks you made.

## Step 6. Bring it in

- Put assets under `public/` in clear folders (`public/models/<pack>/`,
  `public/audio/sfx/`, `public/audio/music/`, `public/textures/`, `public/ui/`), and copy
  each pack's own licence file next to it, as Greekopolis does.
- Keep only the files actually used; prune the rest. Compress for phones (glTF/GLB for
  3D, WebP or PNG for 2D, MP3 or OGG for audio).
- Normalise style so mixed packs look like one game (shared palette, consistent scale
  and shading).
- For mechanics, write your own implementation in the project's stack and add a comment
  naming the source it was based on.

## Step 7. Record everything in CREDITS.md

Create or update `CREDITS.md` at the repo root, in the same style as his existing ones:

1. A one-paragraph **licence policy** line: free use only or may be sold on Tes.
2. A **summary table**: What | Source | Licence.
3. A **detail table per source**: Pack or file | URL | Licence | How confirmed
   (licence file in pack / site FAQ / repo LICENSE, with the date checked) | Used for.
4. A **Mechanics** section: each mechanic, the open project it was learned from, its
   licence, and whether code was copied (with notice kept) or rewritten.
5. **Made for this project:** what was generated in code or supplied by Theo.
6. **Needs checking:** anything whose licence is unclear, in bold, with what Theo should
   do. Do not ship these in anything for sale.

If the game has a credits or about screen, include every CC BY credit line there too.

## Step 8. Report back

End with three or four short lines: what was added, any credit lines he must keep, and
any item flagged for him to check. Do not list every file.
