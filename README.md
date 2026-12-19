# Rolnopol ATF

Playwright and TypeScript tests for the Rolnopol learning application: API,
desktop UI and selected mobile browser profiles. Start with a healthcheck and
login test. Local runs prepare a demo account automatically.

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
