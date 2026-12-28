# Decisions

One line per decision: date, what was decided, why.

- 2026-12-28: Three.js pinned to 0.187. Version 0.188 removed the ambient occlusion pass that the `3d-visual-polish` skill uses.
- 2026-12-28: Claude drives Blender by sending scripts straight to the official add-on's local port, because the connector's tools had not loaded. Theo agreed.
- 2026-12-28: The flea is built by script, from measurements taken off picture 01, not sculpted by hand. One code path makes the game model, the fine copy it is baked from, and every face, so changes are quick and repeatable.
- 2026-12-28: His skin is painted by the script. No pixels from the reference pictures are in his textures.
- 2026-12-28: The flea has his own small skeleton, not Rigify: he has six limbs and springs. The people will use one shared Rigify skeleton as planned.
- 2026-12-28: His feet belong to the ground and his thighs to his body, so the springs squash and stretch by themselves.
- 2026-12-28: The flea is about 17,100 triangles against a target of 15,000. The extra is in his face and hands. The whole test scene is about 35,000 with shadows.
- 2026-12-28: Only his head carries the faces, as a separate mesh, to keep the rest cheap.
- 2026-12-28: For the test he is 0.6 m tall in a normal room. Later flea scenes keep the room and shrink the camera.
- 2026-12-28: Fonts are Grenze Gotisch (title and church wall), IM Fell English (headings) and EB Garamond (text), bundled, not loaded from Google, so offline play works and no student data goes to Google. EB Garamond has Greek; the other two do not, so a Greek version needs another heading font.
- 2026-12-28: The hop goes the way you drag towards: left is left. Theo asked for this after the iPad test.
- 2026-12-28: The rat is a real rat on four legs, not the dressed one in picture 18 (Theo).
- 2026-12-28: The overlay was restyled at Theo's request: no pills, soft shadows or flat cards. Each material is painted on a layer behind the words, so torn edges never cut into text or focus rings. The flea speaks from dark oak, everyone else from vellum.
- 2026-12-28: "Next" is a wax seal with a pointing hand. Its spoken name for screen readers is still "Next", and tapping the scene also moves on.
- 2026-12-28: Tags that mark an exact place hang beside it on twine from a brass ring, so they do not cover the face or boil the player is looking at.
- 2026-12-28: The dodge in Chapter 1 gives more time after each miss, so nobody gets stuck.
- 2026-12-28: On upright phones the ledger runs across the top and the camera drops the scene to make room.
- 2026-12-28: The 3D effects were rewritten as one short chain (one sharp picture, half-size shading of corners, glow, one finishing pass) because the old chain took most of every frame.
- 2026-12-28: On a slow device the 3D picture gets softer before any effect is switched off. The words always stay sharp.
- 2026-12-28: Textures are painted once by `tools/textures/paint.mjs` and shipped as files, not drawn while the player waits.
- 2026-12-28: Each chapter's downloads are listed in `src/game/needs.ts`, and the next chapter downloads quietly while this one is played.
- 2026-12-28: Theo's four in-game pictures (45, 47, 48, 49) are kept at full size in `art/ingame/`. The game uses smaller WebP copies.
- 2026-12-28: Eight history finds are hidden in the scenes. They are optional, never count towards the truth score, and there are none in the pit.
- 2026-12-28: Before two reveals the player makes a guess (`hunch-cure`, `hunch-plan`). It counts as a truth, and the stamp waits until the flea has shown the answer. There are now 24 truths.
- 2026-12-28: In Chapter 3 the player hops to each cure as the flea instead of only tapping labels. The labels still work.
- 2026-12-28: The sailor has trousers and boots (Theo), not the bare feet of picture 17.
- 2026-12-28: Hopping is now "touch where you want to land" (Theo asked for clearer controls). Holding still shows the arc, and the ring sits under the finger. This replaces pulling back. One press of an arrow key hops that way.
- 2026-12-28: In Chapter 1 the sailor scratches two places at once and only the third is safe, so a careless hop is punished. There are four rounds, from 5 seconds down to 2.8. A miss gives 1.5 seconds more, and reduced motion gives 60% more.
- 2026-12-28: The sailor mends a rope whenever his hands are free.
- 2026-12-28: The Chapter 2 trail shows one person's meetings at a time, with the hops running towards them. The numbered bells and the key are gone, because children found them confusing. The flea then hops the whole trail forwards.
- 2026-12-28: Speech and questions float to empty background near the speaker (`src/rules/layout.ts`). They never move just to look better, only when somebody ends up behind them, so they are steady to read.
- 2026-12-28: A sign says "answer" or "hop" before the controls change, and every question carries a "Your answer" tab.
- 2026-12-28: Chapter 3 plays Theo's own vielle elegy slowed, lowered and muffled over a low held note made in code. There are still only three music files, and nothing was generated.
