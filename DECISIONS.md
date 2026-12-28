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
- 2026-12-28: Fonts are Grenze Gotisch (headings) and Alegreya Sans (text), bundled. Alegreya Sans has Greek; Grenze Gotisch does not, so a Greek version needs another heading font.
