import { readFileSync } from 'node:fs';

import { parse } from 'dotenv';
import { afterEach, expect, test, vi } from 'vitest';

vi.mock('dotenv/config', () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test('the example provides each supported setting exactly once', async () => {
  vi.stubEnv('BASE_URL', 'http://example.test');
  const { ENV } = await import('../../src/config/env.config');
  const expectedKeys = Object.getOwnPropertyNames(ENV).sort();
  const template = readFileSync(
    new URL('../../.env.example', import.meta.url),
    'utf8',
  );
  const assignments = template
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  const keys = assignments.map((line, index) => {
    const parsedKeys = Object.keys(parse(line));
    expect(
      parsedKeys.length,
      `Expected an assignment on template entry ${index + 1}`,
    ).toBe(1);
    return parsedKeys[0];
  });
  const settings = parse(template);

  expect(
    keys.sort(),
    'Template keys should match the runtime configuration',
  ).toEqual(expectedKeys);
  expect(settings.BASE_URL, 'Quick-start Rolnopol URL').toBe(
    'http://localhost:3000',
  );
  for (const key of expectedKeys.filter((key) => key !== 'BASE_URL')) {
    expect(
      settings[key] === '',
      `Example account field ${key} should be empty`,
    ).toBe(true);
  }
});

test('builds the API URL before any account settings are needed', async () => {
  vi.stubEnv('BASE_URL', '  http://example.test:3100  ');
  vi.stubEnv('DEMO_USER_EMAIL', undefined);
  const expected = 'http://example.test:3100/api/v1';

  const { BASE_API_URL, ENV } = await import('../../src/config/env.config');

  expect(BASE_API_URL, 'API endpoint derived from the trimmed origin').toBe(
    expected,
  );
  expect(
    () => ENV.DEMO_USER_EMAIL,
    'Missing account setting on first access',
  ).toThrow('Missing or empty environment variable: DEMO_USER_EMAIL');
});

test.each([undefined, '', '   '])(
  'rejects an absent or blank base URL (%s)',
  async (input) => {
    vi.stubEnv('BASE_URL', input);
    const expected = 'Missing or empty environment variable: BASE_URL';

    const result = import('../../src/config/env.config');

    await expect(
      result,
      'Startup diagnostic must identify BASE_URL',
    ).rejects.toThrow(expected);
  },
);
