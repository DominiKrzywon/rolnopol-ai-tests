import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { baseline, keyOf, recordSchema, updateHistory } from './ci-records.mts';
import { analyzeRuns, evidence, renderHistory } from './history.mjs';
import { buildSummary } from './summary.mjs';
import { renderSummaryHtml } from './summary-html.mjs';

export function makeRecord(source, env) {
  const { report, raw } = evidence(source);
  const { run, metrics } = report;
  const { provenance, matrix, stats } = run;
  const mode = matrix ? 'matrix' : 'full';
  const timing =
    matrix ??
    JSON.parse(readFileSync(path.join(source, 'timing.json'), 'utf8'));
  const suites = matrix?.suites ?? [timing];
  if (
    report.freshness !== 'current' ||
    env.CI_MODE !== mode ||
    env.GITHUB_SHA !== provenance.revision ||
    env.GITHUB_RUN_ID !== (matrix?.run ?? timing.workflowRun) ||
    env.GITHUB_RUN_ATTEMPT !== timing.attempt ||
    (!matrix &&
      (timing.suite !== 'full' ||
        timing.runId !== provenance.runId ||
        timing.revision !== env.GITHUB_SHA ||
        timing.fingerprint !== provenance.fingerprint)) ||
    (matrix &&
      (matrix.suites
        .map((s) => s.suite)
        .sort()
        .join(',') !== 'api,desktop,mobile' ||
        provenance.runId !== 'matrix-' + matrix.run + '-' + matrix.attempt))
  ) {
    throw new Error('History input does not match this workflow attempt');
  }
  // The schema keeps only the fields used for comparison. No logs, credentials or trace attachments.
  return recordSchema.parse({
    workflowRun: env.GITHUB_RUN_ID,
    attempt: env.GITHUB_RUN_ATTEMPT,
    mode,
    plan: matrix?.plan,
    revision: provenance.revision,
    fingerprint: provenance.fingerprint,
    applicationVersion: provenance.applicationVersion,
    playwrightVersion: raw.config.version ?? 'unknown',
    startTime: run.startTime,
    durationMs: run.durationMs,
    workers: run.workers,
    projects: run.projects,
    stats,
    globalErrorCount: run.globalErrorCount,
    setup: report.infrastructure.length,
    outcome:
      run.globalErrorCount ||
      stats.unexpected ||
      suites.some((s) => s.outcome !== 'success')
        ? 'failure'
        : 'success',
    suites,
    ...metrics,
    cases: report.cases
      .filter((c) => c.scope === 'included')
      .map((c) => ({ id: c.id, observations: c.execution.runs })),
  });
}

function analysisInput(r) {
  return {
    raw: { config: { version: r.playwrightVersion } },
    report: {
      run: {
        provenance: {
          runId: keyOf(r),
          revision: r.revision,
          fingerprint: r.fingerprint,
          applicationVersion: r.applicationVersion,
          command: [
            'coverage:run',
            r.mode,
            ...(r.plan ? [JSON.stringify(r.plan)] : []),
          ],
        },
        environment: 'GitHub Actions ' + r.mode,
        workers: r.workers,
        projects: r.projects,
        startTime: r.startTime,
        durationMs: r.durationMs,
        globalErrorCount: r.globalErrorCount,
      },
      infrastructure: { length: r.setup },
      cases: r.cases.map((item) => ({
        scope: 'included',
        id: item.id,
        execution: { runs: item.observations },
      })),
    },
  };
}

export function ciSummary(records) {
  const groups = analyzeRuns(records.map(analysisInput));
  const history = { schemaVersion: 1, groups };
  const summary = buildSummary(history);
  const byId = new Map(records.map((record) => [keyOf(record), record]));
  const rows = new Map(summary.runs.map((row) => [row.runId, row]));
  for (const group of groups) {
    const times = [];
    for (const run of group.runs) {
      const record = byId.get(run.runId);
      const {
        workflowRun,
        attempt,
        mode,
        workers,
        revision,
        applicationVersion,
        stats,
        confirmed,
        denominator,
        outcome,
        suites,
      } = record;
      rows.get(run.runId).ci = {
        workflowRun,
        attempt,
        mode,
        workers,
        revision,
        applicationVersion,
        stats,
        confirmed,
        denominator,
        outcome,
        suites,
        previousMedianMs: baseline(times),
        previousCount: times.length,
      };
      if (outcome === 'success' && !stats.skipped && !stats.flaky)
        times.push(run.durationMs);
    }
  }
  return { history, summary };
}

export function saveHistory({ source, previous, output, env }) {
  const scope = env.GITHUB_WORKFLOW_REF;
  if (!scope || !/^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPOSITORY))
    throw new Error('Missing GitHub workflow context');
  const current = makeRecord(source, env);
  const state = updateHistory(
    previous ?? { schemaVersion: 1, scope, records: [] },
    current,
    scope,
  );
  const { history, summary } = ciSummary(state.records);
  summary.repository = env.GITHUB_REPOSITORY;
  const latest = summary.runs.find((r) => r.runId === keyOf(current));
  const write = (name, body) => writeFileSync(path.join(output, name), body);
  mkdirSync(output, { recursive: true });
  write('history.md', renderHistory(history.groups));
  write('history.json', JSON.stringify(history));
  write('summary.json', JSON.stringify(summary, null, 2) + '\n');
  write('summary.html', renderSummaryHtml(summary));
  write('records.json', JSON.stringify(state));
  const median = latest.ci.previousMedianMs;
  const comparison =
    median === null
      ? 'No comparable successful attempts yet.'
      : 'Previous median ' +
        (median / 1000).toFixed(2) +
        ' s across ' +
        latest.ci.previousCount +
        ' comparable successful attempts.';
  const lines = [
    '## CI history · ' + state.records.length + ' attempts',
    '',
    comparison,
    '',
    '| Run / attempt | Mode | Workers per runner | Result | Expected | Unexpected | Confirmed | Playwright |',
    '| --- | --- | ---: | --- | ---: | ---: | ---: | ---: |',
    ...summary.runs
      .slice(-10)
      .reverse()
      .map(
        ({ ci, durationMs }) =>
          '| ' +
          [
            '[' +
              ci.workflowRun +
              ' / ' +
              ci.attempt +
              '](https://github.com/' +
              summary.repository +
              '/actions/runs/' +
              ci.workflowRun +
              '/attempts/' +
              ci.attempt +
              ')',
            ci.mode,
            ci.workers,
            ci.outcome,
            ci.stats.expected,
            ci.stats.unexpected,
            (ci.confirmed ?? 'N/A') + '/' + ci.denominator,
            (durationMs / 1000).toFixed(2) + ' s',
          ].join(' | ') +
          ' |',
      ),
    '',
    '### Stability signals · Comparable attempts · ' +
      summary.stability.runCount,
    '',
    ...(summary.stability.findings.length
      ? [
          '| Case | Project | Observation | Failed / executed | Retry recoveries |',
          '| --- | --- | --- | ---: | ---: |',
          ...summary.stability.findings
            .slice(0, 10)
            .map(
              (row) =>
                '| ' +
                [
                  row.id,
                  row.project,
                  row.signals.join(', '),
                  row.failures + '/' + row.executed,
                  row.retries,
                ].join(' | ') +
                ' |',
            ),
          '',
          'Top 10 by affected attempts. Each attempt counts once. Skips and interruptions are excluded.',
        ]
      : ['No failures or retry recoveries observed in this group.']),
    '',
    'Open summary.html in the history artifact for all retained attempts.',
    '',
  ];
  const message = lines.join('\n');
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, message);
  return message;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [source, output, previous] = process.argv.slice(2);
  if (!source || !output)
    throw new Error(
      'Use ci:history -- <coverage-directory> <output> [previous-records.json]',
    );
  process.stdout.write(
    saveHistory({
      source,
      output,
      previous: previous ? JSON.parse(readFileSync(previous, 'utf8')) : null,
      env: process.env,
    }),
  );
}
