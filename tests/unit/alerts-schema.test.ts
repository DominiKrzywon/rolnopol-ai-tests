import { expect, test } from 'vitest';

import {
  alertsSectionsSchema,
  beyondForecastSchema,
} from '../../src/schemas/alerts.zod';

const sections = {
  data: {
    seed: '2026-12-19',
    today: { alerts: [] },
    upcoming: { alerts: [] },
    history: [],
  },
};

test('accepts regular alert sections without a forecast warning', () => {
  const result = alertsSectionsSchema.safeParse(sections);
  expect(result.success, 'Regular forecast').toBe(true);
});

test('requires a warning beyond the forecast window', () => {
  const result = beyondForecastSchema.safeParse(sections);
  expect(result.error?.issues[0]?.path, 'Missing forecast warning').toEqual([
    'message',
  ]);
});

test('rejects an alert without a title even when message is absent', () => {
  const input = {
    ...sections,
    data: { ...sections.data, today: { alerts: [{}] } },
  };
  const result = alertsSectionsSchema.safeParse(input);
  expect(result.error?.issues[0]?.path, 'Missing alert title').toEqual([
    'data',
    'today',
    'alerts',
    0,
    'title',
  ]);
});
