# Asset Provenance and Restrictions

## Supplied assets

The initial images came from two user-supplied archives, `anime-characters.zip` and `anime-backgrounds.zip`, found in Downloads. No web search or additional image generation was used during the initial development. Original GIFs, PNGs, previews, and character.json files are preserved in `assets/characters/`; the three backgrounds are in `assets/backgrounds/`.

The README in the character archive describes the assets as fan art extracted from an AI-generated concept sheet and explicitly states that public redistribution rights have not been established. No image license was supplied in the archives. The backgrounds include no separate license or author information. These circumstances do not support claiming that the images are free to publish or use commercially.

- Naruto is a Naruto character; rights belong to the respective franchise rights holders.
- Gojo is a Jujutsu Kaisen character; rights belong to the respective franchise rights holders.
- Luffy is a One Piece character; rights belong to the respective franchise rights holders.

The exact chain of rights for these images has not been confirmed. The built VSIX is intended for local evaluation of the supplied assignment. Before Marketplace publication or other public distribution, obtain permission for the images and character use, or replace them with licensed assets. This project is not affiliated with the rights holders of the listed franchises.

## Validation results

All three original character sets contain five **256×64 RGBA** PNG strips with **four 64×64 frames**, a **64×64** preview, and **64×64** GIFs with four frames, transparency, and infinite looping (`loop=0`). JSON metadata matches the file dimensions.

| Animation | JSON FPS | GIF frame delay |
| --------- | -------- | --------------- |
| idle      | 4        | 250 ms          |
| walk      | 8        | 120 ms          |
| run       | 10       | 100 ms          |
| sleep     | 3        | 330 ms          |
| happy     | 6        | 160 ms          |

GIF timing is limited to 10 ms increments, so walk/happy delays are slightly rounded relative to JSON. PNG playback uses the JSON frame rates. All characters have a foot anchor near row 60; some original Naruto run frames shift it by 1 px.

When decoding the original sleep GIFs, the second composited frame shows a standing figure for all three characters. All four frames of each corresponding PNG strip show the sleeping character. The extension therefore plays the original PNG strips through CSS `steps(4)` and preserves the GIFs as supplied originals. Those original assets were not redrawn or substituted. `image-rendering: pixelated` keeps them crisp.

The source README describes the images as prototype-quality. Transparent edges, consistent dimensions, foot alignment, direction, and all strips were visually checked; the source frames should not be considered ready for a commercial release.

The original backgrounds `japanese-room.png`, `sakura-park.png`, and `night-tokyo.png` are **1672×941 RGB**, without transparency. They were visually checked for the absence of characters, consistent style, and a clear ground area. Foot anchors in `assets/catalog.json` are 820, 825, and 830 px respectively. Backgrounds scale without changing their aspect ratio.

`assets/pets.svg` is a simple geometric Activity Bar icon created in code specifically for the extension, rather than an additional character or background. Behavior metadata was written for this project.

## Technical reference

[paseo-pets](https://github.com/siberiacancode/paseo-pets/tree/c3f5d512282dd661075a1475ca13aeb443fa83bc) was reviewed in a separate temporary clone. Its artwork and source files were not copied into this project. The implementation was built from scratch using the reference's simple principles. Third-party software dependency information is available in `package.json` and `package-lock.json`; software library rights do not extend to anime character images.

## Naruto and room redraw

At the user's request, new versions were created from the original images using the built-in `image_gen.imagegen` tool. `assets/backgrounds/japanese-room-v2.png` preserves the room's composition and 1672×941 dimensions while simplifying textures and reducing floor contrast. `assets/characters/naruto-v2/` contains redrawn Naruto artwork: five 256×64 PNG strips, a 64×64 preview, and corresponding four-frame GIFs. The catalog uses these versions under the existing IDs; original files are preserved.

The helper in the `anime-pet-maker` skill extracts the main opaque figure from each cell, removes detached background artifacts, and resamples frames with nearest-neighbor interpolation at a shared scale. The foot anchor is row 60; airborne run and jump phases sit above it. Frame silhouettes use binary transparency. The generator does not guarantee a perfect source pixel grid; runtime artwork is inspected after reduction to 64×64.

Gojo, Luffy, the park, and Night Tokyo were not redrawn in this first stage; their updates are described below. Redrawing does not change the character rights described above.

## Consistent v2 set

The same built-in `image_gen.imagegen` tool was then used to create `assets/characters/gojo-v2/` and `assets/characters/luffy-v2/`: 20 frames each across five states, 256×64 PNG strips, 64×64 previews, and corresponding GIFs. The Naruto atlas served as the proportion and style reference. Gojo's outfit uses readable blue-violet shades; Luffy holds his hat while running. Gojo stays grounded during happy poses; Naruto and Luffy have an airborne phase. The shared extraction script accounts for source atlas size and the `--grounded-happy` flag.

The backgrounds `sakura-park-v2.png` and `night-tokyo-v2.png` (1672×941) preserve the original compositions and foot anchors. Grass and foreground reflection detail was reduced. The new versions use the existing catalog IDs; originals are preserved.

## Chainsaw Man

At the user's request, the built-in `image_gen.imagegen` tool created a fourth character: Denji in his Chainsaw Man form. The Naruto v2 atlas served as the style and grid reference. The orange helmet, head and arm saws, white shirt, and black tie are preserved in chibi proportions, without graphic blood details.

`assets/characters/chainsaw-man/` contains a 64×64 preview, five transparent 256×64 PNG strips, and corresponding GIFs for idle, walk, run, sleep, and happy. The shared `extract-atlas.swift` script prepared the frames with a row-60 foot anchor and raised airborne phases. The catalog ID is `chainsaw-man`, with the display name `Chainsaw Man`; the VS Code menu reads it automatically. The character belongs to the Chainsaw Man rights holders; the general restrictions above still apply.

## Three additional locations

The built-in `image_gen.imagegen` tool created three new backgrounds in the style of the Japanese Room v2: `assets/backgrounds/thousand-sunny.png` (Thousand Sunny Deck), `snowy-onsen.png` (Snowy Onsen), and `summer-festival.png` (Summer Festival). All are opaque 1672×941 PNGs with a clear foreground walking surface. Their shared `groundY` is 825 px. In the onsen scene, characters stand on a dry terrace in front of the pool.

The backgrounds are registered in the catalog and appear automatically in the native background menu. The reference was used only for style; the original scenes are preserved. Visual checks use `preview-art.mjs`, with screenshots saved temporarily to `test-results/art-preview/`. The deck is One Piece fan art; the onsen and festival are Japanese-themed scenes.

## Makima

The built-in `image_gen.imagegen` tool created Makima from Chainsaw Man in the shared chibi pixel style, using the Naruto v2 atlas as a reference. Copper-red hair and a braid, golden eyes, a white shirt, a black tie, and dark trousers are preserved.

`assets/characters/makima/` contains a 64×64 preview, five transparent 256×64 PNG strips, and corresponding GIFs for idle, walk, run, sleep, and happy. Frames were extracted with `extract-atlas.swift --grounded-happy --scale=0.9025`: happy poses use a grounded wave, with a row-60 foot anchor. The catalog ID is `makima`, with the display name `Makima`; the character is available in the native add menu. The character belongs to the Chainsaw Man rights holders; the general restrictions above still apply.

Makima's scale was reduced twice by 5% (a factor of 0.9025 relative to the original) when extracting the source atlas, without repeatedly shrinking finished frames. The standing idle figure is now 43 px tall rather than 47 px. The 64×64 canvas, row-60 foot anchor, airborne run phases, FPS, and transparent edges are preserved; PNGs, GIFs, and the preview were updated together.

## Yuji Itadori

The built-in `image_gen.imagegen` tool created Yuji Itadori from Jujutsu Kaisen in the shared chibi pixel style, using the Naruto v2 atlas as a reference. Short pink hair, a red hood, a dark navy school uniform, and red shoes are preserved; this is regular Yuji without Sukuna markings.

`assets/characters/yuji-itadori/` contains a 64×64 preview, five transparent 256×64 PNG strips, and corresponding GIFs for idle, walk, run, sleep, and happy. Frames were extracted with `extract-atlas.swift --scale=0.95` to match Naruto's scale, with a row-60 foot anchor and an airborne happy phase. The catalog ID is `yuji-itadori`, with the display name `Yuji Itadori`. The character belongs to the Jujutsu Kaisen rights holders; the general restrictions above still apply.

## Working with characters

Finished runtime PNGs, GIFs, and previews are stored in `assets/characters/`; backgrounds are in `assets/backgrounds/`. Character creation and editing are described in the project skill `.agents/skills/anime-pet-maker/`, which contains one Naruto reference atlas and an extraction helper. No separate project configuration or source/prompt archive is required. New characters use the reference atlas, while existing characters are edited using their runtime assets. Temporary comparisons are saved to the ignored `test-results/art-preview/` directory.
