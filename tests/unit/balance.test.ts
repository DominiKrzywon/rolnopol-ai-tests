import { expect, test } from 'vitest';

import { parseBalance } from '../../src/helpers/balanceHelpers';
import { balances, missingAmounts } from './data/balance';

test.each(balances)('parses "$input" as $expected', ({ input, expected }) => {
  const result = parseBalance(input);

  expect(result, `Parsed amount for "${input}"`).toBe(expected);
});

test.each(missingAmounts)('rejects missing amount in "%s"', (input) => {
  const expectedError = 'Invalid balance: amount is missing';

  const parseInput = () => parseBalance(input);

  expect(parseInput, `Missing amount in "${input}"`).toThrow(expectedError);
});
