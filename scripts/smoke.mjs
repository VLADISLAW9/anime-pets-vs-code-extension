import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';

await build({
  entryPoints: ['scripts/extension-smoke.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['vscode'],
  outfile: 'dist/extension-smoke.cjs'
});
const profile = await mkdtemp(join(tmpdir(), 'anime-pets-vscode-'));
const executable =
  process.env.VSCODE_EXECUTABLE ?? '/Applications/Visual Studio Code.app/Contents/MacOS/Code';
const child = spawn(
  executable,
  [
    `--extensionDevelopmentPath=${resolve('.')}`,
    `--extensionTestsPath=${resolve('dist/extension-smoke.cjs')}`,
    `--user-data-dir=${profile}`,
    `--extensions-dir=${join(profile, 'extensions')}`,
    '--skip-welcome',
    '--skip-release-notes',
    '--disable-updates',
    '--disable-workspace-trust',
    '--disable-telemetry',
    '--no-sandbox'
  ],
  { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ELECTRON_RUN_AS_NODE: '' } }
);
let logs = '';
child.stdout.on('data', (chunk) => {
  logs += String(chunk);
});
child.stderr.on('data', (chunk) => {
  logs += String(chunk);
});
const timer = setTimeout(() => {
  child.kill();
  process.exitCode = 1;
}, 60000);
child.on('error', (error) => {
  clearTimeout(timer);
  console.error(error);
  process.exitCode = 1;
});
child.on('exit', async (code) => {
  clearTimeout(timer);
  await mkdir('test-results', { recursive: true });
  await writeFile('test-results/extension-host.log', logs);
  process.stdout.write(code === 0 ? 'ANIME_PETS_EXTENSION_SMOKE_PASSED\n' : logs.slice(-5000));
  process.exitCode = code ?? 1;
});
