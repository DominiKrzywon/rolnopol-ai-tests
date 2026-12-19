import { afterEach, expect, test, vi } from 'vitest';

import localDemo from '../../src/config/local-demo';

afterEach(() => vi.unstubAllEnvs());

function run(baseURL: string, mode?: string, ci?: string): void {
  vi.stubEnv('CI', ci);
  vi.stubEnv('ROLNOPOL_DEMO_MODE', mode);
  vi.stubEnv('DEMO_USER_EMAIL', 'existing@example.com');
  vi.stubEnv('DEMO_USER_DISPLAY_NAME', 'Existing');
  vi.stubEnv('DEMO_USER_PASSWORD', 'test-only');
  localDemo({ projects: [{ use: { baseURL } }] });
}

test('direct localhost launch prepares a new demo account for setup', () => {
  run('http://localhost:3000');
  expect(process.env.ROLNOPOL_DEMO_MODE).toBe('register');
  expect(process.env.DEMO_USER_EMAIL).toMatch(
    /^demo-[a-f0-9]{20}@example\.com$/,
  );
});
test('leaves explicit accounts, CI and non-local targets unchanged', () => {
  run('http://localhost:3000', 'configured');
  expect(process.env.DEMO_USER_EMAIL).toBe('existing@example.com');
  run('http://localhost:3000', undefined, 'true');
  expect(process.env.DEMO_USER_EMAIL).toBe('existing@example.com');
  run('https://example.test');
  expect(process.env.DEMO_USER_EMAIL).toBe('existing@example.com');
});
