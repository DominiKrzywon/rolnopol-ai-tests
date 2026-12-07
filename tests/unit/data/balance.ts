export const balances = [
  { input: '-50.00 ROL', expected: -50 },
  { input: '50.00 ROL', expected: 50 },
  { input: '0.00 ROL', expected: 0 },
  { input: '1 234,56 ROL', expected: 1234.56 },
  { input: '-0,01 ROL', expected: -0.01 },
  { input: '1\u00a0234,56 ROL', expected: 1234.56 },
];

export const missingAmounts = ['', '   ', 'ROL'];
