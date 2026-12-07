import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const rewrite = args.includes('--rewrite');
const playwrightArguments = args.filter((argument) => argument !== '--rewrite');
const playwrightCli = resolve('node_modules/@playwright/test/cli.js');
const result = spawnSync(
  process.execPath,
  [playwrightCli, 'test', '--project=chromium', ...playwrightArguments],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      WORLDGEN_REWRITE_SCREENSHOTS: rewrite ? '1' : '0',
    },
  },
);

if (result.error) throw result.error;
process.exit(result.status ?? 1);
