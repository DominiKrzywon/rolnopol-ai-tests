import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

const mode = process.argv[2];
if (mode && mode !== 'coverage' && mode !== 'test')
  throw new Error('Unsupported demo mode');
const base = new URL(process.env.BASE_URL || 'http://localhost:3000');
if (
  !['localhost', '127.0.0.1'].includes(base.hostname) ||
  base.protocol !== 'http:'
) {
  throw new Error('Demo setup requires a local HTTP server');
}
if (!mode && existsSync('.env'))
  throw new Error(
    'Existing .env preserved. Use a fresh directory for new accounts.',
  );
async function call(
  endpoint: string,
  data?: Record<string, string>,
): Promise<Response> {
  return fetch(base.origin + '/api/v1/' + endpoint, {
    method: data ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
}
const health = await (await call('healthcheck')).json();
if (health.data?.status !== 'healthy' || health.data.version !== '1.128.0')
  throw new Error('Expected healthy Rolnopol 1.128.0');
const accounts: Record<string, string> = { BASE_URL: base.origin };
for (const role of ['DEMO', 'EMPTY']) {
  const email =
    role.toLowerCase() + '-' + randomBytes(10).toString('hex') + '@example.com';
  const password = 'Aa9!' + randomBytes(12).toString('hex');
  const displayedName = role + 'Tester';
  const register = await call('register', { email, password, displayedName });
  if (register.status !== 201)
    throw new Error(role + ' registration failed: ' + register.status);
  const login = await call('login', { email, password });
  if (
    login.status !== 200 ||
    (await login.json()).data?.user?.displayedName !== displayedName
  )
    throw new Error(role + ' login verification failed');
  accounts[role + '_USER_EMAIL'] = email;
  accounts[role + '_USER_PASSWORD'] = password;
  accounts[role + '_USER_DISPLAY_NAME'] = displayedName;
}
if (mode) {
  const script =
    mode === 'coverage'
      ? ['scripts/coverage/cli.mjs', 'run']
      : ['node_modules/@playwright/test/cli.js', 'test'];
  const result = spawnSync(
    process.execPath,
    [...script, ...process.argv.slice(3)],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        ...accounts,
        ROLNOPOL_DEMO_MODE: 'configured',
        COVERAGE_APP_VERSION: health.data.version,
      },
    },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} else {
  const lines = Object.entries(accounts).map(
    ([name, value]) => name + '=' + value,
  );
  writeFileSync('.env', lines.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  process.stdout.write(
    'Two local test accounts verified. Saved configuration in .env.\n',
  );
}
