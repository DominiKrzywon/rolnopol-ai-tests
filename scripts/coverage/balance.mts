import { baseline, type CiRecord } from './ci-records.mts';
import {
  defaultPlan,
  matrixSuites,
  type Plan,
  validatePlan,
} from './suites.mts';

export function schedule(
  records: CiRecord[],
  workers: number,
  version: string,
  pw: string,
): { plan: Plan; samples: number; costs: Record<string, number> } {
  const names = Object.values(defaultPlan).flat();
  const samples = records
    .filter(
      (r) =>
        r.mode === 'matrix' &&
        r.outcome === 'success' &&
        !r.stats.skipped &&
        !r.stats.flaky &&
        r.applicationVersion === version &&
        r.playwrightVersion === pw &&
        r.workers === workers,
    )
    .map((r) => {
      const totals: Record<string, number> = {};
      for (const item of r.cases)
        for (const obs of item.observations) {
          if (names.includes(obs.project))
            totals[obs.project] = (totals[obs.project] ?? 0) + obs.durationMs;
        }
      return totals;
    })
    .filter((row) => names.every((name) => row[name] > 0))
    .slice(-10);
  const costs: Record<string, number> = {};
  const result = { plan: defaultPlan, samples: samples.length, costs };
  if (samples.length < 3) return result;
  for (const name of names)
    costs[name] = Math.round(baseline(samples.map((row) => row[name])) ?? 0);
  // Four movable projects, three runners. Evaluate all 81 partitions against the static split.
  const fixed: Plan = {
    api: ['api-tests'],
    desktop: ['demo-user-tests'],
    mobile: ['mobile-iPhone-13'],
  };
  const movable = names.filter(
    (name) => !Object.values(fixed).flat().includes(name),
  );
  const score = (plan: Plan): number =>
    Math.max(
      ...matrixSuites.map((s) => plan[s].reduce((n, p) => n + costs[p], 0)),
    );
  let best = score(defaultPlan);
  for (let i = 0; i < 3 ** movable.length; i++) {
    const plan = structuredClone(fixed);
    movable.forEach((name, j) =>
      plan[matrixSuites[Math.floor(i / 3 ** j) % 3]].push(name),
    );
    // Keep API farm mutations off the runner serving assignment UI tests.
    if (plan.api.includes('isolated-user-tests')) continue;
    const peak = score(plan);
    if (peak < best) {
      best = peak;
      result.plan = validatePlan(plan);
    }
  }
  return result;
}
