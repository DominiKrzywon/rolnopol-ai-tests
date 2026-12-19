import { z } from 'zod';

const projects = {
  full: [],
  api: ['api-tests'],
  desktop: [
    'smoke-tests',
    'demo-user-tests',
    'no-auth-tests',
    'isolated-user-tests',
  ],
  mobile: ['mobile-pixel-5', 'mobile-iPhone-13'],
} as const;

export const defaultPlan = {
  api: [...projects.api] as string[],
  desktop: [...projects.desktop] as string[],
  mobile: [...projects.mobile] as string[],
};
export type Plan = typeof defaultPlan;
export function validatePlan(value: unknown): Plan {
  const names = z.array(z.string()).min(1);
  const plan = z
    .strictObject({ api: names, desktop: names, mobile: names })
    .parse(value);
  const all = Object.values(defaultPlan).flat();
  const requested = Object.values(plan).flat();
  if (
    requested.length !== all.length ||
    !all.every((name) => requested.includes(name)) ||
    !plan.api.includes('api-tests') ||
    !plan.desktop.includes('demo-user-tests') ||
    !plan.mobile.includes('mobile-iPhone-13')
  )
    throw new Error('Invalid matrix project assignment');
  return plan;
}

export function projectArgs(
  suite = 'full',
  plan: Plan = defaultPlan,
): string[] {
  if (!Object.hasOwn(projects, suite))
    throw new Error('Unknown CI_SUITE: ' + suite);
  if (suite === 'full') return [];
  return validatePlan(plan)[suite as MatrixSuite].map(
    (name) => '--project=' + name,
  );
}

export const matrixSuites = ['api', 'desktop', 'mobile'] as const;
export type MatrixSuite = (typeof matrixSuites)[number];

export function suiteProjects(
  suite: MatrixSuite,
  plan: Plan = defaultPlan,
): string[] {
  return [
    'health-check',
    ...validatePlan(plan)[suite],
    ...(suite === 'desktop' ? ['setup-demo-user'] : []),
  ];
}

export function checkScope(
  suite: MatrixSuite,
  inventory: string[],
  observed: string[],
  plan: Plan = defaultPlan,
): void {
  const allowed = new Set(suiteProjects(suite, plan));
  const pending = new Set(
    inventory.filter((key) => allowed.has(key.split(':')[0])),
  );
  for (const key of observed) {
    if (!pending.delete(key))
      throw new Error(suite + ' unexpected or duplicate result ' + key);
  }
  if (pending.size)
    throw new Error(suite + ' missing results: ' + [...pending].join(', '));
}
