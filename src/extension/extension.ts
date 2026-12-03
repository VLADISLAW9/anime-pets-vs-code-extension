import { randomBytes } from 'node:crypto';
import * as vscode from 'vscode';

import type { Reaction } from '../shared/catalog';
import type { HostMessage } from '../shared/protocol';

import { applyMessage, clientMessageSchema, defaultState, stateSchema } from '../shared/protocol';
import { renderWebview } from './html';

const STATE_KEY = 'animePets.state.v1';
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
  let lastActivity = Date.now();
  let idle = false;
  let idleTimer: ReturnType<typeof setTimeout>;
  const cooldowns = new Map<string, number>();
  let lastReaction = 0;
  const output = vscode.window.createOutputChannel('Anime Pets');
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
        type: 'runtime',
        active: surface.visible() && vscode.window.state.focused,
        idle
      });
  }
  function reaction(event: Reaction) {
    const now = Date.now();
    if (
      !state.settings.reactions ||
      now - (cooldowns.get(event) ?? 0) < 15000 ||
      now - lastReaction < 4000
    )
      return;
    cooldowns.set(event, now);
    lastReaction = now;
    for (const surface of surfaces)
      if (surface.visible() && vscode.window.state.focused)
        post(surface, { type: 'reaction', event });
  }
  function scheduleIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(
      () => {
        idle = true;
        runtime();
      },
      Math.max(0, state.settings.idleSeconds * 1000 - (Date.now() - lastActivity))
    );
  }
  function activity() {
    const now = Date.now();
    if (!idle && now - lastActivity < 1000) return;
    lastActivity = now;
    if (idle) {
      idle = false;
      runtime();
      reaction('welcome');
    }
    scheduleIdle();
  }
  function openPanel() {
    if (panel) {
      panel.reveal();
      return;
    }
    panel = vscode.window.createWebviewPanel(
      'animePets.panel',
      'Anime Pets',
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: resourceRoots(context)
      }
    );
    bind(panel.webview, () => panel?.visible ?? false, panel.onDidDispose);
    const currentPanel = panel;
    context.subscriptions.push(
      currentPanel.onDidChangeViewState(runtime),
      currentPanel.onDidDispose(() => {
        panel = undefined;
      }),
      currentPanel
    );
  }
  function bind(webview: vscode.Webview, visible: () => boolean, onDispose: vscode.Event<void>) {
    const surface = { webview, visible };
    surfaces.add(surface);
    const listener = webview.onDidReceiveMessage((raw: unknown) => {
      const parsed = clientMessageSchema.safeParse(raw);
      if (!parsed.success) {
        output.appendLine('Rejected an invalid webview message.');
        return;
      }
      const message = parsed.data;
      if (message.type === 'ready') {
        post(surface, { type: 'state', state, revision });
        runtime();
        return;
      }
      if (message.type === 'activity') {
        activity();
        return;
      }
      if (message.type === 'openPanel') {
        openPanel();
        return;
      }
      // Serialize read-modify-write operations from both surfaces; broadcast only after persistence.
      writeQueue = writeQueue
        .then(async () => {
          if (disposed) return;
          const next = applyMessage(state, message);
          if (next === state) return;
          await context.globalState.update(STATE_KEY, next);
          state = next;
          revision++;
          broadcast({ type: 'state', state, revision });
          if (message.type === 'settings') scheduleIdle();
        })
        .catch((error: unknown) => {
          output.appendLine(String(error));
          post(surface, {
            type: 'error',
            message: 'Не удалось сохранить настройки. Повторите действие.'
          });
        });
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
      view.webview.options = { enableScripts: true, localResourceRoots: resourceRoots(context) };
      bind(view.webview, () => view.visible, view.onDidDispose);
      context.subscriptions.push(view.onDidChangeVisibility(runtime));
    }
  };
  // Count diagnostics across all resources, rather than only the currently active editor.
  const errorCounts = new Map<string, number>();
  const countErrors = (diagnostics: readonly vscode.Diagnostic[]) =>
    diagnostics.filter((d) => d.severity === vscode.DiagnosticSeverity.Error).length;
  for (const [uri, diagnostics] of vscode.languages.getDiagnostics())
    errorCounts.set(uri.toString(), countErrors(diagnostics));
  let diagnosticsTimer: ReturnType<typeof setTimeout> | undefined;
  let previousErrors = [...errorCounts.values()].reduce((sum, count) => sum + count, 0);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('animePets.scene', provider, {
      webviewOptions: { retainContextWhenHidden: true }
    }),
    vscode.commands.registerCommand('animePets.open', openPanel),
    vscode.commands.registerCommand('animePets.sidebar', () =>
      vscode.commands.executeCommand('animePets.scene.focus')
    ),
    vscode.workspace.onDidSaveTextDocument(() => {
      activity();
      reaction('save');
    }),
    vscode.workspace.onDidChangeTextDocument(activity),
    vscode.window.onDidChangeTextEditorSelection(activity),
    vscode.window.onDidChangeActiveTextEditor(activity),
    vscode.window.onDidChangeWindowState((windowState) => {
      if (windowState.focused) activity();
      runtime();
    }),
    vscode.languages.onDidChangeDiagnostics((event) => {
      for (const uri of event.uris) {
        const count = countErrors(vscode.languages.getDiagnostics(uri));
        if (count) errorCounts.set(uri.toString(), count);
        else errorCounts.delete(uri.toString());
      }
      clearTimeout(diagnosticsTimer);
      diagnosticsTimer = setTimeout(() => {
        const total = [...errorCounts.values()].reduce((sum, count) => sum + count, 0);
        if (total > previousErrors) reaction('errors');
        else if (total < previousErrors) reaction('fixed');
        previousErrors = total;
      }, 750);
    }),
    {
      dispose() {
        disposed = true;
        clearTimeout(idleTimer);
        clearTimeout(diagnosticsTimer);
        panel?.dispose();
        surfaces.clear();
      }
    }
  );
  scheduleIdle();
}
function resourceRoots(context: vscode.ExtensionContext) {
  return [
    vscode.Uri.joinPath(context.extensionUri, 'dist', 'webview'),
    vscode.Uri.joinPath(context.extensionUri, 'assets')
  ];
}
function html(webview: vscode.Webview, context: vscode.ExtensionContext) {
  const nonce = randomBytes(24).toString('base64');
  const resource = (...segments: string[]) =>
    webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, ...segments)).toString();
  return renderWebview({
    cspSource: webview.cspSource,
    script: resource('dist', 'webview', 'app.js'),
    style: resource('dist', 'webview', 'index.css'),
    assets: resource('assets'),
    nonce
  });
}
