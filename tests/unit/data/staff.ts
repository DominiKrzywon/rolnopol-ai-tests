const worker = { id: 1, name: 'Jan', surname: 'Kowalski', age: 30 };
const secondWorker = { ...worker, id: 2 };

export const validStaffResponse = {
  success: true,
  timestamp: '2026-11-19T12:00:00Z',
  data: [worker],
};

export const invalidStaffResponses = [
  {
    name: 'unsuccessful response with valid staff',
    input: { ...validStaffResponse, success: false },
    expectedError: { instancePath: '/success', keyword: 'const' },
  },
  {
    name: 'missing timestamp',
    input: { success: true, data: [worker] },
    expectedError: {
      instancePath: '',
      keyword: 'required',
      params: { missingProperty: 'timestamp' },
    },
  },
  {
    name: 'invalid worker inside a successful response',
    input: { ...validStaffResponse, data: [{ ...worker, age: '30' }] },
    expectedError: { instancePath: '/data/0/age', keyword: 'type' },
  },
];

export const staffLists = [
  { name: 'one worker', input: [worker], expected: true },
  { name: 'empty list', input: [], expected: true },
  { name: 'two valid workers', input: [worker, secondWorker], expected: true },
  {
    name: 'optional skills',
    input: [{ ...worker, skills: ['testing'] }],
    expected: true,
  },
  {
    name: 'age supplied as text',
    input: [{ ...worker, age: '22' }],
    expected: false,
  },
  {
    name: 'missing surname',
    input: [{ id: 1, name: 'Jan', age: 30 }],
    expected: false,
  },
  {
    name: 'invalid second worker',
    input: [worker, { ...secondWorker, age: '22' }],
    expected: false,
  },
  { name: 'single object outside a list', input: worker, expected: false },
];
