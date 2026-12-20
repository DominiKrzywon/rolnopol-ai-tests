# Reports and execution evidence

Open `coverage-report/index.html` for scenario metrics, filters, and per-case
execution details. **Implemented** means a catalog scenario has a collected test;
**Confirmed** requires passing evidence matching the current source in every
required project. This measures scenarios, not application code coverage.

The standalone HTML includes the README, test plan, coding standards, reporting
instructions and catalog guide. Catalog links open the Scenarios table; guide
links open the relevant section. The scenario table is rendered once from
TEST_CASES.md, alongside collected tests and execution evidence.

Use **History** to open the archived-run summary and **Latest scenario coverage**
to return. **Run details** keeps timing and setup results; full data is in JSON.
**Source metadata missing** means the saved run cannot confirm the current source,
even if its observed tests passed. Use `coverage:run` for new evidence.

Run these commands separately, in order, from the repository root:

```bash
npm run coverage:run
npm run coverage:archive
npm run coverage:summary
```

`coverage:run` writes execution evidence and generates the latest report even
when tests fail; its command still returns a failing exit code. After a failed
run, start `coverage:archive` as a separate command to archive those failures,
then run `coverage:summary` to refresh the history. Do not start another test run
before archiving, because it replaces the latest execution results.

If `coverage:archive` says that a completed run with provenance is required,
the normalized coverage report may be missing or stale even though the raw
Playwright results remain. Recover the latest run before starting another one:

```bash
npm run coverage:collect
npm run coverage:report
npm run coverage:archive
npm run coverage:summary
```

This rebuilds the report from the current inventory and saved Playwright results;
it does not rerun tests. Archive only when those saved results are still from the
run you intend to keep. If the raw results have been replaced or removed, that
run cannot be reconstructed from the summary alone.

| Output                                               | Purpose                                                         |
| ---------------------------------------------------- | --------------------------------------------------------------- |
| `coverage-report/index.html`                         | Latest scenario report and embedded project documentation       |
| `playwright-report/index.html`                       | Playwright execution details and traces                         |
| `playwright-report-ci/learning-history/summary.html` | Archived runs, changes in scope/source, and case outcome labels |
| `playwright-report-ci/learning-history/summary.json` | Compact data for the same history                               |

In the history list, unsuccessful cases have `-fail`, `-flaky`, or `-skip`
labels. Fail counts unsuccessful tests; global errors concern the run itself.
Counts include repetitions; setup and excluded cases are omitted.

### How report updates work

`coverage:run` runs the full suite, or filters passed after `--`, with one worker
and zero retries by default. It replaces the latest results and generates the
report even after test failures. `npm test` and editor runs do not provide the
complete reporting/archiving workflow. Archive before the next execution.

`coverage:summary` refreshes JSON, HTML, and the terminal table from existing
archives; it does not run or archive tests. `coverage:history` exposes detailed
comparison groups. Archives are local, Git-ignored, and have no automatic expiry.

To refresh documentation without running tests, use `npm run coverage:collect`
then `npm run coverage:report`. Source or documentation edits can make saved
results stale; regeneration does not turn them into new passing evidence.
Scenario metadata is maintained in [TEST_CASES](TEST_CASES.md).

## Metric definitions

Automation coverage = included IDs with a collected test / all included IDs.
Execution confirmation = included IDs passing in every collected project /
all included IDs, only for matching source fingerprints and no global run errors.
No denominator means no percentage. Missing or stale results mean no current
confirmation, not zero failures. Setup and excluded cases are shown separately.

Retries and repetitions are attempts, not new scenarios. Results retain passed,
failed, flaky, skipped, not-run, interrupted, partial, and expected-failure states.
A passing subset of required projects is partial. A mixture of pass and fail
observations is shown as flaky; this describes that run, not its root cause.
Expected failures do not confirm correct application behavior. Skips explicitly
annotated by Playwright are separated from cases not executed after setup failure.

An ID only proves a declared mapping. Review assertions before interpreting a
passing test as evidence; known weaknesses remain visible in the Notes column.

## Source and freshness

The tooling in `scripts/coverage/` preserves failing exit codes and does not
merge separate executions. Health scenarios remain in scope; setup is separate.

The source fingerprint includes test and helper code, report tooling, config,
package files, the embedded documents and the scenario catalog. A Git revision
alone cannot identify local uncommitted edits. Application version is optional run metadata supplied with
`COVERAGE_APP_VERSION`; it is omitted from the compact history summary.
Freshness compares saved evidence with current source inputs. No historical trend or
release threshold is inferred from one run.

## Application Code Coverage

An optional backend pilot is separate from scenario coverage:

```bash
npm run coverage:app-code
```

Requires Node.js 26 and an adjacent `../rolnopol` checkout with dependencies
(or `-- --app path/to/rolnopol`). Runs farm/financial API specs against a temporary
application copy and writes `coverage-report/app-code/index.html`,
`summary.json`, and `lcov.info`. Its scope is 14 backend files, excluding the
frontend; it also replaces the latest scenario results.

[Back to setup](../README.md)

## CI timing

Run **Playwright Tests** manually in GitHub Actions. Open the run summary
for the timing table. The usual artifact contains
`coverage-report/timing.json`. Locally, `npm run ci:timing` reads the last
`coverage-report/playwright-results.json` and replaces only the timing file.
Check its start time and scope before interpreting the result.

1. `quality` measures checkout through catalog validation on the first runner.
2. `preparation` measures checkout, installs and app startup through the
   health check on the second runner.
3. `coverageRun` measures the entire coverage command, including collection,
   Playwright and report generation. The original exit code is preserved.
4. Playwright's `duration` is part of that command. Project totals add all
   attempt durations, including retries. Attempts can overlap. Test counts
   include setup and skipped tests. JSON durations are in milliseconds.
5. The timing step also runs after a failed test command. Missing, empty or
   inconsistent input fails that step. The existing artifact step still runs.

Use the Actions run duration for end-to-end time including job transitions
and artifact upload. Local reports lack CI phase measurements.
For a baseline, take the median of three successful full runs on the same
revision and application version with one worker, zero retries and matching
cache state. Compare test counts, skips and failures before comparing speed.
Keep failed runs visible for stability analysis.

### Comparing worker counts

Choose **Playwright workers per runner** in the manual workflow. The default
is one. Two and four are experiments on the same runner and application.
The workflow passes `CI_PLAYWRIGHT_WORKERS` to `coverage:run`. Local runs
default to one when it is unset. Retries stay at zero.

Run the same revision three times at one worker first. Investigate failures
before increasing to two, then four. Compare actual and configured worker
counts, duration, attempt totals and failures per project. With no retries,
zero flaky results cannot rule out failures across runs. Keep one worker if
higher concurrency causes failures or does not improve median duration.

## Multi-agent CI

The manual **Playwright Tests** workflow coordinates independent GitHub
Actions runners. Each runner starts its own copy of Rolnopol and database.
Playwright workers run tests inside a runner. With three runners and four
workers each, up to twelve workers can execute at once.

| Stage       | What happens                                                          | Where to look                        |
| ----------- | --------------------------------------------------------------------- | ------------------------------------ |
| Quality     | Vitest, formatting, lint, types, report checks and catalog validation | Quality summary                      |
| Assignment  | Restore branch history and select a validated project split           | Matrix assignment                    |
| Execution   | Run health checks and assigned projects against isolated apps         | Per-runner timing                    |
| Aggregation | Check run, attempt, source, versions, assignments and completeness    | Combined scenario report             |
| Analysis    | Retain history, compare durations and flag changes in outcomes        | CI history and Stability signals     |
| Optional AI | Summarize selected failure statistics in Polish when enabled          | AI triage                            |
| Cleanup     | Remove the three temporary uploads after successful publication       | Remove intermediate matrix artifacts |

Download **rolnopol-combined** and extract the whole archive. Open
`coverage-report/index.html` and select **Matrix results**. The runner
names link to native Playwright reports with traces. Each bar starts at
the runner's actual Playwright start relative to the earliest start.
Preparation and the coverage command have separate clocks. For trends,
extract **rolnopol-history** and open `summary.html`.

Three health checks add two extra executions of one test/project pair.
For example, 156 executions can represent 154 unique pairs including
setup. Several projects can cover the same scenario. The catalog counts
that scenario once and excludes setup from its denominator.

### Artifact lifecycle

Matrix suite uploads are temporary and expire after one day. A separate
job with Actions write access and no checkout verifies the combined artifact
ID and the three names for this run and attempt before removing the inputs.
It skips cleanup when tests or aggregation fail. If cleanup is unavailable,
the uploads expire normally. After removal, rerun all jobs to recreate the
inputs. Full runs keep one report and one history artifact. Report retention
is 30 days and history requests 90 days, subject to repository policy.

The [Playwright Blob Reporter](https://playwright.dev/docs/test-sharding)
supports merging native reports. This workflow uses JSON for case IDs,
scope and provenance checks and keeps each runner's original HTML links.
A blob-based pipeline would still transfer intermediate artifacts.

### Billing

Standard GitHub-hosted runners in public repositories have free compute.
Review [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
when changing repository visibility or runner size. Check **Billing and licensing**
under personal account settings for usage and budgets. AI requests use a
separate OpenAI API account.

### Splitting projects across runners

The manual workflow defaults to `full`. Select `matrix` for three independent
jobs after quality checks. Each starts a clean Rolnopol instance. The worker
count applies to each job. Start with one per runner. In the default split, API covers API and
contract specs, desktop covers smoke, authenticated, public and isolated
browser tests, and mobile covers both device profiles.

Each job uploads its own `rolnopol-<suite>-<run>-<attempt>` artifact even
after test failures. Job summaries show the suite. A failing suite leaves
the workflow red while the other jobs continue. Each suite runs its own
health check and desktop runs demo setup. Do not sum coverage percentages
or treat one partial report as full confirmation. After the three jobs, **Combined scenario report** validates the artifacts
and uploads `rolnopol-combined-<run>-<attempt>`. Extract the whole archive and
open `coverage-report/index.html`. The table links to each original Playwright
report. Case details link to the matching test in that suite.

The combined report keeps every execution, including a health check per
runner. A scenario is confirmed only when all required observations pass.
Matrix duration spans the earliest Playwright start to the latest finish.
`matrix.json` contains per-suite results and timing. A failed suite still
produces a combined report when evidence is complete. Missing artifacts,
mixed revisions or attempts and missing tests fail aggregation. Rerun all
jobs together to obtain a complete attempt.

For a local merge with retained inputs, extract each suite into its own original artifact name
under `.local/matrix-input` on the same revision with matching sources.
Run `npm run coverage:merge -- .local/matrix-input` and open
`.local/matrix-report/coverage-report/index.html`. If that directory already exists, the command prints a new output path and preserves the earlier report.

To reproduce one job locally in PowerShell, set `$env:CI_SUITE='desktop'`,
run `npm run coverage:run`, then use `Remove-Item Env:CI_SUITE`.
The other supported selections are `api`, `mobile` and `full`.

## CI run history

1. Run **Playwright Tests** on the desired branch. In `full` mode the test
   job records the report after upload. In `matrix` mode **Combined scenario
   report** records the merged evidence once, after all three suites.
2. The local action in `.github/actions/ci-history` uses the read-only Actions
   token to find the newest retained history artifact for this workflow and
   ref. Only `records.json` is extracted. The first run starts an empty
   window. Earlier individual reports and local archives are not imported.
3. `npm run ci:history` checks the current report against Playwright JSON,
   timing, revision, run ID and attempt. It keeps up to 50 attempts in
   chronological order. A re-run gets its own attempt number. Replaying the
   same input is idempotent. Conflicting records, invalid previous data and
   download errors fail the history step without replacing the snapshot.
4. The local history analyzer groups observations by case and project under
   matching conditions. The baseline is the median Playwright time of earlier
   successful attempts with the same revision, source fingerprint, mode,
   workers, projects, application and Playwright versions, with zero skipped
   or flaky tests. A new commit starts a new comparison group. Matrix time
   spans the first start to the last finish, excluding runner preparation.
5. Open **CI history** in the job summary for the latest ten attempts and
   links to GitHub. Download and extract
   `rolnopol-history-<ref-hash>-<run-id>-<attempt>`, then open `summary.html`.
   Expand **Execution details** for suite times and the baseline. Playwright
   totals include setup and repeated health checks. Confirmed coverage counts
   distinct scenarios. See `summary.json` for rows and `history.md` or
   `history.json` for grouped observations.

Complete failed test runs remain visible. Cancellation or missing evidence
can leave a gap. For a matrix re-run choose **Re-run all jobs** to keep
all three suites on one attempt. Result indicates the test outcome, not
the status of unrelated workflow steps.

Each history artifact requests 90 days of retention, subject to repository
limits. New snapshots carry older entries forward within the 50-attempt
window. If no snapshot remains, the next run starts over. Snapshots contain
identifiers, versions, outcomes, counts and timings. Raw errors, attachments,
session data and Playwright traces are excluded. Local `coverage:archive`,
`coverage:history` and `coverage:summary` remain independent.

## Stability signals

Open `summary.html` after `npm run coverage:summary` or download the CI
history artifact. The latest run selects a comparison group using the
conditions above. The panel and `summary.json` list findings for each
case ID and project in that group. CI shows the ten with the most affected
attempts. Expand a row to identify those attempts.

Each workflow attempt counts once per case and project. A failure takes
precedence over passes in the same attempt. Mixed repetitions (for example
the three matrix health checks) are labelled separately from passes and
failures across attempts. A flaky Playwright result is a retry recovery.
Skipped, absent, interrupted and expected-failure results do not contribute
to the denominator. The displayed failure percentage is failed attempts
divided by attempts with a pass, failure or recovery. A single failure is
listed separately. Signals describe observations and do not fail the job or
assign a root cause. The default CI command disables retries.

## Adaptive matrix and advisory diagnostics

For matrix execution, `balance` defaults to enabled. The quality job restores
the branch history and uses up to ten successful matrix attempts matching
application version, Playwright version and workers. Scheduling can learn
across commits. It requires three complete samples without skips or retries.
With less evidence or balancing disabled it keeps the original split.

Each project's cost is the median of summed test durations per attempt.
These sums estimate work, not wall-clock seconds. API, demo with its login
dependency and iPhone stay on their original runners. The planner evaluates
81 assignments and excludes the 27 that place isolated-user-tests on the API
runner to reduce concurrent farm writes. It only changes the split
when the highest estimated load decreases. Review **Matrix assignment** in
the quality summary. The merge validates the plan from every runner. Timing
comparisons and stability signals separate different assignments.

`ai_diagnostics` is off by default. To enable it, configure the GitHub
Actions secret `OPENAI_API_KEY` and variable `OPENAI_MODEL` for the
workflow, then select the checkbox on dispatch. This can incur API usage
charges. After history generation, the Responses API receives at most
15 failed or flaky case IDs, project names, outcome categories, historical
counts and the global error count. The request asks for Polish triage with
storage disabled. Raw errors, URLs, credentials, screenshots and traces
are omitted. Clean results skip inference. Missing configuration, timeouts
and provider failures leave the test result unchanged. Treat the AI job
summary as hypotheses to verify against the trace.
