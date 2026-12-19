import { expect, test } from 'vitest';

import { summarizeTiming } from '../../scripts/timing.mjs';

const report = {
  config: { workers: 2, metadata: { actualWorkers: 2 } },
  stats: {
    startTime: '2026-12-01T10:00:00Z',
    duration: 1000,
    expected: 1,
    flaky: 1,
    unexpected: 0,
    skipped: 0,
  },
  suites: [
    {
      specs: [],
      suites: [
        {
          specs: [
            {
              tests: [
                { projectName: 'desktop', results: [{ duration: 900 }] },
                {
                  projectName: 'mobile',
                  results: [{ duration: 300 }, { duration: 500 }],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

test('keeps elapsed time separate from parallel attempts and retries', () => {
  const result = summarizeTiming(report);
  expect(result, 'Two projects and three attempts in one second').toMatchObject(
    {
      duration: 1000,
      total: 2,
      projects: {
        desktop: { tests: 1, attemptMs: 900 },
        mobile: { tests: 1, attemptMs: 800 },
      },
    },
  );
});

test('rejects a report missing the suites counted in stats', () => {
  const summarize = () => summarizeTiming({ ...report, suites: [] });
  expect(summarize, 'Missing suites must not look like a fast run').toThrow(
    'Empty or inconsistent Playwright report',
  );
});
