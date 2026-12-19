import { expect, test } from 'vitest';

import { assessCase, assessGroup } from '../../scripts/coverage/stability.mjs';

function example(...runs: string[][]) {
  return {
    id: 'TC-LOGIN-001',
    project: 'mobile-iPhone-13',
    observations: runs.flatMap((statuses, i) =>
      statuses.map((status) => ({ runId: String(i), status })),
    ),
  };
}

test('flags variation across completed attempts and excludes missing evidence', () => {
  const result = assessCase(
    example(['passed'], ['failed'], ['skipped'], ['interrupted'], ['not-run']),
  );
  expect(result).toMatchObject({
    signals: ['Pass and failure across runs'],
    executed: 2,
    failures: 1,
    affected: ['1'],
  });
});
test('repeated health checks with mixed outcomes count as one failed run', () => {
  const result = assessCase(example(['passed', 'failed', 'passed']));
  expect(result).toMatchObject({
    signals: ['Mixed within run'],
    executed: 1,
    failures: 1,
    passes: 0,
  });
});
test('retry recoveries and repeated failures are separate signals', () => {
  const result = assessCase(example(['failed'], ['failed'], ['flaky']));
  expect(result).toMatchObject({
    signals: ['Passed on retry', 'Repeated failure'],
    executed: 3,
    failures: 2,
    retries: 1,
  });
});
test('limits analysis to the chosen configuration and refuses unknown runs', () => {
  const groups = [
    { runs: [{ runId: '0' }], cases: [example(['failed'])] },
    { runs: [{ runId: '1' }], cases: [example([], ['passed'])] },
  ];
  expect(assessGroup(groups, '1').findings).toEqual([]);
  expect(() => assessGroup(groups, '2')).toThrow(/Missing comparison group/);
});
