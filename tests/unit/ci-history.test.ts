import { expect, test } from 'vitest';

import { schedule } from '../../scripts/coverage/balance.mjs';
import {
  baseline,
  type CiRecord,
  historyLimit,
  updateHistory,
} from '../../scripts/coverage/ci-records.mjs';
import { defaultPlan, validatePlan } from '../../scripts/coverage/suites.mjs';

const scope = 'workflow@refs/heads/main';
const empty = { schemaVersion: 1, scope, records: [] };
function record(n: number): CiRecord {
  return {
    workflowRun: String(n),
    attempt: '1',
    mode: 'full',
    revision: 'a'.repeat(40),
    fingerprint: 'b'.repeat(64),
    startTime: new Date(n * 1000).toISOString(),
    durationMs: 10,
    workers: 1,
    applicationVersion: '1.0',
    playwrightVersion: '1.58',
    projects: [{ name: 'desktop', retries: 0, repeatEach: 1 }],
    stats: { expected: 1, unexpected: 0, flaky: 0, skipped: 0 },
    globalErrorCount: 0,
    setup: 0,
    outcome: 'success',
    implemented: 1,
    confirmed: 1,
    denominator: 1,
    suites: [{ suite: 'full', duration: 10, outcome: 'success' }],
    cases: [
      {
        id: 'TC-1',
        observations: [
          {
            project: 'desktop',
            status: 'passed',
            durationMs: 10,
            attempts: [],
          },
        ],
      },
    ],
  };
}

test('replays are idempotent and GitHub re-runs remain distinct', () => {
  const first = updateHistory(empty, record(1), scope);
  expect(updateHistory(first, record(1), scope)).toEqual(first);
  expect(
    updateHistory(first, { ...record(1), attempt: '2' }, scope).records,
  ).toHaveLength(2);
  expect(() =>
    updateHistory(first, { ...record(1), workers: 4 }, scope),
  ).toThrow(/Conflicting/);
  expect(() => updateHistory(first, record(2), 'another')).toThrow(/branch/);
  expect(() =>
    updateHistory(
      { ...first, records: [record(1), record(1)] },
      record(2),
      scope,
    ),
  ).toThrow(/Duplicate/);
});
test('retains the newest attempts in time order and strips unrelated data', () => {
  const previous = {
    ...empty,
    records: Array.from({ length: historyLimit }, (_, i) =>
      record(historyLimit - i),
    ),
  };
  const next = { ...record(historyLimit + 1), logs: 'private' };
  const state = updateHistory(previous, next, scope);
  expect(state.records).toHaveLength(historyLimit);
  expect(state.records[0]).toEqual(record(2));
  expect(state.records.at(-1)).not.toHaveProperty('logs');
});
test('uses a median only when comparable attempts exist', () => {
  expect(baseline([])).toBeNull();
  expect(baseline([8, 1, 7])).toBe(7);
  expect(baseline([8, 1, 7, 3])).toBe(5);
});

test('balances whole projects only after three matching complete samples', () => {
  // Approximate project costs in seconds from CI run #49.
  const seconds: Record<string, number> = {
    'api-tests': 5,
    'smoke-tests': 8,
    'demo-user-tests': 1,
    'no-auth-tests': 77,
    'isolated-user-tests': 78,
    'mobile-pixel-5': 42,
    'mobile-iPhone-13': 144,
  };
  const rows = [1, 2, 3].map((n) => {
    const r = record(n);
    r.mode = 'matrix';
    r.cases = [
      {
        id: 'TC-SAMPLE',
        observations: Object.values(defaultPlan)
          .flat()
          .map((project) => ({
            project,
            status: 'passed',
            durationMs: seconds[project] * 1000,
            attempts: [],
          })),
      },
    ];
    return r;
  });
  const plan = (workers: number) =>
    schedule(
      rows,
      workers,
      rows[0].applicationVersion,
      rows[0].playwrightVersion,
    );
  expect(plan(4).samples).toBe(0);
  expect(plan(1).plan).not.toEqual(defaultPlan);
  const chosen = plan(1).plan;
  expect(Object.values(chosen).flat().sort()).toEqual(
    Object.values(defaultPlan).flat().sort(),
  );
  expect(chosen.desktop).toContain('demo-user-tests');
  expect(chosen.api).not.toContain('isolated-user-tests');
  expect(() =>
    validatePlan({ ...chosen, api: ['api-tests', 'api-tests'] }),
  ).toThrow(/assignment/);
  rows[0].outcome = 'failure';
  expect(plan(1).plan).toEqual(defaultPlan);
});
