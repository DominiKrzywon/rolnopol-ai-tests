import { randomUUID } from 'node:crypto';

import { faker } from '@faker-js/faker';

export function generateUniqueEmail(prefix: string = 'testuser'): string {
  return `${prefix}-${randomUUID()}@example.com`;
}

export function generateFieldName(): string {
  return `Field ${randomUUID().slice(0, 12)}`;
}

export const FIELD_AREA = 25;
export const STAFF_AGE = 30;

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export function newAmount() {
  return faker.number.int({ min: 10_000, max: 99_999 });
}
const ANIMAL_TYPES = [
  'chicken',

  'cow',
  'pig',
  'sheep',
  'goat',
  'duck',
  'turkey',
  'rabbit',
  'fish',
  'shrimp',
  'oyster',
  'squid',
];

export function getRandomAnimalType(): string {
  return faker.helpers.arrayElement(ANIMAL_TYPES);
}

export function getDifferentAnimalType(currentType: string): string {
  return faker.helpers.arrayElement(
    ANIMAL_TYPES.filter((type) => type !== currentType),
  );
}
