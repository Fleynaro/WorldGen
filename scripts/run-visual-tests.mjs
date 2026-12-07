import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const rewrite = args.includes('--rewrite');
const rewriteBuilderArgument = args.find((argument) => argument.startsWith('--rewrite-builder='));
const rewriteBuilder = rewriteBuilderArgument?.slice('--rewrite-builder='.length);
if (rewriteBuilderArgument && !rewrite) throw new Error('The --rewrite-builder option requires --rewrite.');
const playwrightArguments = args.filter(
  (argument) => argument !== '--rewrite' && argument !== rewriteBuilderArgument,
);
const playwrightCli = resolve('node_modules/@playwright/test/cli.js');
const result = spawnSync(
  process.execPath,
  [playwrightCli, 'test', '--project=chromium', ...playwrightArguments],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      WORLDGEN_REWRITE_SCREENSHOTS: rewrite ? '1' : '0',
      WORLDGEN_REWRITE_BUILDER: rewriteBuilder ?? '',
    },
  },
);

if (result.error) throw result.error;
process.exit(result.status ?? 1);
