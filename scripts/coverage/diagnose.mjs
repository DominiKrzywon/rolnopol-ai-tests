import { appendFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { flattenResults } from './model.mjs';
import { matrixSuites, suiteProjects } from './suites.mts';

const known = new Set(matrixSuites.flatMap((s) => suiteProjects(s)));
function category(result) {
  const message = result.error?.message ?? '';
  if (/too many requests|\b429\b/i.test(message)) return 'rate-limit';
  if (/strict mode violation/i.test(message)) return 'ambiguous-locator';
  if (/invalid credentials|authentication failed/i.test(message))
    return 'authentication';
  if (/ECONNREFUSED|ERR_CONNECTION|ENOTFOUND/i.test(message))
    return 'connection';
  if (result.status === 'timedOut' || /timeout.*exceeded/i.test(message))
    return 'timeout';
  if (/expect\(/.test(message)) return 'assertion';
  return 'unknown';
}

export function evidenceForModel(summary, raw) {
  const failures = [];
  for (const test of flattenResults(raw)) {
    if (!['unexpected', 'flaky'].includes(test.status)) continue;
    const id = test.annotations.find((a) => a.type === 'case-id')?.description;
    const project = known.has(test.projectName) ? test.projectName : 'other';
    const finding = summary.stability.findings.find(
      (f) => f.id === id && f.project === project,
    );
    failures.push({
      id: /^TC-[A-Z0-9-]{1,48}$/.test(id) ? id : 'setup-or-other',
      project,
      status: test.status,
      categories: [
        ...new Set(
          test.results.filter((r) => r.status !== 'passed').map(category),
        ),
      ],
      failedAttempts: finding?.failures ?? 0,
      executedAttempts: finding?.executed ?? 0,
    });
    if (failures.length === 15) break;
  }
  return { globalErrors: raw.errors?.length ?? 0, failures };
}

export async function diagnose(input, env, send = fetch) {
  if (!input.failures.length && !input.globalErrors)
    return 'No unexpected tests, retry recoveries or global errors. No request sent.';
  if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL)
    return 'Missing OPENAI_API_KEY or OPENAI_MODEL. No request sent.';
  try {
    const response = await send('https://api.openai.com/v1/responses', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: 'Bearer ' + env.OPENAI_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.OPENAI_MODEL,
        store: false,
        max_output_tokens: 1200,
        instructions:
          'Provide concise Playwright triage in Polish. Group failures by project and category. Separate observations from hypotheses. Cite case IDs. Give a verification step per hypothesis. No raw logs are available. Do not invent causes, URLs, credentials or commands. Use plain text.',
        input: JSON.stringify(input),
      }),
    });
    if (!response.ok)
      return (
        'AI unavailable (HTTP ' + response.status + '). See the test reports.'
      );
    const body = await response.json();
    const answer = body.output
      ?.flatMap((o) => o.content ?? [])
      .filter((c) => c.type === 'output_text')
      .map((c) => c.text)
      .join('\n')
      .trim();
    return answer?.slice(0, 5000) || 'No model output. See the test reports.';
  } catch {
    return 'AI request failed or timed out. See the test reports.';
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
  const summary = read('playwright-report-ci/ci-history/summary.json');
  const raw = read(path.join(process.argv[2], 'playwright-results.json'));
  const answer = await diagnose(evidenceForModel(summary, raw), process.env);
  const escaped = answer
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    '\n## AI triage (advisory)\n\n<pre>' + escaped + '</pre>\n',
  );
}
