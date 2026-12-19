# Public QA dashboard

[Open the live dashboard](https://dominikrzywon.github.io/rolnopol-ai-tests/) · [Scenario explorer](https://dominikrzywon.github.io/rolnopol-ai-tests/#coverage) · [Run history](https://dominikrzywon.github.io/rolnopol-ai-tests/#history)

The latest successful matrix run supplies the dashboard metrics. History
includes up to ten attempts, including failed attempts. For offline use,
open `docs/assets/portfolio.html` from a local checkout. That file shows
an archived local replay.

## Enable GitHub Pages

1. Open repository **Settings → Pages** and choose **GitHub Actions** as the source.
2. In **Settings → Secrets and variables → Actions → Variables**, create
   the repository variable `PORTFOLIO_ENABLED` with value `true`.
3. Dispatch **Playwright Tests** on `main` with `execution=matrix`.
   AI diagnostics are optional and can stay disabled.
4. Open **Publish QA portfolio** and follow the deployment URL.

Pages receives one standalone HTML file in a temporary GitHub Pages artifact.
The deployment job alone gets Pages write and OIDC permissions. Set the
variable to `false` to stop future updates. This does not unpublish an existing site.

## Data boundary

The generator selects catalog titles, case IDs, areas, layers, outcome labels,
project assignments, dates, counts and durations. CI history links use numeric
run and attempt IDs. No raw Playwright output, session files, traces, user
details, error messages or model responses are copied to the public directory.
The original Actions artifacts have their own visibility and retention policies.

## Local preview

Run `npm run portfolio:build -- --preview .local/matrix-report/coverage-report`
with an existing complete matrix report and the matching catalog. Open
`.local/portfolio-preview/index.html`. The local preview omits GitHub history
and CI links because local run IDs may be simulated. The checked-in screenshot
and downloadable snapshot are examples and are independent of live deployments.
