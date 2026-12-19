import { expect, test } from 'vitest';

import { checkScope, projectArgs } from '../../scripts/coverage/suites.mjs';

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

const inventory = [
  'health-check:health',
  'api-tests:case',
  'mobile-pixel-5:case',
];
test('checks only the assigned suite and its dependencies', () => {
  expect(() =>
    checkScope('api', inventory, ['api-tests:case', 'health-check:health']),
  ).not.toThrow();
});
test('rejects missing health checks', () => {
  expect(() => checkScope('api', inventory, ['api-tests:case'])).toThrow(
    'missing results: health-check:health',
  );
});
test('rejects duplicate results even when counts agree', () => {
  expect(() =>
    checkScope('api', inventory, ['api-tests:case', 'api-tests:case']),
  ).toThrow('duplicate result');
});
