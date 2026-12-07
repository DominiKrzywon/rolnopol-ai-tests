const account = { id: 1, userId: 1, balance: 0, currency: 'ROL' };

export const validAccounts = [
  { name: 'zero balance', input: { account } },
  {
    name: 'fractional balance',
    input: { account: { ...account, balance: 0.01 } },
  },
  {
    name: 'additional account property',
    input: { account: { ...account, label: 'farm' } },
  },
  {
    name: 'additional root property',
    input: { account, extraText: 'allowed' },
  },
];

export const invalidAccounts = [
  {
    name: 'balance supplied as text',
    input: { account: { ...account, balance: '0' } },
    expectedError: {
      keyword: 'type',
      instancePath: '/account/balance',
      params: { type: 'number' },
    },
  },
  {
    name: 'missing currency',
    input: { account: { id: 1, userId: 1, balance: 0 } },
    expectedError: {
      keyword: 'required',
      instancePath: '/account',
      params: { missingProperty: 'currency' },
    },
  },
  {
    name: 'missing account',
    input: {},
    expectedError: {
      keyword: 'required',
      instancePath: '',
      params: { missingProperty: 'account' },
    },
  },
  {
    name: 'null account',
    input: { account: null },
    expectedError: {
      keyword: 'type',
      instancePath: '/account',
      params: { type: 'object' },
    },
  },
];
