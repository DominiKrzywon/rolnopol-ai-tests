type Observation = { runId: string; status: string };
type Case = { id: string; project: string; observations: Observation[] };
type Group = { runs: { runId: string }[]; cases: Case[] };

type Finding = Pick<Case, 'id' | 'project'> & {
  signals: string[];
  executed: number;
  failures: number;
  passes: number;
  retries: number;
  mixed: number;
  affected: string[];
};

export function assessCase(item: Case): Finding {
  // Collapse repetitions (including the three matrix health checks) within each attempt.
  const executions = new Map<string, Set<string>>();
  for (const { runId, status } of item.observations) {
    if (!['passed', 'failed', 'flaky'].includes(status)) continue;
    const outcomes = executions.get(runId) ?? new Set<string>();
    outcomes.add(status);
    executions.set(runId, outcomes);
  }
  let failures = 0,
    passes = 0,
    retries = 0,
    mixed = 0;
  const affected: string[] = [];
  for (const [runId, statuses] of executions) {
    if (statuses.has('failed')) failures++;
    else if (!statuses.has('flaky')) passes++;
    if (statuses.has('flaky')) retries++;
    if (statuses.has('failed') && statuses.has('passed')) mixed++;
    if (statuses.has('failed') || statuses.has('flaky')) affected.push(runId);
  }
  const signals: string[] = [];
  if (failures && passes) signals.push('Pass and failure across runs');
  if (mixed) signals.push('Mixed within run');
  if (retries) signals.push('Passed on retry');
  if (failures >= 2) signals.push('Repeated failure');
  if (!signals.length && failures) signals.push('Single failure');
  return {
    id: item.id,
    project: item.project,
    signals,
    executed: executions.size,
    failures,
    passes,
    retries,
    mixed,
    affected,
  };
}

export function assessGroup(
  groups: Group[],
  runId: string,
): { runId: string; runCount: number; findings: Finding[] } {
  const group = groups.find((g) => g.runs.some((run) => run.runId === runId));
  if (!group) throw new Error('Missing comparison group for ' + runId);
  const findings = group.cases
    .map(assessCase)
    .filter((row) => row.signals.length)
    .sort(
      (a, b) =>
        b.affected.length - a.affected.length ||
        a.id.localeCompare(b.id) ||
        a.project.localeCompare(b.project),
    );
  return { runId, runCount: group.runs.length, findings };
}
