export function renderWebview({
  cspSource,
  script,
  style,
  assets,
  nonce,
}: {
  cspSource: string;
  script: string;
  style: string;
  assets: string;
  nonce: string;
}) {
  const escape = (text: string) =>
    text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspSource}; style-src ${cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; connect-src 'none'; font-src 'none';"><link rel="stylesheet" href="${escape(style)}"><title>Anime Pets</title></head><body><div id="root" data-assets="${escape(assets)}/"></div><script nonce="${nonce}" type="module" src="${escape(script)}"></script></body></html>`;
}
