import { expect, test } from 'vitest';

import { expectApiSuccess } from '../../src/assertions/api.assertions';
import { endpoint, invalidResponses, successBody } from './data/api';

function apiResponse(
  status: number,
  body: string,
): Parameters<typeof expectApiSuccess>[0] {
  return {
    url: () => endpoint,
    status: () => status,
    json: async () => JSON.parse(body),
  };
}

test('returns the decoded success envelope', async () => {
  const expected = successBody;
  const response = apiResponse(200, JSON.stringify(expected));

  const result = await expectApiSuccess(response, 200);

  expect(
    result,
    'Decoded envelope should preserve the account balance and timestamp',
  ).toEqual(expected);
});

test.each(invalidResponses)(
  'reports $name with request context',
  async ({ status, body, expected }) => {
    const response = apiResponse(status, body);
    const expectedMessage = `${expected} ${endpoint} (HTTP ${status})`;

    const result = expectApiSuccess(response, 200);

    await expect(
      result,
      'Failure should identify the contract violation and request',
    ).rejects.toThrow(expectedMessage);
  },
);
