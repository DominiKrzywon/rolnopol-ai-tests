import { randomBytes } from 'node:crypto';

// Generate once in the parent. Only the demo setup project registers the account.
export default function localDemo(config: {
  projects: { use: { baseURL?: string } }[];
}): void {
  const origin = config.projects[0]?.use.baseURL;
  if (
    !origin ||
    !['http://localhost:3000', 'http://127.0.0.1:3000'].includes(
      new URL(origin).origin,
    ) ||
    process.env.CI ||
    process.env.ROLNOPOL_DEMO_MODE === 'configured'
  )
    return;
  process.env.ROLNOPOL_DEMO_MODE = 'register';
  process.env.DEMO_USER_EMAIL =
    'demo-' + randomBytes(10).toString('hex') + '@example.com';
  process.env.DEMO_USER_PASSWORD = 'Aa9!' + randomBytes(12).toString('hex');
  process.env.DEMO_USER_DISPLAY_NAME = 'DemoTester';
}
