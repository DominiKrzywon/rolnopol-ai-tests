import { expect, test } from 'vitest';

import { transactionHistoryPaginationSchema } from '../../src/schemas/transaction-history.zod';

const transaction = {
  id: 1,
  type: 'expense',
  amount: 0.01,
  timestamp: '2026-01-01T10:00:00Z',
};
const page = {
  hasMore: false,
  total: 1,
  offset: 0,
  limit: 1,
  transactions: [transaction],
};

test('accepts a one-cent expense on the first page of history', () => {
  const input = { success: true, data: page };

  const result = transactionHistoryPaginationSchema.safeParse(input);

  expect(
    result.success,
    'A populated page with valid pagination should be accepted',
  ).toBe(true);
});

test.each([
  { change: { offset: -1 }, expectedPath: ['data', 'offset'] },
  { change: { limit: 0 }, expectedPath: ['data', 'limit'] },
  {
    change: { transactions: [{ ...transaction, amount: '0.01' }] },
    expectedPath: ['data', 'transactions', 0, 'amount'],
  },
])(
  'identifies the invalid field at $expectedPath',
  ({ change, expectedPath }) => {
    const input = { success: true, data: { ...page, ...change } };

    const result = transactionHistoryPaginationSchema.safeParse(input);

    expect(
      result.error?.issues.map((issue) => issue.path),
      'History diagnostic should locate the invalid field',
    ).toContainEqual(expectedPath);
  },
);
