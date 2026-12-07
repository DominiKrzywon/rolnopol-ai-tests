export const endpoint = 'http://example.test/api/balance';
export const successBody = {
  success: true,
  timestamp: '2026-11-19T12:00:00Z',
  data: { balance: 50 },
};
export const invalidResponses = [
  {
    name: 'unexpected status',
    status: 500,
    body: JSON.stringify(successBody),
    expected: 'Unexpected status for',
  },
  {
    name: 'invalid JSON',
    status: 200,
    body: '{',
    expected: 'Expected valid JSON from',
  },
  {
    name: 'null envelope',
    status: 200,
    body: 'null',
    expected: 'Expected a JSON envelope object from',
  },
  {
    name: 'array envelope',
    status: 200,
    body: '[]',
    expected: 'Expected a JSON envelope object from',
  },
  {
    name: 'unsuccessful envelope',
    status: 200,
    body: '{"success":false}',
    expected: 'Expected success === true from',
  },
];
