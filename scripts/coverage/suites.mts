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
