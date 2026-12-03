import type { ClientMessage, HostMessage, State } from '../shared/protocol';

import { applyMessage, defaultState, hostMessageSchema, stateSchema } from '../shared/protocol';

declare global {
  function acquireVsCodeApi(): { postMessage: (message: ClientMessage) => void };
}
const vscode = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : undefined;
export const root = document.getElementById('root')!;
export const assetUrl = (path: string) => `${root.dataset.assets ?? '/assets/'}${path}`;
export const isStandalone = !vscode;
let previewState: State = defaultState();
let previewRevision = 0;
if (isStandalone) {
  try {
    const stored = stateSchema.safeParse(
      JSON.parse(localStorage.getItem('anime-pets-preview') ?? 'null')
    );
    if (stored.success) previewState = stored.data;
  } catch {
    /* A missing/corrupt preview state starts with defaults. */
  }
}
export function send(message: ClientMessage) {
  if (vscode) {
    vscode.postMessage(message);
    return;
  }
  if (message.type === 'openPanel') return;
  previewState = applyMessage(previewState, message);
  localStorage.setItem('anime-pets-preview', JSON.stringify(previewState));
  window.dispatchEvent(
    new MessageEvent('message', {
      data: {
        type: 'state',
        state: previewState,
        revision: ++previewRevision
      } satisfies HostMessage
    })
  );
}
export function readMessage(data: unknown) {
  return hostMessageSchema.safeParse(data);
}
