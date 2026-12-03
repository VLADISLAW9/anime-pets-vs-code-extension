import { build, context } from 'esbuild';
import process from 'node:process';
import { build as viteBuild } from 'vite';

const options = {
  entryPoints: ['src/extension/extension.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  external: ['vscode'],
  outfile: 'dist/extension.cjs',
  sourcemap: true
};
if (process.argv.includes('--watch')) {
  const ctx = await context(options);
  await ctx.watch();
  await viteBuild({ build: { watch: {} } });
} else {
  await Promise.all([build(options), viteBuild()]);
}
