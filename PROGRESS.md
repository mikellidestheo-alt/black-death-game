# Progress

What is done, what is next, anything blocked.

## Done
- **The whole game:** title, six chapters, thirty candles, ending, credits, chapter list, settings, saved progress.
- **All models:** flea, 17 people, dog, rat, toad, chicken, and all props.
- **Overlay:** vellum, oak and wax (`src/styles/`), with parchment tags tied to brass rings in the scene.
- **Offline play:** after one visit the built game opens and plays with no internet.
- **Speed, graphics and engagement pass (28 December 2026):** new effects chain, painted textures, wind, grass, corn, trees, sky and reflections; eight hidden finds, two guesses before reveals, flea hops at night in Chapters 2 and 3, scores for each chapter.
- **Changes from Theo's playtest (28 December 2026):** tap-to-land hopping, a real scratching game, the sailor's rope, a step-by-step trail in Chapter 2, answer and hop signs, speech that floats beside the speaker in every chapter, darker music in Chapter 3.
- **Tests:** 38 rule tests; `tools/shots/scratch.mjs` for the hopping and scratching; `tools/shots/bench.mjs` for speed; a scripted player (`tools/shots/play.mjs`) and a checker for menus, settings and offline play (`tools/shots/extras.mjs`).

## Theo to do
- Play it on a real iPad, an Android phone and a school computer. Everything so far was tested in desktop Chrome at those sizes, not on the devices, and not in Safari.
- Listen to the music joins and the sound effects. No person has heard them yet.
- Say which tools made the 49 pictures and 3 tracks, and that their terms allow commercial use (`CREDITS.md`).
- Connect the Cloudflare Worker `black-death` to this repo (build command `npm run build`, output `dist`) before making the repo private, because the test link stops working then.

## Next
- Fixes from Theo's testing, then the website steps in `BUILD_PLAN.md` section 11, then the worksheets.
