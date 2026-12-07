import { expect, test } from 'vitest';

import {
  loginErrorSchema,
  loginSuccessSchema,
} from '../../src/schemas/auth.zod';

const user = { id: 1, email: 'tester@example.test', displayedName: 'Tester' };

test.each([
  { token: 'example-session', expected: true },
  { token: '', expected: false },
])(
  'login success with token "$token" has validity $expected',
  ({ token, expected }) => {
    const input = { success: true, data: { user, token } };

    const result = loginSuccessSchema.safeParse(input);

    expect(
      result.success,
      'A successful login requires a nonempty session token',
    ).toBe(expected);
  },
);

test.each([
  { error: 'Invalid credentials', expected: true },
  { error: '', expected: false },
])(
  'login failure with message "$error" has validity $expected',
  ({ error, expected }) => {
    const input = { success: false, error };

    const result = loginErrorSchema.safeParse(input);

    expect(result.success, 'A rejected login requires an error message').toBe(
      expected,
    );
  },
);
