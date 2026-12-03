import { eslint } from '@siberiacancode/eslint';

export default eslint({
  typescript: 'engine',
  react: true,
  test: false,
  ignores: ['dist/**', 'assets/**', '*.vsix', 'test-results/**', 'playwright-report/**']
});
