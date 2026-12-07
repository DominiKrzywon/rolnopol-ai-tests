import { expect, test } from 'vitest';

import { validateAccountData } from '../../src/schemas/financial.schema';
import { invalidAccounts, validAccounts } from './data/account';

test.each(validAccounts)('accepts $name', ({ name, input }) => {
  const expected = true;

  const result = validateAccountData(input);

  expect(
    result,
    `Account validation for ${name}: ${JSON.stringify(validateAccountData.errors)}`,
  ).toBe(expected);
});

test.each(invalidAccounts)(
  'reports the contract violation for $name',
  ({ name, input, expectedError }) => {
    const expected = false;

    const result = validateAccountData(input);
    const errors = validateAccountData.errors;

    expect(result, `Account with ${name} must be rejected`).toBe(expected);
    expect(errors, `Schema diagnostic for ${name}`).toContainEqual(
      expect.objectContaining(expectedError),
    );
  },
);
