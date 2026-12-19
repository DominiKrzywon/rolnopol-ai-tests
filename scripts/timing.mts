import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

import { z } from 'zod';

const count = z.number().int().nonnegative();
const ms = z.number().nonnegative();
const suite = z.object({
  get suites(): z.ZodOptional<z.ZodArray<typeof suite>> {
    return z.array(suite).optional();
  },
  specs: z.array(
    z.object({
      tests: z.array(
        z.object({
          projectName: z.string(),
          results: z.array(z.object({ duration: ms })),
        }),
      ),
    }),
  ),
});

const reportSchema = z.object({
  config: z.object({
    workers: count,
    metadata: z.object({
      actualWorkers: count.optional(),
      coverage: z
        .object({
          fingerprint: z.string(),
          applicationVersion: z.string(),
          runId: z.string(),
        })
        .optional(),
    }),
  }),
  stats: z.object({
    startTime: z.string(),
    duration: ms,
    expected: count,
    unexpected: count,
    flaky: count,
    skipped: count,
  }),
  suites: z.array(suite),
});

type Report = z.infer<typeof reportSchema>;
type Timing = Report['stats'] &
  Partial<NonNullable<Report['config']['metadata']['coverage']>> & {
    total: number;
    workers: number;
    actualWorkers?: number;
    projects: Record<string, { tests: number; attemptMs: number }>;
  };

export function summarizeTiming(input: unknown): Timing {
  const { config, stats, suites } = reportSchema.parse(input);
  const projects = new Map<string, { tests: number; attemptMs: number }>();
  function visit(group: z.infer<typeof suite>): void {
    for (const spec of group.specs) {
      for (const test of spec.tests) {
        const row = projects.get(test.projectName) ?? {
          tests: 0,
          attemptMs: 0,
        };
        row.tests++;
        for (const result of test.results) row.attemptMs += result.duration;
        projects.set(test.projectName, row);
      }
    }
    group.suites?.forEach(visit);
  }
  suites.forEach(visit);
  const total = stats.expected + stats.unexpected + stats.skipped + stats.flaky;
  const collected = [...projects.values()].reduce(
    (sum, row) => sum + row.tests,
    0,
  );
  if (!total || total !== collected)
    throw new Error('Empty or inconsistent Playwright report');
  return {
    ...stats,
    total,
    workers: config.workers,
    actualWorkers: config.metadata.actualWorkers,
    ...config.metadata.coverage,
    projects: Object.fromEntries(projects),
  };
}

function seconds(value: number): string {
  return (value / 1000).toFixed(2) + ' s';
}

if (import.meta.main) {
  const data = summarizeTiming(
    JSON.parse(readFileSync('coverage-report/playwright-results.json', 'utf8')),
  );
  const env = process.env;
  const phases = {
    quality: Number(env.QUALITY_MS),
    preparation: Number(env.PREPARE_MS),
    coverageRun: Number(env.COVERAGE_MS),
  };
  const lines = [
    '## Playwright timing - ' + (env.CI_SUITE ?? 'full'),
    '',
    'Playwright: ' +
      seconds(data.duration) +
      ' | workers (actual / configured): ' +
      (data.actualWorkers ?? '?') +
      ' / ' +
      data.workers,
    '',
    'Tests: ' +
      data.total +
      ' | expected: ' +
      data.expected +
      ' | unexpected: ' +
      data.unexpected +
      ' | flaky: ' +
      data.flaky +
      ' | skipped: ' +
      data.skipped,
    '',
    ...Object.entries(phases)
      .filter(([, v]) => Number.isFinite(v))
      .map(([key, v]) => '- ' + key + ': ' + seconds(v)),
    '',
    '| Project | Tests | Sum of attempt durations |',
    '| --- | ---: | ---: |',
    ...Object.entries(data.projects).map(
      ([name, row]) =>
        '| ' + name + ' | ' + row.tests + ' | ' + seconds(row.attemptMs) + ' |',
    ),
    '',
    'Attempt durations can overlap. Playwright time is included in coverageRun.',
    '',
  ];
  const timing = {
    ...data,
    suite: env.CI_SUITE ?? 'full',
    phasesMs: phases,
    revision: env.GITHUB_SHA,
    workflowRun: env.GITHUB_RUN_ID,
    attempt: env.GITHUB_RUN_ATTEMPT,
    browserCacheHit:
      env.BROWSER_CACHE_HIT === undefined
        ? undefined
        : env.BROWSER_CACHE_HIT === 'true',
    outcome: env.TEST_OUTCOME,
  };
  writeFileSync(
    'coverage-report/timing.json',
    JSON.stringify(timing, null, 2) + '\n',
  );
  const markdown = lines.join('\n');
  process.stdout.write(markdown);
  if (env.GITHUB_STEP_SUMMARY)
    appendFileSync(env.GITHUB_STEP_SUMMARY, markdown);
}
