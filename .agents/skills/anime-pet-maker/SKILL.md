---
name: anime-pet-maker
description: Generate or edit chibi anime companions with idle, walk, run, sleep, happy, held and falling animations using bundled visual references. Use for pet sprite sheets, outfit and size changes, excluding ChatGPT Work Pets and standalone illustrations.
---

# Anime Pet Maker

The user supplies a character name or an edit request. Handle generation, preparation and integration without requiring a separate project configuration or source-art archive.

## Reference and style

Inspect [the Naruto reference atlas](assets/reference.png) before generating a character. It defines the style only: large head and small body, dark plum outlines, deliberate pixel clusters, restrained colors and clear silhouettes. Give the requested character their own recognizable hair, face and clothes. Match the reference's apparent scale at native size, accounting for bulky hair and hats.

Inspect the current project's catalog and existing sprites to find its paths and format. Keep ready-to-use images in its existing assets directory. Do not introduce config files, per-character source folders, prompt archives or export commands unless the user asks for them. Use temporary files for processing and the project's ignored test-results directory for optional screenshots.

## New character

Use the available image-generation tool and follow its imagegen instructions. Supply the bundled atlas as style/grid reference and request genuine transparency. Preserve the character's identity across all frames.

Generate two atlases to keep each grid readable. The base atlas has four columns and five rows, in this order:

1. Idle: neutral, inhale, blink, exhale.
2. Walk: four distinct right-facing poses, alternating feet and opposing arms.
3. Run: four right-facing athletic poses, alternating feet and airborne phases.
4. Sleep: lying down in every frame, gentle breathing.
5. Happy: anticipation, personality-specific gesture, peak, recovery. Specify a grounded wave or jump as appropriate.

Every new character also needs an air atlas: four columns and two rows. Inspect [the Naruto air reference](assets/reference-air.png) and supply it as a pose/grid reference, alongside the new character's base atlas or current runtime sprites as the identity reference. Keep the requested character's identity rather than copying Naruto's features. Explicitly exclude Naruto's headband tails, whiskers and costume when generating a different character, and inspect for accidental accessory transfer.

1. Held (`held`): front-facing, suspended upright, feet dangling, shoulders raised, four subtle distinct squirming poses that loop smoothly.
2. Fall (`fall`): front-facing, descending feet first, arms raised or spread for balance, four distinct fluttering poses that loop smoothly. Keep hats, hair, braids, badges and weapons attached and fully inside each cell. Do not draw the floor or a landing impact.

Preserve the same head/body ratio, outfit, palette and apparent size across both atlases. These are reaction animations, not autonomous behaviors: the engine displays `held` during vertical dragging and `fall` after release until the character reaches the floor. Do not add them to random behavior weights. Existing characters receiving only these reactions keep all five original strips, GIFs and their preview.

Keep equal cells, consistent figure proportions and enough margin for every accessory. No labels, grid, drawn ground or baked shadows. Inspect the result; don't assume the generator obeyed the grid or poses.

Prepare transparent 64×64 frames, horizontal 256×64 strips, four-frame GIFs and a 64×64 idle preview when the engine uses this format. Standard FPS are idle/walk/run/sleep/happy = 4/8/10/3/6 and held/fall = 6/8, foot baseline 60. Follow the actual catalog if its contract differs. Match an occupied idle figure height near 45 pixels, then check visually beside the reference character. For air-only edits, measure the existing idle figure's occupied height and match it, rather than normalizing all characters to the same size.

A bundled macOS helper can extract a compatible generated atlas:

```text
swift SKILL_DIRECTORY/scripts/extract-atlas.swift BASE_ATLAS TEMP_OUTPUT [--grounded-happy] [--scale=NUMBER]
swift SKILL_DIRECTORY/scripts/extract-atlas.swift AIR_ATLAS TEMP_OUTPUT --air --target-height=45
```

Create the temporary output directory first. The default helper mode extracts the four-column/five-row base atlas; `--air` extracts the four-column/two-row air atlas without writing or replacing the preview. `--target-height` uses the first cell's occupied height to establish one shared scale for the entire atlas; use the existing idle height for air-only edits and inspect the other poses for consistent proportions. `--scale` multiplies that shared scale. The helper uses nearest-neighbor sampling, keeps grounded feet at row 60 and raises base run/happy airborne phases. Air sprites use row 60 as their local anchor; runtime physics supplies their vertical displacement. It keeps only the largest opaque component in a cell: inspect that it has not discarded an accessory. Use a writable temporary module cache if Swift requires it.

Copy only the finished sprite files into the project. Register a stable ID and all seven animations through the existing catalog. In this project, `animations.held` and `animations.fall` use the same metadata as the base animations: `spriteSheet`, `gif`, `frames: 4`, `fps` and `loop: true`. Both are required for vertical dragging to activate. Keep `behavior.weights` limited to the five autonomous states. Menus derived from the catalog do not need new UI code. In another project, inspect whether the engine supports these reactions before claiming dragging/falling works; artwork alone does not implement gravity.

## Edit existing character

Read the current catalog entry and inspect the existing runtime images. Use those as the edit reference; the Naruto atlas remains the style guide. Change the requested feature while preserving other identity details, frame order, animation timing and grounded/airborne behavior.

For size-only requests, resample the current figure inside each frame with nearest-neighbor pixels, preserving the canvas, horizontal center and foot baseline. Apply the requested factor to the current size: another 5% reduction means current size × 0.95. Do not generate a different-looking character just to shrink it. Update every affected strip, GIF and preview together; small changes round to whole pixels.

## Finish

Verify transparency, all seven animations, loop continuity, direction and alignment. Compare the rendered result beside an existing character on light and dark backgrounds, including a narrow scene. Exercise upward dragging, release, falling, landing, catching again in midair, pausing and resizing. Check that the shadow stays on the floor, no sprite or accessory is clipped, and no reaction gets selected randomly. Run appropriate existing asset checks and build commands. Do not build an installable package unless the user explicitly requests one; use source builds or the development host for testing. Do not publish or install without authorization.

Report the character, meaningful change, preview/package paths and checks briefly in the user's language. For generated art, report the generation tool and prompt as required by its instructions, without creating a permanent project archive by default.
