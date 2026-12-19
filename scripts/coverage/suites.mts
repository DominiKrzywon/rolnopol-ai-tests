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

export function projectArgs(suite = 'full'): string[] {
  if (!Object.hasOwn(projects, suite))
    throw new Error('Unknown CI_SUITE: ' + suite);
  return projects[suite as keyof typeof projects].map(
    (name) => '--project=' + name,
  );
}

export const matrixSuites = ['api', 'desktop', 'mobile'] as const;
export type MatrixSuite = (typeof matrixSuites)[number];

export function suiteProjects(suite: MatrixSuite): string[] {
  return [
    'health-check',
    ...projects[suite],
    ...(suite === 'desktop' ? ['setup-demo-user'] : []),
  ];
}

export function checkScope(
  suite: MatrixSuite,
  inventory: string[],
  observed: string[],
): void {
  const allowed = new Set(suiteProjects(suite));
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
