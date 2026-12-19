import assert from 'node:assert/strict';
import test from 'node:test';

import { diagnose, evidenceForModel } from './diagnose.mjs';
import { combine } from './merge.mjs';
import { matrixSuites, suiteProjects } from './suites.mts';

const identity = { run: '40', attempt: '1' };
const snapshot = { revision: 'abc', fingerprint: 'test-source' };
const inventory = {
  snapshot,
  tests: [...new Set(matrixSuites.flatMap((s) => suiteProjects(s)))].map(
    (project) => ({
      project,
      infrastructure: project === 'setup-demo-user',
      caseIds: [project],
    }),
  ),
};
function fixture(plan) {
  return Object.fromEntries(
    matrixSuites.map((suite, index) => {
      const projects = suiteProjects(suite, plan).map((name) => ({
        name,
        repeatEach: 1,
      }));
      const tests = projects.map((p) => ({
        projectName: p.name,
        status: 'expected',
        expectedStatus: 'passed',
        annotations:
          p.name === 'setup-demo-user'
            ? [{ type: 'coverage-role', description: 'setup' }]
            : [{ type: 'case-id', description: p.name }],
        results: [{ duration: 5, status: 'passed' }],
      }));
      const stats = {
        startTime: new Date(index * 100).toISOString(),
        duration: 1000,
        expected: tests.length,
        skipped: 0,
        flaky: 0,
        unexpected: 0,
      };
      const coverage = {
        ...snapshot,
        runId: suite,
        plan,
        applicationVersion: '1.128.0',
      };
      return [
        suite,
        {
          timing: {
            ...stats,
            ...coverage,
            suite,
            total: tests.length,
            workflowRun: '40',
            attempt: '1',
            workers: 1,
            outcome: 'success',
          },
          run: {
            config: { metadata: { coverage }, workers: 1, projects },
            errors: [],
            stats,
            suites: [{ specs: [{ tests }] }],
          },
        },
      ];
    }),
  );
}

test('overlapping suites preserve repeated health checks and calculate elapsed time', () => {
  const { run, matrix } = combine(fixture(), inventory, identity);
  assert.equal(run.stats.duration, 1200);
  assert.equal(matrix.unique, 9);
  assert.equal(matrix.executions, 11);
  assert.equal(matrix.healthChecks, 3);
  assert.equal(run.config.projects.length, 9);
});
test('a failed health check remains visible alongside two passes', () => {
  const parts = fixture();
  const { run, timing } = parts.mobile;
  const health = run.suites[0].specs[0].tests[0];
  health.status = 'unexpected';
  health.results[0].status = 'failed';
  for (const target of [timing, run.stats]) {
    target.expected--;
    target.unexpected++;
  }
  timing.outcome = 'failure';
  const merged = combine(parts, inventory, identity);
  assert.equal(merged.run.stats.unexpected, 1);
  assert.equal(merged.run.suites[2].specs[0].tests[0].matrixSuite, 'mobile');
});
for (const [label, mutate] of [
  ['missing runner', (p) => delete p.api],
  ['wrong attempt', (p) => (p.desktop.timing.attempt = '2')],
  [
    'stale fingerprint',
    (p) => (p.api.run.config.metadata.coverage.fingerprint = 'other'),
  ],
  [
    'wrong application',
    (p) => (p.mobile.run.config.metadata.coverage.applicationVersion = 'other'),
  ],
  ['wrong commit', (p) => (p.api.timing.revision = 'other')],
  [
    'unknown test',
    (p) =>
      (p.api.run.suites[0].specs[0].tests[1].annotations[0].description =
        'other'),
  ],
]) {
  test('rejects ' + label, () => {
    const parts = fixture();
    mutate(parts);
    assert.throws(
      () => combine(parts, inventory, identity),
      /Missing artifact|inconsistent|unexpected or duplicate/,
    );
  });
}

test('diagnostics only send bounded case evidence and preserve results on provider errors', async () => {
  const raw = fixture().api.run;
  const entry = raw.suites[0].specs[0].tests[1];
  entry.status = 'unexpected';
  entry.annotations = [{ type: 'case-id', description: 'TC-AUTH-003' }];
  entry.results = [
    { status: 'failed', error: { message: '429 private-data' } },
  ];
  const input = evidenceForModel({ stability: { findings: [] } }, raw);
  assert.deepEqual(input.failures[0].categories, ['rate-limit']);
  assert.match(await diagnose(input, {}), /No request sent/);
  const env = { OPENAI_API_KEY: 'fake', OPENAI_MODEL: 'test' };
  const outcome = await diagnose(input, env, async (url, request) => {
    assert.ok(!request.body.includes('private-data'));
    assert.equal(JSON.parse(request.body).store, false);
    return Response.json({
      output: [
        { content: [{ type: 'output_text', text: 'Check throttling' }] },
      ],
    });
  });
  assert.equal(outcome, 'Check throttling');
  assert.match(
    await diagnose(input, env, async () => new Response(null, { status: 429 })),
    /HTTP 429/,
  );
  assert.match(
    await diagnose({ failures: [], globalErrors: 0 }, env, async () => {
      throw new Error();
    }),
    /No request sent/,
  );
});

test('merges redistributed projects only when every runner reports the same assignment', () => {
  const plan = {
    api: ['api-tests', 'no-auth-tests'],
    desktop: ['demo-user-tests', 'isolated-user-tests', 'smoke-tests'],
    mobile: ['mobile-iPhone-13', 'mobile-pixel-5'],
  };
  const parts = fixture(plan);
  const { matrix } = combine(parts, inventory, identity);
  assert.deepEqual(matrix.plan, plan);
  assert.equal(matrix.unique, 9);
  delete parts.mobile.run.config.metadata.coverage.plan;
  assert.throws(() => combine(parts, inventory, identity), /inconsistent/);
});
