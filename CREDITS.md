# Credits

Every external asset and every borrowed mechanic used in this project is listed here with its source and licence.

**Licence policy:** the game is free and its worksheets are sold, so everything here must allow commercial use. CC0 preferred; CC BY needs the attribution below;
non-commercial (NC) items only if the project is free use only, and marked **NC** here.

**Summary of every external source**

| What | Source | Licence |
| --- | --- | --- |
| 3D engine | Three.js 0.187 | MIT |
| Title font | Grenze Gotisch, via Fontsource | SIL OFL 1.1 |
| Overlay headings | IM Fell English, via Fontsource | SIL OFL 1.1 |
| Overlay text | EB Garamond, via Fontsource | SIL OFL 1.1 |
| Coastline | Natural Earth, via world-atlas | Public domain (data), ISC (package) |
| Texture decoder (Basis Universal, inside Three.js) | Binomial | Apache-2.0 |
| Mesh decoder (meshoptimizer, inside Three.js) | Arseny Kapoulkine | MIT |

## Assets

| Pack or file | URL | Licence | How confirmed (and date) | Used for |
| --- | --- | --- | --- | --- |
| Grenze Gotisch | https://fontsource.org/fonts/grenze-gotisch | OFL-1.1 | npm licence field, 28 December 2026 | Game title and the church wall |
| IM Fell English | https://fontsource.org/fonts/im-fell-english | OFL-1.1 | npm licence field, 28 December 2026 | Name plaques, headings, wax buttons |
| EB Garamond | https://fontsource.org/fonts/eb-garamond | OFL-1.1 | npm licence field, 28 December 2026 | Speech and all other text |
| Natural Earth coastline | https://www.naturalearthdata.com | Public domain | World-atlas package (ISC), 28 December 2026 | The route map (`src/scene/coast.json`) |

## Mechanics

| Mechanic | Learned from | Licence | Code copied or rewritten |
| --- | --- | --- | --- |
| Drag back and let go to hop | Common catapult control | n/a | Written for this project |

## Made for this project
- **Flea:** modelled, painted and animated in Blender by the scripts in `tools/blender/`, from Theo's pictures 01 and 02.
- **All people, animals and props:** modelled in Blender by the scripts in `tools/blender/`, from Theo's pictures. The rat runs on four legs, as Theo asked.
- **Buildings, land, rooms and their textures:** drawn in code (`src/scene/`). The textures are painted once by `tools/textures/paint.mjs` and saved in `src/scene/surfaces/`.
- **Vellum and oak textures of the overlay, icons and pointing hand:** drawn in code (`src/styles/`, `src/ui/icons.ts`).
- **Sound effects:** made in code (`src/core/Sounds.ts`).
- **App icon and share picture:** cropped from Theo's picture 46.
- **Graphics.ts:** began as Theo's `3d-visual-polish` skill; the effects were rewritten for this project on 28 December 2026.
- **Pictures 01 to 49 and the three music tracks:** supplied by Theo. In Chapter 3 the game plays "Bare Vielle Elegy" slower, lower and muffled, over a held note made in code.

## Where the history comes from
Checked 28 December 2026. Village and villagers are invented; dates, sources and ideas are real.

| Used for | Sources |
| --- | --- |
| Arrival at Melcombe, June 1348 (Bristol and Southampton were also claimed) | https://news.dorsetcouncil.gov.uk/dorset-history-centre-blog/?p=1340 , https://www.historytoday.com/archive/black-death-part-ii |
| Rats, fleas and the debate (Dean 2018, Benedictow's reply 2019) | https://pmc.ncbi.nlm.nih.gov/articles/PMC5819418 , https://pmc.ncbi.nlm.nih.gov/articles/PMC6720821 |
| Symptoms | https://www.cdc.gov/plague/signs-symptoms/ |
| Physicians, wise women, barbers | https://healthandthepeople.ncl.ac.uk/?p=484 |
| Beaked costume came about 300 years later | https://wellcomecollection.org/stories/XvBkkhAAACIAu44I |
| Live chicken cure | https://muse.jhu.edu/article/665487 |
| Dried toads | https://becker.wustl.edu/news/foul-miasmas-and-toad-amulets-epidemic-control-in-early-modern-europe |
| Paris medical faculty, October 1348 | https://sites.uwm.edu/carlin/?p=1011 |
| Hathbrand's letter, 28 September 1348 | https://www.gutenberg.org/files/45815/45815-h/45815-h.htm |
| Jean de Venette (authorship is debated) | http://histsociety.blogspot.com/2010/08/history-through-eyes-of-jean-de-venette.html |
| False charges against Jewish people; Clement VI; expulsion of 1290 | https://www.jewishvirtuallibrary.org/the-black-death , https://laits.utexas.edu/bodian/me-medievalPersecutions.html |
| Flagellants in London, 1349 | https://www.londonmuseum.org.uk/collections/london-stories/great-pestilence-london/ |
| Cats and dogs killed in later plagues | https://www.historytoday.com/archive/history-matters/war-dogs |
| Careful plague burials | https://www.cambridge.org/core/journals/antiquity/article/black-death-mass-grave-at-thornton-abbey-the-discovery-and-examination-of-a-fourteenthcentury-rural-catastrophe/E0CC072A347CD3E91116DFB5133505F5 |
| Labour laws, 1349 and 1351 | https://avalon.law.yale.edu/medieval/statlab.asp , https://origin-rh.web.fordham.edu/Halsall/seth/statute-labourers.asp |
| Serfdom fading (very few serfs left by the early 1500s; how fast it began is debated) | https://www.cambridge.org/core/books/abs/decline-of-serfdom-in-late-medieval-england/reassessing-the-decline-of-serfdom-methods-and-sources/2AB193966BFDA39C043C21CDC8B95C06 , https://en.wikipedia.org/wiki/Villein |
| First microbes seen, 1674 | https://ucmp.berkeley.edu/history/leeuwenhoek.html |
| Plague germ found, 1894 | https://www.pasteur.fr/en/research-journal/news/alexandre-yersin-man-who-discovered-bacterium-responsible-plague |
| Death toll | https://www.historytoday.com/archive/black-death-greatest-catastrophe-ever |
| The name "Black Death" | https://www.etymonline.com/word/Black%20Death |
| Find: Gascon wine, an English possession that lived by selling it to the rich | https://ehs.org.uk/wine-prices-in-anglo-gascon-trade-c-1337-c-1460/ |
| Find: wool, its export and the king's tax on it | https://www.british-history.ac.uk/node/26121 , https://en.wikipedia.org/wiki/Medieval_English_wool_trade |
| Find: the Assize of Bread | https://sourcebooks.web.fordham.edu/source/breadbeer.asp |
| Find: open hearths and smoke in the roof | https://www.wealddown.co.uk/buildings/hall-house-boarhunt/ , https://www.wealddown.co.uk/?p=16403 |
| Find: straw mattresses and shared beds | https://www.medievalists.net/2026/11/how-people-sleep-middle-ages/ |
| Find: standing in church, and when benches came | https://buildingconservation.com/articles/sacred-secular/sacred-secular.html , https://cambridge.org/core/books/history-of-the-english-parish/peopless-church-the-nave-and-the-laity/DD6AED74A46290CFE62DC988BF2A0B4B |
| Find: women reaping in the Luttrell Psalter | https://sites.exeter.ac.uk/pastharvests/?p=619 |
| Find: deserted villages and Wharram Percy | https://www.english-heritage.org.uk/visit/places/wharram-percy-deserted-medieval-village/history/significance/ , https://www.english-heritage.org.uk/visit/places/wharram-percy-deserted-medieval-village/history |
| Ashwell church writing | https://stmarysashwell.org.uk/decoding-the-large-letters/ |

## Needs checking
- **The 49 pictures and 3 music tracks:** Theo to note here which tools made them and confirm that their terms allow commercial use.
