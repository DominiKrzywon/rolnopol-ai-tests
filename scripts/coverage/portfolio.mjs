import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { escapeHtml as esc } from './html.mjs';
import { parseCatalog } from './model.mjs';
import { validatePlan } from './suites.mts';

const read = (file) => readFileSync(file, 'utf8');
const json = (file) => JSON.parse(read(file));
const preview = process.argv[2] === '--preview';
const base = preview ? process.argv[3] : '.local/matrix-report/coverage-report';
const report = json(base + '/coverage.json');
const { matrix, workers, durationMs, stats } = report.run;
const { implemented, denominator, confirmed } = report.metrics;
const repo = 'https://github.com/DominiKrzywon/rolnopol-ai-tests';
const plan = validatePlan(matrix.plan);
const number = (n) => {
  if (!Number.isFinite(n) || n < 0) throw new Error('Invalid public metric');
  return n;
};
const sec = (n) => (number(n) / 1000).toFixed(2) + ' s';
const date = (t) => new Date(t).toISOString().slice(0, 10);
const current = matrix.run + '-' + matrix.attempt;
if (
  report.freshness !== 'current' ||
  !durationMs ||
  stats.unexpected ||
  report.run.globalErrorCount ||
  (!preview &&
    (matrix.run !== process.env.GITHUB_RUN_ID ||
      matrix.attempt !== process.env.GITHUB_RUN_ATTEMPT ||
      report.run.provenance.revision !== process.env.GITHUB_SHA))
)
  throw new Error('Expected a complete matching matrix report');
const history = preview
  ? []
  : json('playwright-report-ci/ci-history/summary.json').runs;
if (!preview && !history.some((row) => row.runId === current))
  throw new Error('Missing current history entry');
const catalog = parseCatalog(read('docs/TEST_CASES.md')).filter(
  (c) => c.scope === 'included',
);
if (catalog.length !== denominator) throw new Error('Catalog mismatch');
const rows = catalog
  .map((c) => {
    const item = report.cases.find((i) => i.id === c.id);
    const state = !item.implemented
      ? 'Planned'
      : item.execution.status === 'passed'
        ? 'Passed'
        : 'Review';
    return { c, state };
  })
  .sort((a, b) => a.c.id.localeCompare(b.c.id));
const areas = [...new Set(catalog.map((c) => c.area))].sort();
const lanes = matrix.suites
  .map((s) => {
    const start = number(
      Date.parse(s.startTime) - Date.parse(report.run.startTime),
    );
    if (!Object.hasOwn(plan, s.suite)) throw new Error('Unknown runner');
    return `<div class="lane"><b>${s.suite === 'api' ? 'API' : esc(s.suite)}</b><div class="track"><div style="margin-left:${(100 * start) / durationMs}%;width:${(100 * number(s.duration)) / durationMs}%"></div></div><strong>${sec(s.duration)}</strong><small>${number(s.total)} tests · ${plan[s.suite].map(esc).join(' / ')}</small></div>`;
  })
  .join('');
const link = (id) => {
  if (!/^[1-9]\d*-[1-9]\d*$/.test(id)) throw new Error('Invalid run ID');
  return repo + '/actions/runs/' + id.replace('-', '/attempts/');
};
const timeline = history
  .slice(-10)
  .reverse()
  .map(
    (r) =>
      `<tr><td><a href="${link(r.runId)}">${date(r.date)} ↗</a></td><td>${r.ci.mode === 'matrix' ? 'Matrix' : 'Full'}</td><td>${number(r.ci.workers)}</td><td>${number(r.ci.stats.unexpected)}</td><td>${sec(r.durationMs)}</td></tr>`,
  )
  .join('');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Rolnopol · QA engineering portfolio</title><style>
*{box-sizing:border-box}body{margin:0;background:#f1f4ef;color:#143d34;font:15px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}main,nav{max-width:1160px;margin:auto;padding:0 28px}header{background:#103b33;color:white}nav,.flex{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}nav{padding-block:20px}nav b{letter-spacing:2px}a{color:#126454;text-underline-offset:4px}nav a{color:white;text-decoration:none}a:hover{text-decoration:underline}nav span,.eyebrow{font:700 12px monospace;letter-spacing:1.6px;text-transform:uppercase}nav span{color:#bef098}h1{font-size:clamp(34px,5vw,56px);line-height:1.1;letter-spacing:-.05em;margin:10px 0}h2{font-size:22px;margin:0 0 12px;letter-spacing:-.03em}p{margin:6px 0;color:#516c62}section{margin:20px 0}.intro{margin:34px 0 24px}.metrics,.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.grid{grid-template-columns:1.6fr 1fr}article,.panel{background:white;border:1px solid #d6e0d9;border-radius:16px;padding:22px}article:first-child{background:#123f35;color:#c3ef99}article strong{display:block;font-size:33px;letter-spacing:-.04em}article span,small{font-size:13px}small{color:#567166}.lane{display:grid;align-items:center;grid-template-columns:76px 1fr 78px;gap:6px 10px;margin:18px 0}.lane b{text-transform:capitalize}.lane strong{text-align:right}.lane small{grid-column:2/-1}.track{background:#e8eee8;border-radius:8px;overflow:hidden}.track div{height:13px;background:#1a836c;border-radius:8px}.lane:nth-of-type(3) .track div{background:#4269b6}.area{display:grid;grid-template-columns:100px 1fr 58px;align-items:center;gap:10px;margin:9px 0;font-size:14px}.area b{text-align:right}.area .track div{height:7px}.area.gap .track{background:#ffd9a1}input,select{background:white;border:1px solid #b5c8bf;padding:10px;color:inherit;font:inherit;border-radius:8px;max-width:100%}input{width:320px}.table{overflow:auto}table{border-collapse:collapse;width:100%;text-align:left}th,td{border-bottom:1px solid #dee6df;padding:11px 8px}th{font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#506a61}td:first-child{white-space:nowrap;font-family:monospace}mark{background:#e0f6e5;color:#15553a;padding:4px 10px;border-radius:18px;font-size:13px}mark.warn{background:#ffe5bd;color:#773a00}footer{margin:24px 0 60px}.scroll{max-height:520px;overflow:auto}thead{position:sticky;top:0;background:white}
@media(max-width:850px){.grid{grid-template-columns:1fr}.metrics{grid-template-columns:1fr 1fr}main,nav{padding-inline:14px}article,.panel{padding:14px}article strong{font-size:25px}.lane{grid-template-columns:60px 1fr 70px;font-size:13px}.area{grid-template-columns:90px 1fr 55px}}
</style></head><body>
<header><nav><b>ROLNOPOL <span>/ QA LAB</span></b><div class="flex"><a href="#coverage">Scenarios</a>${preview ? '' : '<a href="#history">History</a>'}<a href="${repo}/blob/main/docs/REPORTING.md#multi-agent-ci">Architecture ↗</a><a href="${repo}">Source ↗</a></div></nav></header>
<main><section class="intro"><div class="eyebrow">Playwright / TypeScript · ${preview ? 'Local matrix replay' : 'GitHub Actions'} · ${date(report.run.startTime)} UTC</div>
<h1>Scenario coverage</h1><p>From account creation to marketplace settlement across API, desktop and mobile.</p></section>
<section class="metrics"><article>Confirmed scenarios<strong>${number(confirmed)} / ${number(denominator)}</strong><span>${((100 * confirmed) / denominator).toFixed(2)}% of the catalog</span></article><article>Unique entries<strong>${number(matrix.unique)}</strong><span>${number(matrix.executions)} executions including setup</span></article><article>Playwright span<strong>${sec(durationMs)}</strong><span>First start to last finish</span></article><article>Unexpected results<strong>${number(stats.unexpected)}</strong><span>${number(stats.flaky)} flaky · ${number(stats.skipped)} skipped</span></article></section>
<section class="grid"><div class="panel"><h2>Runner timeline</h2><small>${number(workers)} workers per runner · ${preview ? 'Sequential local jobs' : 'Shared time axis'} · ${number(matrix.healthChecks)} health checks</small>${lanes}</div>
<div class="panel"><h2>Implementation by area</h2>${areas
  .map((area) => {
    const list = rows.filter((x) => x.c.area === area),
      n = list.filter((x) => x.state !== 'Planned').length;
    return `<div class="area ${n < list.length ? 'gap' : ''}">${esc(area)}<div class="track"><div style="width:${(100 * n) / list.length}%"></div></div><b>${n} / ${list.length}</b></div>`;
  })
  .join(
    '',
  )}<small>${number(denominator - implemented)} planned · <a href="#coverage" id="gaps">Explore gaps ↓</a></small></div></section>
${preview ? '' : `<section class="panel" id="history"><div class="flex"><h2>Recent test runs</h2><a href="${link(current)}">Open source run ↗</a></div><div class="table"><table><thead><tr><th>Date UTC</th><th>Mode</th><th>Workers</th><th>Unexpected</th><th>Span</th></tr></thead><tbody>${timeline}</tbody></table></div></section>`}
<section class="panel" id="coverage"><div class="flex"><h2>Scenario explorer</h2><div class="flex"><input type="search" aria-label="Search scenarios" placeholder="Search by ID, area or scenario"><select aria-label="Result"><option value="">All results</option><option>Passed</option><option>Planned</option><option>Review</option></select></div></div><p id="count" aria-live="polite"></p>
<div class="scroll"><table><thead><tr><th>Case ID</th><th>Area</th><th>Scenario</th><th>Layer</th><th>Result</th></tr></thead><tbody>${rows.map(({ c, state }) => `<tr data-state="${state}"><td>${esc(c.id)}</td><td>${esc(c.area)}</td><td>${esc(c.scenario)}</td><td>${esc(c.layer)}</td><td><mark class="${state === 'Passed' ? '' : 'warn'}">${state}</mark></td></tr>`).join('')}</tbody></table></div></section>
<footer>Coverage measures the <a href="${repo}/blob/main/docs/TEST_CASES.md">scenario catalog</a>. A single scenario can run in multiple browser projects. <a href="${repo}/blob/main/docs/TEST_PLAN.md">Test strategy ↗</a></footer></main>
<script>
const q=document.querySelector('input'),s=document.querySelector('select'),rows=document.querySelectorAll('[data-state]');
function filter(){let n=0;for(const row of rows){row.hidden=!!(s.value&&s.value!==row.dataset.state)||!row.textContent.toLowerCase().includes(q.value.toLowerCase().trim());if(!row.hidden)n++}document.querySelector('#count').textContent=n+' of '+rows.length+' scenarios';document.querySelector('.scroll').scrollTop=0}
q.oninput=s.onchange=filter;document.querySelector('#gaps').onclick=()=>{q.value='';s.value='Planned';filter()};filter();
</script></body></html>`;
mkdirSync('.local', { recursive: true });
if (!preview) mkdirSync('.local/portfolio');
else mkdirSync('.local/portfolio-preview', { recursive: true });
writeFileSync(
  preview
    ? '.local/portfolio-preview/index.html'
    : '.local/portfolio/index.html',
  html,
);
