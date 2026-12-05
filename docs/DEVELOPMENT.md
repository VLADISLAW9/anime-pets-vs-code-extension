# Anime Pets Development

## Development

Requires Node.js **22.12+**, npm **11+**, and VS Code **1.96+**. Dependencies are pinned in `package-lock.json`; `npm ci` installs them without changing the lockfile. The `legacy-peer-deps` setting in `.npmrc` preserves the verified toolchain when the shared ESLint preset has conflicting peer dependency declarations.

```sh
npm ci
npm run build
```

Open this directory in VS Code, press **F5**, and select **Run Anime Pets**. The pre-launch task builds both parts of the extension. Run an Anime Pets command in the Extension Development Host.

```sh
npm run watch             # Rebuild the Extension Host and Webview on changes
npm run dev               # Standalone browser preview
npm run typecheck
npm run lint
npm run format
npm run format:check
npm run test              # Engine, persistence protocol, and asset integrity
npm run check             # TypeScript, ESLint, unit tests, production build
npm run test:ui           # Chrome: production Webview, CSP, drag, persistence, pause
npm run test:native-ui    # Real VS Code: Explorer buttons without hover, adding pets, backgrounds
npm run test:extension    # Real VS Code: activation, panel, sidebar, title commands
npm run package           # Checks, build, and VSIX without node_modules
```

`npm run test:ui` uses the installed Google Chrome. To use another browser, change `launchOptions.channel` in `playwright.config.ts`. `test:extension` defaults to `/Applications/Visual Studio Code.app/Contents/MacOS/Code`; on another system, set `VSCODE_EXECUTABLE` to the VS Code executable path. The smoke test uses a separate temporary profile without changing the user's settings or extensions.

The browser preview displays the scene and uses localStorage instead of the Extension Host. Native selection menus are available when running the extension in VS Code. With `npm run watch`, restart debugging after Extension Host changes and reopen the scene after Webview changes. `npm run build` runs automatically before packaging.

Git hooks are optional: after `git init`, run `npx lefthook install`. The project uses the shared `@siberiacancode/lefthook` configuration, with formatting overridden to use oxfmt.

## Structure and design

```text
src/extension/    VS Code API, Webview CSP, persistence
src/shared/       Zod schemas, typed protocol, catalog loading
src/engine/       Pure step function, click-to-cheer behavior, scene geometry
src/client/       React UI, useSurface, useScene, CSS animations
assets/           Ready-to-use artwork and declarative catalog.json
test-results/     Temporary checks and previews, excluded from Git
scripts/          Build, local preview, and Extension Host smoke test
```

Before development, [paseo-pets](https://github.com/siberiacancode/paseo-pets/tree/c3f5d512282dd661075a1475ca13aeb443fa83bc) was reviewed at revision `c3f5d512282dd661075a1475ca13aeb443fa83bc`. This project was built from scratch using the reference's simple patterns: a separate step engine, state and parameter tables, an asset catalog, React hooks, and separate scene geometry. React Native, Paseo stores/APIs, and TanStack Query are unnecessary for a DOM Webview and are not included. Messaging, visibility, and state use the [VS Code Webview API](https://code.visualstudio.com/api/extension-guides/webview).

The reference displays GIFs through Animated.Image. This extension uses the supplied horizontal PNG strips with CSS `steps`, fixing a visible compositing defect in the sleep GIFs and allowing precise frame pausing. See ASSETS.md for details. Movement uses `@siberiacancode/reactuse/useRaf`, capped at 30 updates per second with delta time; DOM transforms update through refs without a React render on every step. Each step is capped at 100 ms to prevent jumps after a pause. There is one loop per scene, without per-character timers.

State and incoming messages are validated with Zod, including roster limits and catalog IDs. Changes from both Webviews are serialized in the Extension Host and broadcast only after successful persistence. CSP blocks network access, eval, external fonts, and scripts without a nonce. Inline styles are allowed for dynamic coordinates. `localResourceRoots` is restricted to the Webview build and asset directories. Subscriptions are disposed when the extension stops; ResizeObserver and animation frames are cleaned up when the scene unmounts.

## Adding a character

For generation or edits, use the project skill `.agents/skills/anime-pet-maker/` and provide a character name or the desired change. The skill uses its bundled style reference and works with existing runtime assets. No source archive or separate project JSON configuration is required.

1. Place finished transparent PNG strips, GIFs, and a preview in `assets/characters/<id>/`.
2. Add an entry to `assets/catalog.json → characters` with a unique `id`, `name`, `preview`, `frameWidth`, `frameHeight`, and `footY`.
3. Define five `animations`: `idle`, `walk`, `run`, `sleep`, and `happy`. Each needs relative `spriteSheet` and `gif` paths, plus `frames`, `fps`, and `loop`. Strips are horizontal, with a width of `frameWidth × frames`.
4. Set `behavior.speed`, state `weights`, and `holdMin`/`holdMax`.
5. Document asset provenance in ASSETS.md. Run `npm run check` and inspect every animation in the scene. `node scripts/preview-art.mjs <id>` saves temporary comparisons to `test-results/art-preview/`.

The menu reads characters from the catalog; engine and UI changes are unnecessary.

## Adding a background

Place the finished PNG in `assets/backgrounds/`. Add an entry to `assets/catalog.json → backgrounds` with a unique `id`, `name`, `image`, original `width` and `height`, and `groundY`, the ground coordinate measured from the top of the original image. The image scales proportionally with edge cropping, and the ground uses the same coordinate system. In very wide scenes, the ground height is capped at 40% of the panel; the image shifts with the ground. New backgrounds appear automatically in the native selection menu without engine changes.
