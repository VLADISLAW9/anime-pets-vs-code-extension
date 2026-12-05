---
name: anime-background-maker
description: Generate or edit pixel-art scene backgrounds for anime companions using existing backgrounds as visual references. Use for rooms, landscapes, streets and other pet environments, not character sprites or general website backgrounds.
---

# Anime Background Maker

Turn the user's location or mood into a background that fits the existing anime pet scenes. Use actual background images as generation references, not only a textual description of their style.

## References and style

Inspect the current project's background catalog and select the closest existing background. This project's catalog is `assets/catalog.json`; its background images are in `assets/backgrounds/`. Resolve image paths relative to `assets/`.

The skill also bundles three references so it can work outside this repository:

- [Japanese room](assets/japanese-room.png): warm interior, wooden floor, architectural framing.
- [Sakura park](assets/sakura-park.png): daylight landscape, layered vegetation, open lawn.
- [Night Tokyo](assets/night-tokyo.png): dark street, neon accents, paved foreground.

View one or two relevant images before generation and supply those images to the generation tool. Prefer a user-selected reference when given. For a new setting, transfer the visual style and playable composition, rather than copying the reference's landmarks. For an edit, use the actual target background and preserve all details outside the requested change.

Match crisp stepped edges, deliberate pixel clusters, dark plum outlines, readable shapes, restrained shading and layered depth. Keep the environment detailed while leaving the character area visually quiet. Match the reference's pixel density at the final display size. Avoid photorealism, smooth vector outlines, 3D rendering and blurry resampling.

## Scene composition

Create a single opaque landscape image, approximately 16:9. Use the current project's real dimensions when available; the bundled references and this project's current backgrounds are 1672×941. If the generator returns a different size, inspect its composition before preparing the final image. Prefer nearest-neighbor resampling for pixel art; crop only when it preserves the scene and the walkable area.

Place a continuous walkable surface across the full width in the lower part of the image. Existing scenes reserve roughly the lower third for floor, lawn, deck or pavement, with the character foot line around 87–88% of image height. This is a foot anchor inside the foreground, not the horizon or the back edge of the floor. Keep the intended horizontal foot line free of furniture, water, pits, large rocks, railings and other obstacles: the engine does not model collisions or depth occlusion with painted scenery.

Frame major scenery behind the character area or toward the sides. Keep the center useful after a narrow crop. The current engine scales the image to cover the viewport, centers it horizontally and positions it using `groundY`, so edge-only landmarks may disappear in a sidebar. Do not bake pets, people, UI, borders, captions or watermarks into the image unless explicitly requested.

## Generate and prepare

Use the available image-generation tool and follow its instructions. Request an opaque background (`transparent_background: false` when supported). Name each input's role: style/composition reference or edit target. State the requested setting, lighting, reference style, continuous foreground and clear foot line in the prompt.

Example prompt structure, adapted to the user's request:

> Create a pixel-art background of [setting] for an anime companion scene. Use the attached [reference] for pixel density, dark plum outlines, shading and layered composition. [Time of day and requested details]. Landscape 16:9, opaque full-bleed environment. Keep the lower third a continuous [floor/ground] across the full width, with a clear horizontal character foot line near 88% of image height. Keep the center readable in a narrow sidebar crop. No characters, UI, border or watermark.

Inspect the generated image before integration. Correct concrete issues such as an obstructed foot line, incompatible style or broken narrow composition with a targeted revision. If the generation tool is unavailable, report the limitation rather than substituting a code-drawn scene.

Keep only final ready-to-use PNGs in the project's assets directory. Use a new stable kebab-case filename and ID; preserve existing backgrounds unless replacement was requested. Keep intermediates temporary and optional review screenshots in the ignored `test-results/` directory. Do not create prompt archives, per-background source directories or extra project configuration.

When a project catalog exists, register the final image using its actual contract. Here, append to `backgrounds` in `assets/catalog.json`:

```json
{
  "id": "new-location",
  "name": "Display name",
  "image": "backgrounds/new-location.png",
  "width": 1672,
  "height": 941,
  "groundY": 825
}
```

Read the saved image's actual dimensions. Choose `groundY` from the intended clear foot line in that image; 825 is an example, not a value to copy blindly. Menus are catalog-driven and normally need no UI changes. Do not alter character assets or scene layout code to compensate for an unsuitable background.

Outside a project, save the finished PNG in the user's requested destination, or `output/backgrounds/` in the current workspace. Report its actual dimensions and recommended `groundY`; do not invent a project catalog. Bundled references support this standalone mode without access to the original repository.

## Verify and finish

Check that the final PNG is fully opaque, has the recorded dimensions and preserves crisp pixel edges. In a project, preview it with an existing companion at wide and narrow sizes (here, 1100×620 and 320×300), checking the full horizontal walking line, foot contact, contrast and center crop. `node scripts/preview-art.mjs naruto` captures every catalog background at those sizes; use it when available and inspect the new background's captures. If runtime preview is unavailable, inspect static crops/composites and state that limitation.

Run appropriate existing asset checks and build commands; here `npm run check` validates catalog assets and builds the extension. Rebuild an installable package only when requested or established in the ongoing task. Do not install or publish it without authorization.

Briefly report the new background, saved path, reference images used, checks and any material limitation in the user's language. Report the generation tool and final prompt as required by its instructions.
