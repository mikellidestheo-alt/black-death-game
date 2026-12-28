# Progress

What is done, what is next, anything blocked.

## Done
- **The whole game:** title, six chapters, thirty candles, ending, credits, chapter list, settings, saved progress.
- **All models:** flea, 17 people, dog, rat, toad, chicken, and all props.
- **Overlay:** vellum, oak and wax (`src/styles/`), with parchment tags tied to brass rings in the scene.
- **Offline play:** after one visit the built game opens and plays with no internet.
- **Speed, graphics and engagement pass (28 December 2026):** new effects chain, painted textures, wind, grass, corn, trees, sky and reflections; eight hidden finds, two guesses before reveals, flea hops at night in Chapters 2 and 3, scores for each chapter.
- **Changes from Theo's playtest (28 December 2026):** tap-to-land hopping, a real scratching game, the sailor's rope, a step-by-step trail in Chapter 2, answer and hop signs, speech that floats beside the speaker in every chapter, darker music in Chapter 3.
- **Opening film (28 December 2026):** nine Blender scenes, narrator, captions, skip, pause and mute. `tools/shots/film.mjs` checks it.
- **Resting hands (28 December 2026):** nobody holds empty hands out in front, in the game or the film. `tools/shots/lineup.mjs` draws everybody in any pose.
- **Sound effects (28 December 2026):** 18 recorded sounds (coughs, sneeze, animals, bell, spade, background). `tools/shots/sounds.mjs` checks them.
- **Worksheet pack (28 December 2026):** made and kept outside this repo, because it is a paid product and this repo is public.
- **Tests:** 40 rule tests; `tools/shots/scratch.mjs` for the hopping and scratching; `tools/shots/bench.mjs` for speed; a scripted player (`tools/shots/play.mjs`) and a checker for menus, settings and offline play (`tools/shots/extras.mjs`).
- **Its own address (28 December 2026):** the Cloudflare Worker `black-death` builds every push to `main` and serves https://blackdeath.historygamesroom.com. The museum has its portrait and About page (repo `history-games-room`).

## Theo to do
- Play it on a real iPad, an Android phone and a school computer. Everything so far was tested in desktop Chrome at those sizes, not on the devices, and not in Safari.
- Watch the opening film on the iPad and a phone: it has only been tested in desktop Chrome with video decoding in software.
- Watch the opening film with sound: no person has heard the narrator and music together yet.
- Listen to the music joins and the sound effects. No person has heard them yet.
- Say which tools made the 49 pictures and 3 tracks (`CREDITS.md`). Theo has confirmed the licences.
- The pack prints the test link. The game's own address now works, so change it in the pack before selling it.

## Next
- Fixes from Theo's testing, then the website steps in `BUILD_PLAN.md` section 11.
