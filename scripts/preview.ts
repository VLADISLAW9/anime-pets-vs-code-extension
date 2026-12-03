import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';

import { renderWebview } from '../src/extension/html';

const base = resolve('.');
const types: Record<string, string> = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};
createServer(async (request, response) => {
  const path = new URL(request.url ?? '/', 'http://127.0.0.1:4173').pathname;
  if (path === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  if (path === '/') {
    response.setHeader('Content-Type', 'text/html');
    response.end(
      renderWebview({
        cspSource: "'self'",
        script: '/dist/webview/app.js',
        style: '/dist/webview/index.css',
        assets: '/assets',
        nonce: 'local-preview-only'
      })
    );
    return;
  }
  const file = resolve(base, `.${decodeURIComponent(path)}`);
  if (
    !file.startsWith(`${base}${sep}assets${sep}`) &&
    !file.startsWith(`${base}${sep}dist${sep}webview${sep}`)
  ) {
    response.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(file);
    response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
    response.end(data);
  } catch {
    response.writeHead(404).end();
  }
}).listen(4173, '127.0.0.1');
