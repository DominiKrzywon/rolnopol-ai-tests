import { z } from 'zod';

import { validatePlan } from './suites.mts';

const count = z.number().int().nonnegative();
const duration = z.number().nonnegative();
const digits = z.string().regex(/^[1-9]\d*$/);
const label = z.string().regex(/^[\w.-]+$/);
const stats = z.object({
  expected: count,
  unexpected: count,
  skipped: count,
  flaky: count,
});
const observation = z.object({
  project: label,
  status: label,
  durationMs: duration,
  attempts: z.array(
    z.object({
      status: label,
      retry: count.optional(),
      durationMs: duration.optional(),
    }),
  ),
});
export const recordSchema = z.object({
  workflowRun: digits,
  attempt: digits,
  mode: z.enum(['matrix', 'full']),
  plan: z
    .unknown()
    .transform((value) => validatePlan(value))
    .optional(),
  revision: z.string().regex(/^[a-f0-9]{40}$/),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  startTime: z.iso.datetime(),
  durationMs: duration,
  workers: count.positive(),
  applicationVersion: label,
  playwrightVersion: label,
  projects: z.array(
    z.object({ name: label, retries: count, repeatEach: count }),
  ),
  stats,
  globalErrorCount: count,
  setup: count,
  outcome: z.enum(['success', 'failure']),
  implemented: count,
  confirmed: count.nullable(),
  denominator: count,
  suites: z.array(
    z.object({
      suite: z.enum(['full', 'api', 'desktop', 'mobile']),
      duration: duration,
      outcome: z.enum(['success', 'failure']),
      phasesMs: z
        .object({
          quality: duration.nullable(),
          preparation: duration.nullable(),
          coverageRun: duration.nullable(),
        })
        .optional(),
    }),
  ),
  cases: z.array(z.object({ id: label, observations: z.array(observation) })),
});

export type CiRecord = z.infer<typeof recordSchema>;
export const historyLimit = 50;
export const stateSchema = z.object({
  schemaVersion: z.literal(1),
  scope: z.string().min(1),
  records: z.array(recordSchema).max(historyLimit),
});
export type State = z.infer<typeof stateSchema>;

export function keyOf(
  record: Pick<CiRecord, 'workflowRun' | 'attempt'>,
): string {
  return record.workflowRun + '-' + record.attempt;
}

export function updateHistory(
  previous: unknown,
  current: CiRecord,
  scope: string,
): State {
  current = recordSchema.parse(current);
  const state = stateSchema.parse(previous);
  if (state.scope !== scope)
    throw new Error('History belongs to another workflow or branch');
  const records = new Map(state.records.map((r) => [keyOf(r), r]));
  if (records.size !== state.records.length)
    throw new Error('Duplicate CI attempt in history');
  const old = records.get(keyOf(current));
  if (old && JSON.stringify(old) !== JSON.stringify(current))
    throw new Error('Conflicting evidence for CI attempt');
  records.set(keyOf(current), current);
  return {
    scope,
    schemaVersion: 1,
    records: [...records.values()]
      .sort(
        (a, b) =>
          Date.parse(a.startTime) - Date.parse(b.startTime) ||
          keyOf(a).localeCompare(keyOf(b)),
      )
      .slice(-historyLimit),
  };
}

export function baseline(durations: number[]): number | null {
  if (!durations.length) return null;
  const ordered = [...durations].sort((a, b) => a - b);
  const mid = Math.floor(ordered.length / 2);
  return (ordered[mid] + ordered[Math.floor((ordered.length - 1) / 2)]) / 2;
}
