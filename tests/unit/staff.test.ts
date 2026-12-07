import { expect, test } from 'vitest';

import {
  validateStaffList,
  validateStaffResponse,
} from '../../src/schemas/farm.schema';
import {
  invalidStaffResponses,
  staffLists,
  validStaffResponse,
} from './data/staff';

test.each(staffLists)(
  'staff list validity for $name is $expected',
  ({ name, input, expected }) => {
    const result = validateStaffList(input);

    expect(
      result,
      `Staff validation for ${name}: ${JSON.stringify(validateStaffList.errors)}`,
    ).toBe(expected);
  },
);

test('accepts a successful response containing a worker', () => {
  const expected = true;

  const result = validateStaffResponse(validStaffResponse);

  expect(
    result,
    `Valid staff response rejected: ${JSON.stringify(validateStaffResponse.errors)}`,
  ).toBe(expected);
});

test.each(invalidStaffResponses)(
  'rejects $name',
  ({ name, input, expectedError }) => {
    const result = validateStaffResponse(input);
    const errors = validateStaffResponse.errors;

    expect(result, `Staff response with ${name} must be rejected`).toBe(false);
    expect(errors, `Schema diagnostic for ${name}`).toContainEqual(
      expect.objectContaining(expectedError),
    );
  },
);
