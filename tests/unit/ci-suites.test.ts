import { expect, test } from 'vitest';

import { projectArgs } from '../../scripts/coverage/suites.mjs';

test('keeps the default full run unfiltered', () => {
  expect(projectArgs()).toEqual([]);
});

test('splits all seven target projects once and lets Playwright resolve dependencies', () => {
  const args = ['api', 'desktop', 'mobile'].flatMap((suite) =>
    projectArgs(suite),
  );
  expect(args.sort()).toEqual([
    '--project=api-tests',
    '--project=demo-user-tests',
    '--project=isolated-user-tests',
    '--project=mobile-iPhone-13',
    '--project=mobile-pixel-5',
    '--project=no-auth-tests',
    '--project=smoke-tests',
  ]);
});

test('rejects unknown suites before running tests', () => {
  expect(() => projectArgs('typo')).toThrow('Unknown CI_SUITE');
});
