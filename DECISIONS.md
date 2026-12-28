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
