import {
  type APIRequestContext,
  expect,
  test as setup,
} from '@playwright/test';

import { DEMO_USER_AUTH_FILE } from '../../playwright.config';
import { registerVerifiedUser } from '../../src/api/auth.api';
import { getDemoUserData } from '../../src/models/User';
import { LoginPage } from '../../src/pages/LoginPage';
import { ProfilePage } from '../../src/pages/ProfilePage';

async function prepareDemo(
  request: APIRequestContext,
): Promise<ReturnType<typeof getDemoUserData>> {
  const user = getDemoUserData();
  if (process.env.ROLNOPOL_DEMO_MODE === 'register')
    await registerVerifiedUser(request, user);
  return user;
}

setup(
  'authenticate as DEMO_USER',
  { annotation: { type: 'coverage-role', description: 'setup' } },
  async ({ page, request }) => {
    const user = await prepareDemo(request);
    const loginPage = new LoginPage(page);
    const profilePage = new ProfilePage(page);

    await loginPage.goto();
    await loginPage.login(user);
    await expect(page).toHaveURL(profilePage.PAGE_URL);

    // Save the authenticated session for dependent tests
    await page.context().storageState({ path: DEMO_USER_AUTH_FILE });
  },
);
