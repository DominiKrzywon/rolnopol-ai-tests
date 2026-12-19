import { appendFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { schedule } from './balance.mts';
import { stateSchema } from './ci-records.mts';

const env = process.env;
const history = process.argv[2]
  ? stateSchema.parse(JSON.parse(readFileSync(process.argv[2], 'utf8')))
  : null;
if (history && history.scope !== env.GITHUB_WORKFLOW_REF)
  throw new Error('Unexpected history scope');
const { plan, samples, costs } = schedule(
  history?.records ?? [],
  Number(env.CI_PLAYWRIGHT_WORKERS),
  env.COVERAGE_APP_VERSION,
  createRequire(import.meta.url)('@playwright/test/package.json').version,
);
const lines = [
  '## Matrix assignment',
  '',
  samples + ' eligible attempts. Three are needed to balance projects.',
  '',
  ...Object.entries(plan).map(
    ([suite, projects]) =>
      '- ' +
      suite +
      ' — ' +
      projects.join(', ') +
      (samples >= 3
        ? ' (' +
          (projects.reduce((sum, p) => sum + costs[p], 0) / 1000).toFixed(1) +
          ' s of summed test time)'
        : ''),
  ),
  '',
];
process.stdout.write(lines.join('\n'));
if (env.GITHUB_STEP_SUMMARY)
  appendFileSync(env.GITHUB_STEP_SUMMARY, lines.join('\n'));
if (env.GITHUB_OUTPUT)
  appendFileSync(env.GITHUB_OUTPUT, 'plan=' + JSON.stringify(plan) + '\n');
