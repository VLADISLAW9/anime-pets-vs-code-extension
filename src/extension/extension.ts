import { randomBytes, randomUUID } from "node:crypto";
import * as vscode from "vscode";

import type { ClientMessage, HostMessage } from "../shared/protocol";

import { catalog, charactersById } from "../shared/catalog";
import {
  applyMessage,
  clientMessageSchema,
  defaultState,
  stateSchema,
} from "../shared/protocol";
import { renderWebview } from "./html";

const STATE_KEY = "animePets.state.v1";
type SurfaceKind = "panel" | "sidebar";
interface Surface {
  webview: vscode.Webview;
  visible: () => boolean;
}
export function activate(context: vscode.ExtensionContext) {
  const stored = stateSchema.safeParse(context.globalState.get(STATE_KEY));
  let state = stored.success ? stored.data : defaultState();
  let revision = 0;
  let panel: vscode.WebviewPanel | undefined;
  let disposed = false;
  const surfaces = new Set<Surface>();
  let writeQueue = Promise.resolve();
  const output = vscode.window.createOutputChannel("Anime Pets");
  context.subscriptions.push(output);

  function post(surface: Surface, message: HostMessage) {
    void surface.webview.postMessage(message);
  }
  function broadcast(message: HostMessage) {
    for (const surface of surfaces) post(surface, message);
  }
  function runtime() {
    for (const surface of surfaces)
      post(surface, {
        type: "runtime",
        active: surface.visible() && vscode.window.state.focused,
      });
  }
  function persist(message: ClientMessage) {
    writeQueue = writeQueue
      .then(async () => {
        if (disposed) return;
        const next = applyMessage(state, message);
        if (next === state) return;
        await context.globalState.update(STATE_KEY, next);
        state = next;
        revision++;
        broadcast({ type: "state", state, revision });
      })
      .catch((error: unknown) => {
        output.appendLine(String(error));
        void vscode.window.showErrorMessage(
          "Anime Pets: Could not save changes. Please try again.",
        );
      });
    return writeQueue;
  }
  function openPanel() {
    if (panel) {
      panel.reveal();
      return;
    }
    panel = vscode.window.createWebviewPanel(
      "animePets.panel",
      "Anime Pets",
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: resourceRoots(context),
      },
    );
    bind(panel.webview, () => panel?.visible ?? false, panel.onDidDispose);
    const currentPanel = panel;
    context.subscriptions.push(
      currentPanel.onDidChangeViewState(runtime),
      currentPanel.onDidDispose(() => {
        panel = undefined;
      }),
      currentPanel,
    );
  }
  async function addCharacter(random = false) {
    if (state.pets.length >= 20) {
      void vscode.window.showInformationMessage(
        "Anime Pets: The scene already has 20 characters.",
      );
      return;
    }
    const choices = catalog.characters.map((character) => ({
      label: character.name,
      id: character.id,
    }));
    const selected = random
      ? choices[Math.floor(Math.random() * choices.length)]
      : await vscode.window.showQuickPick(choices, {
          title: "Add Character",
          placeHolder: "Choose a character",
        });
    if (!selected) return;
    await persist({
      type: "add",
      pet: {
        id: randomUUID(),
        species: selected.id,
        name: selected.label,
        x: 0.15 + Math.random() * 0.7,
      },
    });
  }
  async function chooseBackground() {
    const backgrounds = [
      { id: "none", name: "No Background" },
      ...catalog.backgrounds,
    ];
    const selected = await vscode.window.showQuickPick(
      backgrounds.map((background) => ({
        label: background.name,
        id: background.id,
        description:
          background.id === state.settings.background
            ? "Current background"
            : undefined,
      })),
      { title: "Background", placeHolder: "Choose a background" },
    );
    if (!selected) return;
    await persist({ type: "settings", patch: { background: selected.id } });
  }
  async function pickPet(title: string) {
    if (!state.pets.length) {
      void vscode.window.showInformationMessage(
        "Anime Pets: There are no characters in the scene yet.",
      );
      return;
    }
    return vscode.window.showQuickPick(
      state.pets.map((pet) => ({
        label: pet.name,
        description: charactersById.get(pet.species)?.name,
        id: pet.id,
      })),
      { title, placeHolder: "Choose a character in the scene" },
    );
  }
  async function removeCharacter() {
    const selected = await pickPet("Remove Character");
    if (!selected) return;
    await persist({ type: "remove", id: selected.id });
  }
  async function renameCharacter() {
    const selected = await pickPet("Rename Character");
    if (!selected) return;
    const name = await vscode.window.showInputBox({
      title: "Character Name",
      value: selected.label,
      placeHolder: "Enter a name",
      validateInput: (value) =>
        value.trim().length > 0 && value.trim().length <= 32
          ? undefined
          : "Enter a name between 1 and 32 characters",
    });
    if (name === undefined) return;
    await persist({ type: "rename", id: selected.id, name: name.trim() });
  }
  async function showPicker(
    kind: SurfaceKind,
    action: "backgrounds" | "characters",
  ) {
    if (kind === "panel") openPanel();
    else await vscode.commands.executeCommand("animePets.scene.focus");
    if (action === "characters") await addCharacter();
    else await chooseBackground();
  }
  function bind(
    webview: vscode.Webview,
    visible: () => boolean,
    onDispose: vscode.Event<void>,
  ) {
    const surface = { webview, visible };
    surfaces.add(surface);
    const listener = webview.onDidReceiveMessage((raw: unknown) => {
      const parsed = clientMessageSchema.safeParse(raw);
      if (!parsed.success) {
        output.appendLine("Rejected an invalid webview message.");
        return;
      }
      if (parsed.data.type === "ready") {
        post(surface, { type: "state", state, revision });
        runtime();
        return;
      }
      void persist(parsed.data);
    });
    const cleanup = onDispose(() => {
      surfaces.delete(surface);
      listener.dispose();
      cleanup.dispose();
    });
    webview.html = html(webview, context);
  }
  const provider: vscode.WebviewViewProvider = {
    resolveWebviewView(view) {
      view.webview.options = {
        enableScripts: true,
        localResourceRoots: resourceRoots(context),
      };
      bind(view.webview, () => view.visible, view.onDidDispose);
      context.subscriptions.push(view.onDidChangeVisibility(runtime));
    },
  };
  for (const action of ["characters", "backgrounds"] as const) {
    for (const kind of ["sidebar", "panel"] as const)
      context.subscriptions.push(
        vscode.commands.registerCommand(`animePets.${kind}.${action}`, () =>
          showPicker(kind, action),
        ),
      );
  }
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("animePets.scene", provider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand("animePets.open", openPanel),
    vscode.commands.registerCommand("animePets.sidebar", () =>
      vscode.commands.executeCommand("animePets.scene.focus"),
    ),
    vscode.commands.registerCommand("animePets.random", () =>
      addCharacter(true),
    ),
    vscode.commands.registerCommand("animePets.clear", () =>
      persist({ type: "clear" }),
    ),
    vscode.commands.registerCommand("animePets.remove", removeCharacter),
    vscode.commands.registerCommand("animePets.rename", renameCharacter),
    vscode.window.onDidChangeWindowState(runtime),
    {
      dispose() {
        disposed = true;
        panel?.dispose();
        surfaces.clear();
      },
    },
  );
}
function resourceRoots(context: vscode.ExtensionContext) {
  return [
    vscode.Uri.joinPath(context.extensionUri, "dist", "webview"),
    vscode.Uri.joinPath(context.extensionUri, "assets"),
  ];
}
function html(webview: vscode.Webview, context: vscode.ExtensionContext) {
  const nonce = randomBytes(24).toString("base64");
  const resource = (...segments: string[]) =>
    webview
      .asWebviewUri(vscode.Uri.joinPath(context.extensionUri, ...segments))
      .toString();
  return renderWebview({
    cspSource: webview.cspSource,
    script: resource("dist", "webview", "app.js"),
    style: resource("dist", "webview", "index.css"),
    assets: resource("assets"),
    nonce,
  });
}
