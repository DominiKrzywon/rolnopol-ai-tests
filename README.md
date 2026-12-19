# Rolnopol · QA Automation Framework

[![Playwright Tests](https://github.com/DominiKrzywon/rolnopol-ai-tests/actions/workflows/playwright-e2e-tests.yml/badge.svg?branch=main)](https://github.com/DominiKrzywon/rolnopol-ai-tests/actions/workflows/playwright-e2e-tests.yml)
[![Live dashboard](https://img.shields.io/badge/Live%20dashboard-126454?style=flat&logo=githubpages&logoColor=white)](https://dominikrzywon.github.io/rolnopol-ai-tests/)

[![Playwright](https://img.shields.io/badge/Playwright-247342?style=flat-square)](playwright.config.ts)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Zod](https://img.shields.io/badge/Zod-304B83?style=flat-square&logo=zod&logoColor=white)](tests/contract/marketplace.zod.contract.api.spec.ts)
[![Vitest](https://img.shields.io/badge/Vitest-475D18?style=flat-square&logo=vitest&logoColor=white)](tests/unit/)
[![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-1559A8?style=flat-square&logo=githubactions&logoColor=white)](.github/workflows/playwright-e2e-tests.yml)

How do you prove a marketplace purchase actually transferred ownership?
This framework exercises the [Rolnopol](https://github.com/jaktestowac/rolnopol)
application through browser and API tests. It tracks each business scenario
from a catalog entry to the execution evidence across three CI runners.

**[Open live dashboard](https://dominikrzywon.github.io/rolnopol-ai-tests/)** · [Run history](https://dominikrzywon.github.io/rolnopol-ai-tests/#history) · [Scenarios](https://dominikrzywon.github.io/rolnopol-ai-tests/#coverage) · [CI runs](https://github.com/DominiKrzywon/rolnopol-ai-tests/actions/workflows/playwright-e2e-tests.yml) · [Test strategy](docs/TEST_PLAN.md) · [Run locally](#quick-start)

[![Scenario dashboard showing runner timing and coverage by area from a sequential local matrix replay](docs/assets/runner-dashboard.png)](https://dominikrzywon.github.io/rolnopol-ai-tests/)

_The screenshot shows a sequential local replay. Click it for the latest successful CI matrix run._

## A test worth reviewing

Follow **TC-JOURNEY-002** from the [scenario catalog](docs/TEST_CASES.md)
to the [two-user purchase test](tests/auth/farm-setup.noauth.spec.ts).
The seller and buyer use separate browser contexts. The seller creates a field
and publishes an offer. The buyer funds the account and purchases that offer.
After the UI confirms the purchase, the test queries both accounts through the
API. The field must appear in the buyer's inventory and disappear from the seller's.

| Engineering question                                                 | Implementation                                                                                      |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| How can tests run concurrently without sharing a login?              | [User fixtures](src/fixtures/auth.fixture.ts) and [data factories](src/factories/user.factory.ts)   |
| What if a successful response has an invalid shape?                  | [Marketplace API contracts with Zod](tests/contract/marketplace.zod.contract.api.spec.ts)           |
| What if one runner omits a test or reports a different revision?     | [Scope and provenance checks](scripts/coverage/merge.mjs)                                           |
| How do we distinguish retries from inconsistent results across runs? | [Stability analysis](scripts/coverage/stability.mts) and [unit tests](tests/unit/stability.test.ts) |

## Interactive report

[Open the scenario explorer](https://dominikrzywon.github.io/rolnopol-ai-tests/#coverage) and search for
`TC-JOURNEY-002` to find the two-user purchase test. Select **Explore gaps**
on the [dashboard](https://dominikrzywon.github.io/rolnopol-ai-tests/) to see planned cases. The
[run history](https://dominikrzywon.github.io/rolnopol-ai-tests/#history) shows recent attempts and links to their
GitHub Actions results. [How the dashboard updates](docs/PORTFOLIO.md)

<details>
<summary>Preview the marketplace scenarios</summary>

[![Scenario explorer filtered to Marketplace](docs/assets/marketplace-cases.png)](https://dominikrzywon.github.io/rolnopol-ai-tests/#coverage)

</details>

## Execution evidence

[GitHub Actions run 50531388577](https://github.com/DominiKrzywon/rolnopol-ai-tests/actions/runs/50531388577)
used four workers per runner. The three Playwright jobs overlapped.

| API                | Desktop             | Mobile              | First Playwright start to last finish |
| ------------------ | ------------------- | ------------------- | ------------------------------------- |
| 49 passed · 4.13 s | 72 passed · 39.87 s | 35 passed · 52.21 s | **58.71 s**                           |

The 156 executions represent **154 unique test/project pairs** including
setup. Each runner repeated the health check. The run confirmed **125 of
126 catalog scenarios** with zero unexpected, flaky or skipped tests.
The remaining gap is `TC-CHART-001`. The timing excludes CI preparation
and report publishing. [Metric definitions](docs/REPORTING.md#metric-definitions)

## CI architecture

```mermaid
flowchart LR
  Q[Quality checks] --> P[Project planner]
  H[(Run history)] --> P
  P --> A[API runner]
  P --> D[Desktop runner]
  P --> M[Mobile runner]
  A & D & M --> V[Validate and merge]
  V --> H
  V --> C[Scenario dashboard]
  V -. Optional .-> T[AI failure triage]
```

The [planner](scripts/coverage/balance.mts) estimates project costs using
recent durations. With at least three eligible runs it evaluates 81 assignments
and keeps the original split unless another lowers the estimated peak load.
This is a scheduling estimate. Runner startup and browser contention can
change elapsed time. [How the matrix works](docs/REPORTING.md#multi-agent-ci)

## Test architecture

```mermaid
flowchart TD
  S[Scenario ID] --> UI[Desktop and mobile specs]
  S --> API[API and contract specs]
  UI --> PO[Page Objects]
  API --> Z[Zod schemas]
  UI & API --> F[Fixtures and user factories]
  F --> R[Rolnopol]
  PO --> R
  API --> C[API clients]
  C --> R
```

## Quick Start

Requires Git, Node.js 26 (matching CI) and npm. Both local execution and CI
start the application with npm on http://localhost:3000.

### 1. Install the tests

```sh
git clone https://github.com/DominiKrzywon/rolnopol-ai-tests.git
cd rolnopol-ai-tests
npm ci
npx playwright install --with-deps chromium webkit
```

### 2. Start the application

Keep a single checkout of Rolnopol 1.128.0 at
`../../rolnopol-app/rolnopol` relative to the test repository. Set `ROLNOPOL_DIR` to use another path.
For a fresh install only, run from the test repository:

```sh
git clone https://github.com/jaktestowac/rolnopol.git ../../rolnopol-app/rolnopol
git -C ../../rolnopol-app/rolnopol checkout --detach 224c68dd6c31d5f1f14308cca7e5352f7fa1a20e
git -C ../../rolnopol-app/rolnopol apply "$PWD/patches/rolnopol-cookie.patch" "$PWD/patches/rolnopol-local.patch"
npm ci --prefix ../../rolnopol-app/rolnopol
```

Run `npm start` from the test repository or `npm run start` from the patched app. The framework launcher checks the version, both
patches and port, then starts the local development database with immediate
writes on port 3000. The local E2E override requires the local app changes
to the development server and limiter. CI runs a disposable test database
on each runner. Check [service health](http://localhost:3000/api/v1/healthcheck).
Stop the server with Ctrl+C before starting another instance.

### 3. Configure the address

**Fresh accounts.** From a second terminal at the test repository root run
`npm run test:local` or `npm run coverage:local`. Both check the local
version, create and verify fresh DEMO and EMPTY accounts and pass them to
the test process without changing your existing `.env`. These commands use
`BASE_URL` from the shell or default to http://localhost:3000. CI uses
`coverage:local` on each runner. Generated accounts remain in the test
database until it resets.

Direct `npx playwright test` on localhost:3000 also prepares a fresh
DEMO login in the setup project. Set `ROLNOPOL_DEMO_MODE=configured`
to reuse an explicitly configured account. Local development data persists
across restarts. Stop any previous server occupying port 3000.

For a separate manual configuration, start the pinned application, then run
`npm run demo:setup` from the test repository root. This registers and verifies
two new test users and creates a Git-ignored `.env` for that database.
The command refuses to overwrite an existing file. After a test-mode restart, prefer the fresh-account commands above. Alternatively, copy `.env.example` to `.env` in your editor. Keep
`BASE_URL=http://localhost:3000`. Account fields may stay empty for the two
checks below: the login test creates its own user. `.env` is Git-ignored.

If overriding the address in a terminal, use the syntax for your shell:

| Shell       | Command                                   |
| ----------- | ----------------------------------------- |
| Windows CMD | `set BASE_URL=http://localhost:3000`      |
| PowerShell  | `$env:BASE_URL = 'http://localhost:3000'` |
| Bash        | `export BASE_URL=http://localhost:3000`   |

### 4. Run the first checks

Run from the test repository:

```sh
npm run coverage:run -- --project=health-check
npm run coverage:run -- --project=no-auth-tests --grep "should display correct user data after login"
```

Expect one passing healthcheck, then two passing tests (login and its healthcheck
dependency). Open `coverage-report/index.html` for the latest scenario report.
Each execution replaces the latest results.

## Multi-agent CI

Open **Actions → Playwright Tests → Run workflow**. Choose `matrix` for
three runners with isolated Rolnopol instances or `full` for one runner.
The worker count applies per runner. The planner uses recent successful
matrix runs when `balance` is enabled. AI diagnostics are optional.

After a successful matrix run, extract `rolnopol-combined` and open
`coverage-report/index.html`. Use **Matrix results** to compare timings
and open individual Playwright reports. Extract `rolnopol-history` for
`summary.html`. See the [CI architecture guide](docs/REPORTING.md#multi-agent-ci)
for the execution flow, temporary artifacts and billing.

## Everyday commands

| Task                   | Command                                              |
| ---------------------- | ---------------------------------------------------- |
| Start patched app      | `npm run app:start`                                  |
| Fresh test accounts    | `npm run coverage:local`                             |
| Pixel 5 navigation     | `npm run coverage:run -- --project=mobile-pixel-5`   |
| iPhone 13 navigation   | `npm run coverage:run -- --project=mobile-iPhone-13` |
| Quality checks         | `npm run check:ci`                                   |
| TypeScript unit tests  | `npm run test:unit`                                  |
| Watch unit tests       | `npm run test:unit:watch`                            |
| Live staff API tests   | `npm run test:staff:live`                            |
| Validate scenario IDs  | `npm run coverage:validate`                          |
| Open Playwright report | `npm run test:report`                                |

Vitest runs the helper and schema tests in `tests/unit`. To run one file,
use `npm run test:unit -- tests/unit/balance.test.ts`. For real HTTP responses,
start Rolnopol and set `BASE_URL` as described above. The live staff tests
create their own users and validate both empty and populated lists.

For manual setup of the full suite, fill the `DEMO_USER_*` and `EMPTY_USER_*` values from
`.env.example` with accounts matching your application instance, then run
`npm run coverage:run`. Use an instance intended for testing: tests create and
modify data. Mobile profiles emulate browsers, not physical phones.

CI runs the Vitest suite immediately after installing dependencies. This checks
the tracked `.env.example`, configuration access, and response contracts
without account credentials or a running server.
The [workflow](.github/workflows/playwright-e2e-tests.yml) starts manually and uses
the same pinned application source and patch, started through npm, with its own
account settings; local `.env` is not uploaded. Run test commands in a second
terminal from the test repository root.

## Scenario Coverage Report

[Scenarios and planned gaps](docs/TEST_CASES.md)
are maintained only in TEST_CASES. The report shows collected tests and execution
evidence; collection does not establish a pass. See [reporting](docs/REPORTING.md)
for archives, freshness, filters and the optional application-code coverage pilot.

## Documentation

- [Test plan](docs/TEST_PLAN.md): strategy, scope and completion criteria.
- [Test cases](docs/TEST_CASES.md): scenario IDs, planned gaps and mobile selection.
- [Coding standards](docs/CODING_STANDARDS.md): test structure and conventions.
- [Decisions](docs/DECISION_LOG.md): agreed project choices.
- [Reporting](docs/REPORTING.md): commands, outputs and history.

## Agent Skills

[Skill catalog](docs/AGENT_SKILLS.md) and
[shared context](.agents/skills/CONTEXT.md) describe the learning workflow.
Project documentation lives in `docs/`. Personal notes are local and are not required to run this repository.
