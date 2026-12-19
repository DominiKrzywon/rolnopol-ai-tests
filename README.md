# Rolnopol ATF

Playwright and TypeScript tests for the Rolnopol learning application: API,
desktop UI and selected mobile browser profiles. Start with a healthcheck and
login test; the full suite also needs configured demo accounts.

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

Use the same application commit and cookie patch as CI. From the test repository,
prepare the application once (the ignored `.local` directory keeps its data):

```sh
git clone https://github.com/jaktestowac/rolnopol.git .local/rolnopol
git -C .local/rolnopol checkout --detach fb7fd89f4473f841cfa1560ce4979fe11b81bf6e
git -C .local/rolnopol apply ../../patches/rolnopol-cookie.patch
npm ci --prefix .local/rolnopol
```

Stop any previous application or container using port 3000. In Windows CMD,
start the application in its own terminal:

```cmd
cd .local\rolnopol
set NODE_ENV=test
set PORT=3000
npm run start
```

Use Ctrl+C to stop it; repeat only these start commands next time. On Linux,
run `NODE_ENV=test PORT=3000 npm run start` from `.local/rolnopol`. Open
[healthcheck](http://localhost:3000/api/v1/healthcheck): expect `healthy` and
version `1.126.0`. The app is at [localhost:3000](http://localhost:3000).
The shared patch omits false cookie attributes, fixing `secure=false` on HTTP.
This is version 1.126.0 with a local patch, not an unchanged upstream release.

### 3. Configure the address

For a fresh local setup, start the pinned application, then run
`npm run demo:setup` from the test repository root. This registers and verifies
two new test users and creates a Git-ignored `.env` for that database.
The command refuses to overwrite an existing file. Keep the same database
when restarting the app. Alternatively, copy `.env.example` to `.env` in your editor. Keep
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

## Everyday commands

| Task                   | Command                                              |
| ---------------------- | ---------------------------------------------------- |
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
