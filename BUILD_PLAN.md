# Black Death: Blame the Flea. Build plan for Claude Code

This is the approved brief from Theo, a history teacher in Cyprus. Copy the short version into the "What this is" section of `CLAUDE.md`, keep this file in the repo root, and follow it phase by phase.

The 49 pictures and 3 music tracks are finished. They are on Theo's laptop; see "Files already made". Do not generate more.

## 1. The game

- **Title:** Black Death: Blame the Flea (replaces the working title The Itch; keep it in one place so it can change)
- **What:** a free 3D browser game about the Black Death, set in an invented Dorset village in 1348 to 1350
- **Who:** ages 11 to 14, Key Stage 3
- **Length:** about 40 minutes, in six chapters; progress is saved after each
- **Idea:** by day the player is a villager who tries what people believed. By night the player is the flea, who shows what really happened.
- **Tone:** dark, disgusting and funny about the disease. Straight and respectful about the dead.
- **Sold or free:** the game is free and its worksheets are sold, so every asset must allow commercial use.

The player is the gravedigger's apprentice in chapters 2, 4, 5 and 6, the physician in chapter 3, and the flea in chapter 1 and at night. The flea narrates throughout, in on-screen text.

## 2. Rules that must not be broken

1. **No models from Knight Life or What Stays.** Everything is new. Those games may be read for engine lessons only (touch, saving, quality levels).
2. **Original characters only.** The standard of finish is that of today's popular stylised 3D games. No costume, face or character is copied from any of them.
3. **Three music tracks, no more.** Everything else is sound effects.
4. **The beaked plague doctor is always wrong for 1348.** He appears only as the impostor and on his own history card.
5. **The textbook is source material only.** Never commit the page photos. Never use its villagers, wording or pictures.
6. **Gross, not gory.** Glossy, swollen, ridiculous boils are fine. No open wounds, no child shown dying, no animal shown being hurt.
7. **No accounts, backend, analytics or trackers.** Progress lives in `localStorage`, wrapped in try/catch.

## 3. Stack

- New repo made from `game-starter-template`. Run its skills first: `asset-and-mechanic-scout`, `frontend-design`, `ui-ux-pro-max`, `3d-visual-polish`.
- Three.js, Vite, strict TypeScript, Vitest.
- Models are GLB files loaded with `GLTFLoader`, with Meshopt geometry and KTX2 textures. Host the decoders in the project, not on a CDN.
- Main device: current iPad Air, landscape. It must also work on PC, Android tablets and phones.
- GitHub: a private repo named `black-death-game`.
- Hosting: a Cloudflare Worker named `black-death`, built from `main`, at `blackdeath.historygamesroom.com`. Theo connects it. The name in `wrangler.jsonc` must match the Worker.
- All text in `src/i18n/en.json`, so a Greek version can be added without touching code.

### Folders

```
art/blender/          .blend source files, one per model (use Git LFS)
art/reference/        pictures 01 to 44, for modelling only, never shipped
public/models/        exported .glb files
public/images/        pictures 45 to 49, the only ones shipped
public/music/         village-day.mp3, flea-night.mp3, the-pit.mp3
src/chapters/         one file per chapter
src/rules/            scoring and history data, no 3D code, fully tested
src/i18n/en.json
tools/                export, compression and screenshot scripts
```

## Files already made

Everything is in this folder on Theo's laptop:

`/home/theo/Claude/Black Death: Blame the Flea/`

| What | Where |
| --- | --- |
| 44 pictures | `Concept Art for Blender /concept art for blender.zip` (the folder name ends with a space) |
| 5 pictures | `In-game Art/Art for use in game.zip` |
| 3 tracks | `Music/` |

**Work from a different folder.** Make the repo at `/home/theo/Claude/black-death-game`. The colon in "Black Death: Blame the Flea" breaks npm and can break git. Treat Theo's folder as read-only: copy from it, never rename, move or delete anything in it. Always put its paths in quotes.

**Sort by this list, not by zip.** Some pictures are in the other zip from the one the plan expects, for example the title picture is with the Blender art. Unpack both to a temporary folder, match each file by the eight characters at the end of its name, and copy it under its new name.

- 01 to 44 go to `art/reference/`: for modelling, never shipped
- 45 to 49 go to `public/images/`: shown in the game

```
52e47e89  01-flea-sheet.jpg
ef851de8  02-flea-faces.jpg
4e10ae6a  03-physician-sheet.jpg
c329991d  04-physician-faces.jpg
5b3c42f4  05-patient-stages.jpg
9a5dbd84  06-patient-cough.jpg
d691d173  07-patient-cold.jpg
cc2203ae  08-wise-woman-sheet.jpg
422a0e69  09-impostor-sheet.jpg
e9f9b668  10-apprentice-sheet.jpg
b118869b  11-villager-men.jpg
c124e30e  12-villager-women.jpg
bf6159fb  13-villager-heads.jpg
587104fe  14-villager-clothes.jpg
408f52b3  15-priest-sheet.jpg
8ede29c2  16-lord-sheet.jpg
57d4b7fd  17-sailor-sheet.jpg
464a4cdc  18-rat-sheet.jpg
c3e88f68  19-chicken-sheet.jpg
8475bd45  20-toad-sheet.jpg
e5b544aa  21-dog-cat-sheet.jpg
e92d66eb  22-boil-stages.jpg
44ebd84d  23-physician-kit.jpg
345f2def  24-cure-tray.jpg
b517d8d4  25-house-props.jpg
9016ee1f  26-market-props.jpg
886b1576  27-burial-props.jpg
264e5f0a  28-house-kit.jpg
43af59bf  29-church-sheet.jpg
39317a99  30-ship-sheet.jpg
2e8849df  31-ship-hold.jpg
261b556e  32-dorset-harbour.jpg
2101a973  33-village-day.jpg
a1df9e35  34-village-night.jpg
f935270d  35-market-day.jpg
65df8574  36-market-flea-sight.jpg
6d758b42  37-sickroom-day.jpg
aebaf35d  38-sickroom-night.jpg
618cd027  39-sickroom-flea-height.jpg
673c5c65  40-manor-chamber.jpg
babace6d  41-church-inside.jpg
1e63da8c  42-the-pit.jpg
8fc96f81  43-empty-field.jpg
bcc201f9  44-church-wall.jpg
c8c980e2  45-title-background.jpg
449e410f  46-share-picture.jpg
62999b43  47-card-beaked-doctor.jpg
367883f8  48-card-flagellants.jpg
b3462c32  49-card-cats-dogs.jpg
```

Check that all 49 are matched before going on.

### Music

| Theo's file | Copy to | Plays in | Notes |
| --- | --- | --- | --- |
| `Off-Kilter Market Dance.mp3` (2:00) | `public/music/village-day.mp3` | Daytime scenes | 0.8 s of silence at the end |
| `Smug Flea Theme.mp3` (1:58) | `public/music/flea-night.mp3` | Title, chapter 1, every night | 2.8 s of silence at the end |
| `Bare Vielle Elegy.mp3` (2:30) | `public/music/the-pit.mp3` | Chapter 5, church wall | About 2.4 s of silence at both ends |

All three measure about -14.5 LUFS and peak slightly above 0 dB, so turn them down to leave room for sound effects. Play them with Web Audio and set the loop points inside the silence. A plain audio tag leaves a gap. Listen to each join, and use a short crossfade if it is heard.

### Follow the pictures, except here

The pictures set the look. Where they disagree with this plan or with 1348, the plan wins.

- **22, boil stages:** the picture shows the boil on the flea's arm by mistake. Use the four boil shapes, sizes and colours, but put them on a human arm.
- **18, rat:** drawn standing up in clothes. Keep the face, ears and fur, but make a real rat on four legs with no clothes, like the sleeping rat in 39. Theo may choose the dressed version instead, so ask him at the first STOP.
- **05, patient:** he wears boots under his nightshirt. In bed he is barefoot.
- **10, 27, 42 and 43, spades:** the shapes are modern. Use a wooden spade with an iron edge and a plain straight handle.
- **23, physician's kit:** the wicker jug is not the urine flask. Use the round glass flask in 03. Swap the folding knife for a small fixed blade, here and in 24.
- **42, cart:** use the two-wheeled cart from 27, not the four-wheeled wagon.
- **31, 41 and 43:** small creatures appear in the background. Leave them out, apart from the real flea.
- **35, market:** leave out the chimneys.
- **41, church:** the four men are a good guide for the four voices in chapter 4.
- **45, title:** the picture is 1376 x 768, too soft for a full iPad screen. Build the title as a live 3D scene that copies it, and use the picture only while loading.
- **46, share picture:** fine for sharing. Do not copy its books and glassware into the village house.

## 4. Look

- Stylised but believable: simple exaggerated shapes, with real-looking cloth, skin, leather and metal.
- People are about five heads tall, with large hands, thick wrists and big boots. Each reads from the outline alone.
- Large eyes, strong brows, wide mouths. Fear and disgust must read on a phone.
- Warm candle against cold blue-green night. Give every character a bright edge so nobody is lost in the dark.
- No pure black surfaces. Text never glows or washes out.
- Night is a second lighting setup of the same room, not a second room. For flea scenes, keep the room and shrink the camera.

### Budgets (starting targets; measure on a real iPad and adjust)

| Thing | Target |
| --- | --- |
| Flea, physician | 15,000 triangles, one 2048 texture set |
| Other main characters | 12,000 triangles, one 1024 set |
| Background villagers | 8,000 triangles, shared textures |
| Everything in view | under 250,000 triangles, under 150 draw calls |
| First load | under 15 MB; each later chapter loads as it is needed |
| Speed | 60 frames a second on iPad Air, 30 on phones |

## 5. Blender work

Use Blender 5.2 LTS or newer, on Theo's laptop, through Blender MCP if it is connected. If it is not connected, stop and tell Theo how to connect it. Placeholder shapes are only for testing rules in phase 3; give them the final names and sizes.

For each character:

1. Load its picture from `art/reference/` as a background image. For sheets with three views, line up front, side and back.
2. Block out simple shapes, then check the outline in solid black against the picture.
3. Sculpt folds, cheeks, knuckles and boils. Stay under about 2 million faces; the laptop has no strong graphics card.
4. Retopologise to the budget, with extra loops at elbows, knees, mouth and eyes.
5. Bake normals and occlusion, then paint colour and roughness.
6. Rig with Rigify and export only the deform bones. All people share one skeleton.
7. Add shape keys: `blink`, `fear`, `disgust`, `cough`, `smug`, `talk`.
8. Animate `idle`, `walk`, `talk`, `cough`, `recoil`, plus any special action.
9. Export with `tools/export`, compress, and check it in a `/models.html` viewer page.

Boils, rash and sweat on patients are separate meshes or masks that the game fades in by stage. They are not new characters.

### Models, in order

1. Flea
2. Physician
3. Sickroom: bed, straw, hearth, shutters, stool, candle
4. Patient, with stages of illness
5. Wise woman
6. Rat
7. Chicken, and toad (fresh and dried)
8. Beaked impostor, on the physician's body
9. Villager set: two bodies, six heads, mix-and-match clothes
10. Apprentice, priest, lord and sailor, on the villager bodies
11. Village: house kit, church, market stalls, well
12. Ship, cart and pit

## 6. Chapters

Scenes are staged with a guided camera. The player taps, drags and holds things in the scene; there is no free walking. Flea scenes add one control: drag back and let go to hop.

### Chapter 1: The Ship

- Play as the flea. Hop from cloth bale to rat to sailor, dodging a scratching hand.
- Each landing moves the ship along the route: trade routes from Asia, Sicily, Marseille, Gascony, Dorset.
- Dates: Sicily and Marseille by the end of 1347; southern England in June 1348.
- The map is drawn in code from real coordinates, never from a generated picture.
- Students learn how the plague travelled with goods, ships, animals and people.

### Chapter 2: Market Day

- **Day:** four errands: buy bread, shake hands on a bargain, share a cup, stroke the dog. Nothing seems wrong.
- **Night:** the same market in flea sight. Glowing trails join the people who touched. Tap them in order to find the first carrier.
- Students learn why crowded, dirty places helped it spread, and that nobody at the time could see this.

### Chapter 3: The Doctor's Visit (about ten minutes, the centrepiece)

The lord sends for a physician when his own household falls ill, then orders him to see a village family too. The wise woman is already at the bedside and disagrees with him.

1. **At the door:** take the fee, then hold herbs to your nose.
2. **Examine:** touch the forehead, take the pulse, lift the arm, check the skin, smell the breath, hold the urine flask to the candle. Each sign found goes on a chart, and students put the signs in order.
3. **Diagnose** three patients:
   - Bubonic: fever and aches, then boils in armpit, groin or neck, then a red and black rash
   - Pneumonic: fever, coughing blood, foul breath, no boils (show a spotted cloth, nothing more)
   - A bad cold: runny nose, no fever, no boils
4. **Explain:** choose a cause from God's anger, the planets, bad air, poison in the body, or catching it from others.
5. **The impostor:** a beaked doctor knocks and offers to take over. Students pick the reason he cannot be real. The flea: "Nice beak. You're three hundred years early."
6. **Treat:** choose from the tray.
7. **That night:** the flea walks the room and shows what each cure did.

| Cure | Fits which belief | 1348 mark | Did it help? | Flea's verdict |
| --- | --- | --- | --- | --- |
| Fires and sweet herbs | Bad air, planets | 1 | 0 | Smells lovely. I'm still here. |
| Prayer | God's anger | 1 | 0 | Kind, but I can't hear you. |
| Bloodletting | Planets, poison | 1 | -1 | You've made him weaker. Thank you! |
| Live chicken on the boil | Poison | 1 | 0 | A new animal to live on! |
| Dried toad on the boil | Poison | 1 | 0 | The toad did nothing. Poor toad. |
| Lancing the boil | Poison | 1 | 0 | Painful, messy and risky. |
| Vinegar and mercury | Poison | 1 | -1 | Mercury is a poison. |
| Keep everyone away | Catching it | 1 | 1 | Now that one worries me. |

The 1348 mark is given only when the cure fits the cause the student chose. The two marks are always shown apart: "Would a doctor in 1348 agree?" and "Did it help?" Full marks on the first and none on the second is a normal result, and the game says why: people were frightened and reasoning carefully from wrong ideas.

### Chapter 4: Who's to Blame?

- Four voices in the church: God's anger, the planets, bad air, catching it from others.
- For each, students open a card saying who is speaking, when, and why they might think so. They then rate how useful the voice is to a historian.
- They choose two things for the village to do from: pray and march, light fires, clean the street, shut the doors, leave.
- **Night:** the flea shows the result of each choice.
- Rewrite all source material in new words. Name the real people behind the ideas on the card: Robert Hathbrand of Canterbury, the Paris medical faculty, Jean de Venette.

### Chapter 5: The Pit

- Dig before dark while the cart keeps coming. Hold to dig, choose when to stop.
- Too shallow and animals open the grave at night. Show disturbed earth and paw prints only.
- The apprentice has no gloves. A card explains that burying the dead also spread the disease.
- The flea makes no jokes. The only music is The Pit.

### Chapter 6: The Empty Field

- It is 1350. Bring in the harvest with too few hands, and see most of it rot.
- Bargain with the lord for better wages. He needs you now, so you can push.
- Then the king's law arrives: wages must go back to what they were before the plague. A card links this anger to the Peasants' Revolt of 1381.
- Sort consequences into short term and long term.
- Last, scratch your own line on the church wall, built from words the player chooses. A card tells the true story of the plague writing at Ashwell, Hertfordshire.

### The candles

Thirty candles stand in the village windows, one for each villager. Ten go out by the end, whatever the player does. Choices change who and when, never how many. The score is how much truth the player worked out, not how many were saved. Say this plainly at the end.

## 7. History cards

Short, one idea each, and shown right after the thing they explain.

- **Beaked doctors:** first described in the mid-1600s, about three centuries later.
- **Rats:** historians still argue. One modelling study found human fleas and lice fitted seven of nine outbreaks best.
- **How many died:** often given as a third of Britain; some estimates for England are 40 to 60 per cent.
- **The toad:** dried toad is linked to Paracelsus, who lived in the 1500s, so it may be later than 1348.
- **Physicians:** most villagers never saw one. They went to a wise woman, a priest or a barber.
- **Flagellants:** who they were and why they did it. Card only.
- **Cats and dogs:** people killed them, though the fleas were the problem. Card only.
- **The name:** people then spoke of the pestilence or the great mortality. "Black Death" came later.

Before writing the final cards, check each against a museum, university or archive page and log it in `CREDITS.md`. If a claim cannot be confirmed, soften it or leave it out.

## 8. Interface

- Labels sit on things in the scene. Settings sit in one corner.
- No long text before the first action in any chapter. Never two cards in a row.
- Tap targets at least 44 px. Add phone rules from the start: `@media (max-height: 500px), (max-width: 600px)`.
- Settings: music, sounds, text size, reduced motion, graphics (Automatic, Low, Medium, High), and a "Less gross" switch that hides boils and rash and uses drawn symbols on the chart.
- Never use colour alone to show meaning; flea-sight trails also have patterns.
- Works by keyboard as well as touch.

## 9. Sound

- Music: `village-day` for daytime scenes, `flea-night` for the title, chapter 1 and every night, `the-pit` for chapter 5 and the church wall. Crossfade over 1.5 seconds.
- Effects from CC0 sources or made in code: cough, sneeze, squelch, bell, rat, chicken, fire, wind, spade, scratch, flea hop.
- No recorded voices. (Changed by Theo, 28 December 2026: the opening film has a narrator.)

## 10. Phases

Stop at the end of every phase marked **STOP**, send Theo screenshots and a link, and wait for his yes.

1. **Set up.** Repo, skills, `CLAUDE.md`, empty room with full lighting, quality levels, model viewer, automatic build.
2. **Flea.** Model, rig, animate, export, and let him hop about in the empty room. **STOP:** Theo tests on a real iPad. Fix the look and speed now, because everything later copies it.
3. **The Doctor's Visit, playable.** All its rules and tests with placeholder models.
4. **The Doctor's Visit, finished.** Physician, sickroom, patient, wise woman, chicken, toad, impostor, night scene, sounds. **STOP:** Theo plays it with a class.
5. **Chapters 1 and 2.** **STOP.**
6. **Chapters 4, 5 and 6.** **STOP.**
7. **Whole game.** Title screen, candles, ending, offline play, phone layouts, card fact-check.
8. **Release.** Credits screen, then section 11. Worksheets are a separate job.

Work on a branch and merge to `main` only after Theo's yes, because `main` goes live.

## 11. Website and Google

Do this only when the game is live and Theo has approved it. Follow the `CLAUDE.md` in the `history-games-room` repo; it wins if anything here differs.

### In the game's own page (`index.html`)

- Title: `Black Death: Blame the Flea | Free KS3 history game`
- Description: `Free 3D Black Death game for ages 11–14 (KS3). Play the doctor, spot the symptoms, try the cures of 1348, then let the flea show you what really happened.`
- Canonical link and share tags pointing to `https://blackdeath.historygamesroom.com/`, with picture 46 as the share picture (1200 x 630 crop).
- A real heading and two or three sentences about the game in the HTML itself, shown while it loads. Google reads little from a 3D canvas.
- A `robots.txt` that allows everything. Never leave a `noindex` tag in the public build.

### In the `history-games-room` repo

1. Add the game to `games.js`: id `blackdeath`, era `medieval`, place `England`, `f:['KS3']`, `k:'3D'`, years `1348 – 1350`, and an `a` date.
2. Give it a page (`p`) with the address `black-death-game` and the Google title `Black Death: Blame the Flea, a free KS3 history game`.
3. Use as `img/blackdeath.webp` a real moment of play at 1200 x 750, not a title screen and not one of the generated pictures. The Doctor's Visit is the best choice.
4. Put `blackdeath` in `NEW_GAMES`. Only three fit, and What Stays stays first, so ask Theo which one leaves.
5. Run `node tools/build-pages.mjs`. It writes the game's page and adds it to `sitemap.xml`. Never edit those by hand.
6. Add the pack to `packs.js` when the worksheets exist.
7. Link to the page from the Knight Life and A Day in Ashby Parva pages only if the site's design allows it.

### Theo does this in Google Search Console

1. Inspect `https://historygamesroom.com/games/black-death-game` and choose Request indexing.
2. Do the same for `https://blackdeath.historygamesroom.com/`.
3. Check that the sitemap was read again. It does not need to be added a second time.

Words teachers are likely to type, to be used once each in natural sentences: Black Death game, KS3, medieval medicine, symptoms, causes, cures, plague 1348. No keyword lists.

## 12. Done means

- `npm test` and `npm run build` pass, and there are no console errors.
- Tests cover scoring, cure and belief matches, symptom order, and the candle total always being ten.
- Every chapter has been played to the end by script using real clicks and taps.
- Screenshots checked at 1180x820, 820x1180, 844x390 and 390x844, and with `?fx=off` and `?fx=high`.
- `CREDITS.md`, `DECISIONS.md` and `PROGRESS.md` are up to date.
- Theo is told plainly what was not tested, especially on real devices.

## First message to paste into Claude Code

Start Claude Code on the laptop, not in the cloud, because it needs Blender and the art folder.

```
Read "/home/theo/Claude/Black Death: Blame the Flea/BUILD_PLAN.md" in full. The plan is approved. My concept art, in-game art and music are finished and are in that same folder. Treat it as read-only.

1. Make the project at /home/theo/Claude/black-death-game from my game-starter-template, not inside the art folder. Put a copy of the plan in it.
2. Copy in the 49 pictures and 3 tracks exactly as "Files already made" says, and tell me if any are missing.
3. Check that Blender is connected. If it is not, stop and tell me how to connect it.
4. Do phase 1, then build the flea (phase 2) in Blender from pictures 01 and 02. He must look like those pictures.
5. Show me Blender renders of the flea before you put him in the game, then stop for me to test on my iPad.

Do not generate new art or music. Look at each picture before you model from it, and read the notes on the ones to change. Keep messages to me short.
```
