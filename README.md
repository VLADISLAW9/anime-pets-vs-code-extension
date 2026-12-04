<div align="center">

# 🌸 Anime Pets

**A little anime company for your VS Code.**

Code while your favorite characters walk, nap, and cheer beside you.

**Your favorite companions. Your cozy corner.**

![Anime Pets in a cozy Japanese room](assets/readme/scene.png)

[Get Anime Pets](https://marketplace.visualstudio.com/items?itemName=VLADISLAW9.anime-pets)

</div>

## Make yourself at home

Build a tiny pixel world in your sidebar or an editor tab. Pick a background, add your companions, and let them keep you company.

- **Animated companions** — idle, walk, run, sleep, and celebrate.
- **A scene of your own** — add up to 20 characters, drag them around, and give them names.
- **Click to cheer** — give any character a little attention.
- **Pick up where you left off** — your characters and background are saved between sessions.
- **Ready offline** — all artwork is included, and animations pause when the scene is hidden.

## Get started

1. Install **Anime Pets** from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=VLADISLAW9.anime-pets).
2. Open the Command Palette with `Ctrl+Shift+P` or `Cmd+Shift+P` on macOS.
3. Run **Anime Pets: Show Sidebar** or **Anime Pets: Open Scene**.
4. Click **+** in the scene header and choose your first companion.

Requires **VS Code 1.96 or later**. You can also install a `.vsix` file through **Extensions → … → Install from VSIX…**.

## The little controls

| Action                 | How                                                                |
| ---------------------- | ------------------------------------------------------------------ |
| Add a companion        | Click **+** in the scene header                                    |
| Add a random companion | Click the **question mark**                                        |
| Change the background  | Click the **picture icon**                                         |
| Make a character cheer | Click the character                                                |
| Move a character       | Drag and drop                                                      |
| Rename a character     | Run **Anime Pets: Переименовать персонажа** in the Command Palette |
| Remove a character     | Click the **trash icon** and choose a character                    |
| Clear the scene        | Run **Anime Pets: Удалить всех персонажей** in the Command Palette |

Use `Tab` to focus a character and `Enter` or `Space` to make them cheer. The sidebar and editor tab share the same characters and background.

_Some menu and command labels are currently in Russian._

## Development

```sh
npm ci
npm run build
```

Open the project in VS Code, press **F5**, and select **Run Anime Pets**.

See the [development guide](docs/DEVELOPMENT.md) for checks, packaging, and adding artwork.

## Artwork & licensing

Anime Pets is a fan project featuring characters from existing anime franchises. See [ASSETS.md](ASSETS.md) for artwork provenance and usage restrictions. Public redistribution permissions for the original assets have not been confirmed. The project is currently **UNLICENSED**.
