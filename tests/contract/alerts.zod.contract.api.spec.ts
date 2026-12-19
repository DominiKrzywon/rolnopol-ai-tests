import { BASE_API_URL } from 'src/config/env.config';
import { expect, test } from 'src/fixtures/test.fixture';
import {
  alertsSectionsSchema,
  beyondForecastSchema,
} from 'src/schemas/alerts.zod';

test.describe('Alerts response contract', () => {
  test(
    'returns alert sections with titled alerts and dated history groups',
    {
      annotation: { type: 'case-id', description: 'TC-PUBLIC-017' },
      tag: ['@alerts', '@schema'],
    },
    async ({ request }) => {
      const response = await request.get(`${BASE_API_URL}/alerts`);
      expect(response.status()).toBe(200);

      const body = await response.json();
      alertsSectionsSchema.parse(body);
    },
  );

  test(
    'returns empty alert sections for dates beyond tomorrow',
    {
      annotation: { type: 'case-id', description: 'TC-PUBLIC-019' },
      tag: ['@alerts', '@schema'],
    },
    async ({ request }) => {
      const futureDate = new Date();
      futureDate.setUTCDate(futureDate.getUTCDate() + 7);
      const requestedDate = futureDate.toISOString().slice(0, 10);

      const response = await request.get(`${BASE_API_URL}/alerts`, {
        params: { date: requestedDate },
      });

      expect(response.status()).toBe(200);
      const body = await response.json();
      const validBody = beyondForecastSchema.parse(body);

      expect(validBody.data.seed).toBe(requestedDate);
      expect(validBody.data.today.alerts).toEqual([]);
      expect(validBody.data.upcoming.alerts).toEqual([]);
      expect(validBody.data.history).toEqual([]);
    },
  );
});
