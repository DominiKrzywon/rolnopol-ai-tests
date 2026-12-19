import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';

const root = path.resolve(
  process.env.ROLNOPOL_DIR || '../../rolnopol-app/rolnopol',
);
const patches = ['rolnopol-cookie', 'rolnopol-local'].map((name) =>
  path.resolve('patches', name + '.patch'),
);
process.chdir(root);
if (JSON.parse(readFileSync('package.json', 'utf8')).version !== '1.128.0')
  throw new Error('Expected local Rolnopol 1.128.0');
execFileSync('git', ['apply', '--reverse', '--check', ...patches], {
  stdio: 'inherit',
});
const port = 3000;
const probe = createServer().listen(port);
await once(probe, 'listening');
probe.close();
await once(probe, 'close');
execFileSync(process.execPath, ['api/index.js'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'development',
    ROLNOPOL_LOCAL_E2E: '1',
    JSON_DB_WRITE_DEBOUNCE_MS: '0',
    PORT: String(port),
  },
});
