---
name: anime-pet-maker
description: Generate a new anime companion by character name using the bundled visual reference, or edit an existing companion's sprites, animations, outfit, or size. Use for chibi anime pets and their sprite sheets, excluding ChatGPT Work Pets and standalone illustrations.
---

# Anime Pet Maker

The user supplies a character name or an edit request. Handle generation, preparation and integration without requiring a separate project configuration or source-art archive.

## Reference and style

Inspect [the Naruto reference atlas](assets/reference.png) before generating a character. It defines the style only: large head and small body, dark plum outlines, deliberate pixel clusters, restrained colors and clear silhouettes. Give the requested character their own recognizable hair, face and clothes. Match the reference's apparent scale at native size, accounting for bulky hair and hats.

Inspect the current project's catalog and existing sprites to find its paths and format. Keep ready-to-use images in its existing assets directory. Do not introduce config files, per-character source folders, prompt archives or export commands unless the user asks for them. Use temporary files for processing and the project's ignored test-results directory for optional screenshots.

## New character

Use the available image-generation tool and follow its imagegen instructions. Supply the bundled atlas as style/grid reference and request genuine transparency. Preserve the character's identity across all frames.

For this atlas format, generate four columns and five rows, in this order:

1. Idle: neutral, inhale, blink, exhale.
2. Walk: four distinct right-facing poses, alternating feet and opposing arms.
3. Run: four right-facing athletic poses, alternating feet and airborne phases.
4. Sleep: lying down in every frame, gentle breathing.
5. Happy: anticipation, personality-specific gesture, peak, recovery. Specify a grounded wave or jump as appropriate.

Keep equal cells, consistent figure proportions and enough margin for every accessory. No labels, grid, drawn ground or baked shadows. Inspect the result; don't assume the generator obeyed the grid or poses.

Prepare transparent 64×64 frames, horizontal 256×64 strips, four-frame GIFs and a 64×64 preview when the engine uses this format. Standard FPS are 4/8/10/3/6, foot baseline 60. Follow the actual catalog if its contract differs. Match an occupied idle figure height near 45 pixels, then check visually beside the reference character.

A bundled macOS helper can extract a compatible generated atlas:

```text
swift SKILL_DIRECTORY/scripts/extract-atlas.swift SOURCE_ATLAS TEMP_OUTPUT [--grounded-happy] [--scale=NUMBER]
```

Create the temporary output directory first. The helper uses nearest-neighbor sampling, keeps grounded feet at row 60 and raises airborne phases. It keeps only the largest opaque component in a cell: inspect that it has not discarded a detached accessory. It assumes this exact four-column/five-row format; adapt processing when necessary. Use a writable temporary module cache if Swift requires it.

Copy only the finished sprite files into the project. Register a stable ID and animation metadata through the existing catalog. Menus derived from the catalog do not need new UI code.

## Edit existing character

Read the current catalog entry and inspect the existing runtime images. Use those as the edit reference; the Naruto atlas remains the style guide. Change the requested feature while preserving other identity details, frame order, animation timing and grounded/airborne behavior.

For size-only requests, resample the current figure inside each frame with nearest-neighbor pixels, preserving the canvas, horizontal center and foot baseline. Apply the requested factor to the current size: another 5% reduction means current size × 0.95. Do not generate a different-looking character just to shrink it. Update every affected strip, GIF and preview together; small changes round to whole pixels.

## Finish

Verify transparency, all poses, loop continuity, direction and alignment. Compare the rendered result beside an existing character on light and dark backgrounds, including a narrow scene. Run appropriate existing asset checks and build commands. Rebuild the installable package when that is part of the established task; do not publish or install it without authorization.

Report the character, meaningful change, preview/package paths and checks briefly in the user's language. For generated art, report the generation tool and prompt as required by its instructions, without creating a permanent project archive by default.
