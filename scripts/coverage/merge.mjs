import { appendFileSync, cpSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { summarizeTiming } from '../timing.mts';
import { flattenResults } from './model.mjs';
import { loadPlaywrightLinks } from './playwright-links.mjs';
import {
  checkScope,
  defaultPlan,
  matrixSuites,
  suiteProjects,
  validatePlan,
} from './suites.mts';

export function combine(parts, inventory, identity) {
  const plan = validatePlan(
    parts.api?.run.config.metadata.coverage.plan ?? defaultPlan,
  );
  const keys = inventory.tests.map(
    (t) => t.project + ':' + (t.infrastructure ? 'setup' : t.caseIds[0]),
  );
  const unique = new Set();
  const projects = new Map();
  const suites = [];
  const errors = [];
  const rows = [];
  const runIds = new Set();
  const totals = { expected: 0, unexpected: 0, skipped: 0, flaky: 0 };
  let start = Infinity;
  let end = -Infinity;
  let version;
  let workers;
  let healthChecks = 0;
  for (const suite of matrixSuites) {
    const part = parts[suite];
    if (!part) throw new Error('Missing artifact: ' + suite);
    const { run, timing } = part;
    const data = summarizeTiming(run);
    const provenance = run.config.metadata.coverage;
    const snapshot = inventory.snapshot;
    version ??= data.applicationVersion;
    workers ??= data.workers;
    if (
      JSON.stringify(validatePlan(provenance.plan ?? defaultPlan)) !==
        JSON.stringify(plan) ||
      !data.runId ||
      runIds.has(data.runId) ||
      timing.runId !== data.runId ||
      timing.suite !== suite ||
      timing.workflowRun !== identity.run ||
      timing.attempt !== identity.attempt ||
      !snapshot.revision ||
      timing.revision !== snapshot.revision ||
      provenance.revision !== snapshot.revision ||
      data.fingerprint !== snapshot.fingerprint ||
      timing.fingerprint !== data.fingerprint ||
      !version ||
      version === 'unknown' ||
      data.applicationVersion !== version ||
      timing.applicationVersion !== version ||
      run.config.version !== parts.api.run.config.version ||
      data.workers !== workers ||
      timing.workers !== workers ||
      !['failure', 'success'].includes(timing.outcome)
    ) {
      throw new Error(
        suite + ': inconsistent revision, source, application or run metadata',
      );
    }
    runIds.add(data.runId);
    const entries = flattenResults(run);
    if (
      entries.some(
        (entry) =>
          !entry.results.length ||
          (entry.status === 'expected' &&
            !entry.results.some(
              (result) => result.status === entry.expectedStatus,
            )),
      )
    )
      throw new Error(suite + ': invalid attempt evidence');
    const observed = entries.map((test) => {
      const ids = test.annotations.filter((a) => a.type === 'case-id');
      const setup = test.projectName === 'setup-demo-user';
      if (
        setup
          ? ids.length ||
            !test.annotations.some(
              (a) => a.type === 'coverage-role' && a.description === 'setup',
            )
          : ids.length !== 1
      )
        throw new Error(suite + ': invalid test annotations');
      if (test.projectName === 'health-check') healthChecks++;
      return test.projectName + ':' + (setup ? 'setup' : ids[0].description);
    });
    checkScope(suite, keys, observed, plan);
    observed.forEach((key) => unique.add(key));
    for (const name of suiteProjects(suite, plan)) {
      const project = run.config.projects.find((p) => p.name === name);
      if (!project || project.repeatEach !== 1)
        throw new Error(suite + ': invalid project ' + name);
      projects.set(name, project);
    }
    for (const key of Object.keys(totals)) {
      if (
        entries.filter((t) => t.status === key).length !== data[key] ||
        timing[key] !== data[key]
      )
        throw new Error(suite + ': inconsistent ' + key + ' count');
      totals[key] += data[key];
    }
    if (data.total !== timing.total)
      throw new Error(suite + ': inconsistent total count');
    const timestamp = Date.parse(data.startTime);
    if (
      !Number.isFinite(timestamp) ||
      data.duration !== timing.duration ||
      data.startTime !== timing.startTime
    )
      throw new Error(suite + ': invalid timing');
    start = Math.min(start, timestamp);
    end = Math.max(end, timestamp + data.duration);
    errors.push(...run.errors);
    if (timing.outcome === 'failure' && !run.errors.length && !data.unexpected)
      errors.push({ message: suite + ' command failed' });
    rows.push({
      ...run.stats,
      suite,
      runId: data.runId,
      outcome: timing.outcome,
      total: data.total,
      phasesMs: timing.phasesMs,
    });
    // Preserve each observation, including every runner's health check.
    function tag(group) {
      for (const spec of group.specs || [])
        for (const test of spec.tests) test.matrixSuite = suite;
      group.suites?.forEach(tag);
    }
    run.suites.forEach(tag);
    suites.push(...run.suites);
  }
  if (unique.size !== keys.length || healthChecks !== matrixSuites.length)
    throw new Error('Incomplete matrix scope');
  const matrix = {
    ...identity,
    plan,
    executions: rows.reduce((n, r) => n + r.total, 0),
    unique: unique.size,
    healthChecks,
    suites: rows,
  };
  const coverage = {
    ...inventory.snapshot,
    applicationVersion: version,
    runId: 'matrix-' + identity.run + '-' + identity.attempt,
    command: ['npm', 'run', 'coverage:merge'],
  };
  const run = {
    config: {
      workers,
      version: parts.api.run.config.version,
      projects: [...projects.values()],
      metadata: { environment: 'Matrix', coverage },
    },
    stats: {
      ...totals,
      startTime: new Date(start).toISOString(),
      duration: end - start,
    },
    errors,
    suites,
  };
  return { run, matrix };
}

export async function mergeArtifacts(input, destination, inventory) {
  const parts = {};
  const links = [];
  const names = readdirSync(input);
  let identity;
  for (const suite of matrixSuites) {
    const matches = names.filter((name) =>
      name.startsWith('rolnopol-' + suite + '-'),
    );
    if (matches.length !== 1)
      throw new Error(
        'Expected one artifact for ' + suite + ', found ' + matches.length,
      );
    const [, runId, attempt] =
      /^(\d+)-(\d+)$/.exec(
        matches[0].slice(('rolnopol-' + suite + '-').length),
      ) || [];
    identity ??= {
      run: process.env.GITHUB_RUN_ID || runId,
      attempt: process.env.GITHUB_RUN_ATTEMPT || attempt,
    };
    if (!runId || runId !== identity.run || attempt !== identity.attempt)
      throw new Error('Mixed workflow runs or attempts: ' + suite);
    const dir = path.join(input, matches[0]);
    const read = (name) =>
      JSON.parse(
        readFileSync(path.join(dir, 'coverage-report', name + '.json'), 'utf8'),
      );
    const run = read('playwright-results');
    parts[suite] = { run, timing: read('timing'), dir };
    const html = await loadPlaywrightLinks(
      path.join(dir, 'playwright-report/index.html'),
      run,
    );
    if (html.status !== 'matched')
      throw new Error(suite + ': Playwright HTML ' + html.status);
    links.push(...html.tests.map((t) => ({ ...t, matrixSuite: suite })));
  }
  const combined = combine(parts, inventory, identity);
  for (const suite of matrixSuites)
    cpSync(
      path.join(parts[suite].dir, 'playwright-report'),
      path.join(destination, 'playwright-report', suite),
      { recursive: true },
    );
  return { ...combined, links: { status: 'matched', tests: links } };
}

export function publishSummary(report) {
  const { matrix, stats, globalErrorCount } = report.run;
  const { confirmed, denominator, implemented } = report.metrics;
  const lines = [
    '## Matrix results',
    '',
    matrix.executions +
      ' executions · ' +
      matrix.unique +
      ' unique test/project pairs including setup · ' +
      matrix.healthChecks +
      ' health checks',
    '',
    '| Suite | Expected | Unexpected | Flaky | Skipped | Time |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...matrix.suites.map(
      (r) =>
        '| ' +
        [
          r.suite,
          r.expected,
          r.unexpected,
          r.flaky,
          r.skipped,
          (r.duration / 1000).toFixed(2) + ' s',
        ].join(' | ') +
        ' |',
    ),
    '',
    'Implemented ' +
      implemented +
      '/' +
      denominator +
      ' · Confirmed ' +
      (confirmed ?? 'N/A') +
      '/' +
      denominator +
      ' · Global errors ' +
      globalErrorCount,
    '',
    'Open coverage-report/index.html in the extracted combined artifact.',
    '',
  ];
  const markdown = lines.join('\n');
  process.stdout.write(markdown);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  if (
    stats.unexpected ||
    globalErrorCount ||
    matrix.suites.some((row) => row.outcome !== 'success')
  )
    process.exitCode = 1;
}
