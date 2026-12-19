import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderReport } from './html.mjs';
import { mergeArtifacts, publishSummary } from './merge.mjs';
import {
  buildReport,
  parseCatalog,
  validateCoverageReport,
  validateInventory,
} from './model.mjs';
import { loadPlaywrightLinks } from './playwright-links.mjs';
import { sourceSnapshot } from './snapshot.mjs';
import { projectArgs, validatePlan } from './suites.mts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const merging = process.argv[2] === 'merge';
const matrixOutput = path.join(root, '.local', 'matrix-report');
// A second local merge must not mix traces with an earlier report.
const destination = !merging
  ? root
  : existsSync(matrixOutput)
    ? mkdtempSync(matrixOutput + '-')
    : matrixOutput;
const output = path.join(destination, 'coverage-report');
const inventoryFile = path.join(output, 'inventory.json');
const resultsFile = path.join(output, 'playwright-results.json');
const command = process.argv[2];
const args = process.argv.slice(3);
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file, value) =>
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n');

function playwright(arguments_, environment) {
  const result = spawnSync(
    process.execPath,
    [
      path.join(root, 'node_modules/@playwright/test/cli.js'),
      'test',
      ...arguments_,
    ],
    { cwd: root, env: environment, stdio: 'inherit', shell: false },
  );
  if (result.error) throw result.error;
  return result.status ?? 1;
}

function collect() {
  mkdirSync(output, { recursive: true });
  if (existsSync(inventoryFile)) unlinkSync(inventoryFile);
  // --list never runs fixtures. Avoid loading .env or needing real accounts.
  const environment = {
    ...process.env,
    BASE_URL: 'http://localhost:3000',
    DOTENV_CONFIG_PATH: path.join(output, 'disabled-dotenv'),
    COVERAGE_CONTEXT: JSON.stringify(sourceSnapshot(root)),
    COVERAGE_INVENTORY: inventoryFile,
  };
  for (const key of Object.keys(environment)) {
    if (/^(?:DEMO|EMPTY)_USER_/.test(key)) delete environment[key];
  }
  const code = playwright(
    ['--list', '--reporter=./scripts/coverage/reporter.mjs'],
    environment,
  );
  if (code !== 0 || !existsSync(inventoryFile))
    throw new Error(`Collection failed (${code})`);
  const inventory = readJson(inventoryFile);
  validateInventory(parseCatalog(read('docs/TEST_CASES.md')), inventory);
  process.stdout.write(
    `Collected ${inventory.tests.length} tests; ${inventory.tests.filter((test) => test.infrastructure).length} setup entries.\n`,
  );
  return inventory;
}

async function generate(resultPath, combined) {
  const plan = read('docs/TEST_PLAN.md');
  const catalog = read('docs/TEST_CASES.md');
  const reporting = read('docs/REPORTING.md');
  const readme = read('README.md');
  const standards = read('docs/CODING_STANDARDS.md');
  const inventory = readJson(inventoryFile);
  const run = resultPath ? readJson(resultPath) : null;
  const report = buildReport(
    parseCatalog(catalog),
    inventory,
    run,
    sourceSnapshot(root),
    combined?.links ??
      (await loadPlaywrightLinks(
        path.join(root, 'playwright-report/index.html'),
        run,
      )),
  );
  if (combined) report.run.matrix = combined.matrix;
  report.documents = {
    readme,
    testPlan: plan,
    codingStandards: standards,
    reporting,
    // Scenarios are already rendered from report.cases; retain their guide once.
    scenarioGuide: catalog.replace(
      /<!-- coverage-catalog:start -->[\s\S]*?<!-- coverage-catalog:end -->/,
      '',
    ),
  };
  validateCoverageReport(report);
  writeJson(path.join(output, 'coverage.json'), report);
  writeFileSync(
    path.join(output, 'index.html'),
    renderReport(report, readme, plan, standards, {
      historyAvailable:
        !merging &&
        existsSync(
          path.join(root, 'playwright-report-ci/learning-history/summary.html'),
        ),
    }),
  );
  if (combined) publishSummary(report);
  process.stdout.write(
    `Report: ${path.join(output, 'index.html')}\nImplemented: ${report.metrics.implemented}/${report.metrics.denominator}; result freshness: ${report.freshness}\n`,
  );
}

async function main() {
  if (merging) {
    if (args.length !== 1)
      throw new Error('Use npm run coverage:merge -- <artifact-directory>');
    const inventory = collect();
    const combined = await mergeArtifacts(
      path.resolve(args[0]),
      destination,
      inventory,
    );
    writeJson(resultsFile, combined.run);
    writeJson(path.join(output, 'matrix.json'), combined.matrix);
    await generate(resultsFile, combined);
  } else if (command === 'collect' || command === 'validate') {
    if (args.length)
      throw new Error(
        `${command} does not accept filters; inventory must be complete.`,
      );
    collect();
  } else if (command === 'verify') {
    if (args.length) throw new Error('verify does not accept arguments');
    validateCoverageReport(readJson(path.join(output, 'coverage.json')));
    process.stdout.write('Coverage JSON is valid.\n');
  } else if (command === 'report') {
    let resultPath = existsSync(resultsFile) ? resultsFile : null;
    if (args.length) {
      if (args.length === 1 && args[0] === '--no-results') resultPath = null;
      else if (args.length === 2 && args[0] === '--results')
        resultPath = path.resolve(args[1]);
      else
        throw new Error(
          'Use report [--no-results | --results path/to/results.json]',
        );
    }
    await generate(resultPath);
  } else if (command === 'run') {
    if (
      args.some(
        (arg) =>
          /^-[cu]/.test(arg) ||
          /^--(?:list|reporter|config|ui|help|version|update-snapshots|ignore-snapshots)(?:=|$)/.test(
            arg,
          ),
      )
    ) {
      throw new Error(
        'coverage:run requires the repository config and reporters; list/UI/config/reporter/snapshot-update overrides are unsupported.',
      );
    }
    const plan = process.env.CI_PLAN
      ? validatePlan(JSON.parse(process.env.CI_PLAN))
      : undefined;
    const projects = projectArgs(process.env.CI_SUITE, plan);
    const workers = process.env.CI_PLAYWRIGHT_WORKERS ?? '1';
    if (!['1', '2', '4'].includes(workers)) {
      throw new Error('CI_PLAYWRIGHT_WORKERS must be 1, 2 or 4');
    }
    collect();
    if (existsSync(resultsFile)) unlinkSync(resultsFile);
    const arguments_ = [
      `--workers=${workers}`,
      '--retries=0',
      '--update-snapshots=none',
      ...projects,
      ...args,
    ];
    const context = {
      ...sourceSnapshot(root),
      runId: randomUUID(),
      plan,
      command: ['playwright', 'test', ...arguments_],
      applicationVersion: process.env.COVERAGE_APP_VERSION || 'unknown',
    };
    const code = playwright(arguments_, {
      ...process.env,
      COVERAGE_CONTEXT: JSON.stringify(context),
      PLAYWRIGHT_JSON_OUTPUT_FILE: resultsFile,
      PLAYWRIGHT_HTML_OPEN: 'never',
    });
    // Generate even after test failure, preserving Playwright's exit code.
    await generate(existsSync(resultsFile) ? resultsFile : null);
    if (code === 0 && !existsSync(resultsFile)) {
      throw new Error(
        'Playwright exited successfully but produced no JSON results.',
      );
    }
    process.exitCode = code;
  } else {
    throw new Error(
      'Usage: node scripts/coverage/cli.mjs collect|validate|verify|run|report|merge',
    );
  }
}

main().catch((error) => {
  process.stderr.write(`Coverage: ${error.message}\n`);
  process.exitCode = 1;
});
