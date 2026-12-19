import { registerAndLogin } from 'src/actions/auth.actions';
import {
  assignStaff,
  createAnimalGroup,
  createField,
  createStaff,
} from 'src/actions/farm.actions';
import { createMarketplaceOffer } from 'src/actions/marketplace.actions';
import { topUpAmount } from 'src/actions/user.actions';
import { getAnimals, getFields } from 'src/api/farm.api';
import { getAccountBalance } from 'src/api/financial.api';
import { getMarketplaceOffers } from 'src/api/marketplace.api';
import { prepareRandomUser } from 'src/factories/user.factory';
import { expect, test } from 'src/fixtures/test.fixture';
import { ManagementPage } from 'src/pages/managementPages/ManagementMainPage';
import { MarketplacePage } from 'src/pages/MarketplacePage';

test.use({ storageState: undefined });

test.describe('E2E user journeys', () => {
  test(
    'should create assignment for new farmer',
    {
      annotation: { type: 'case-id', description: 'TC-JOURNEY-001' },
      tag: ['@e2e', '@farm-setup', '@user-journey'],
    },
    async ({ page, managementPage, assignPage }) => {
      const expectedSuccessMessage = 'Staff assigned successfully!';
      let field: { name: string; area: number };
      let staff: { name: string; surname: string; fullName: string };
      let animal: { type: string; amount: number };

      await test.step('register and login new user', async () => {
        const user = prepareRandomUser();
        const profilePage = await registerAndLogin(page, user);
        await expect(profilePage.profileInformationHeading).toBeVisible();
      });

      await test.step('add resources', async () => {
        // Create the field for assignments and the herd

        await managementPage.goto();
        field = await createField(page);
        await expect(managementPage.fieldAddedMessage).toBeVisible();

        await managementPage.goto();
        await expect(managementPage.getFieldByName(field.name)).toBeVisible();

        // Create the worker to assign to the field
        staff = await createStaff(page);
        await expect(managementPage.staffAddedMessage).toBeVisible();

        await managementPage.goto();
        await managementPage.searchStaff(staff.name);

        await expect(
          managementPage.getStaffCardByName(staff.name, staff.surname),
        ).toBeVisible();

        // Create a herd on the prepared field
        animal = await createAnimalGroup(page, { fieldName: field.name });
        await expect(managementPage.animalAddModalButton).toBeHidden();

        await managementPage.goto();
        await managementPage.searchFields(field.name);
        await managementPage.searchAnimals(animal.type);

        await expect(
          managementPage.getAnimalAmountLabel(managementPage.animalCards),
        ).toHaveText(String(animal.amount));
      });

      await test.step('assign staff to field', async () => {
        await assignPage.goto();
        await expect(assignPage.unassignedStaffCount).toHaveText('1');

        await assignStaff(page, field.name, staff.fullName);

        await expect(assignPage.notificationMessage).toHaveText(
          expectedSuccessMessage,
        );
        await expect(assignPage.unassignedStaffCount).toHaveText('0');
        await assignPage.assignTree.click();
        const fieldNode = assignPage.getTreeNodeByField(field.name);
        await expect(fieldNode.locator('.tree-child-name')).toHaveText(
          staff.fullName,
        );
      });
    },
  );

  test(
    'marketplace e2e test',
    {
      annotation: { type: 'case-id', description: 'TC-JOURNEY-002' },
      tag: [`@e2e`, `@marketplace-flow`, `@user-journey`],
    },
    async ({ browser }) => {
      test.setTimeout(90_000);

      const expectedOfferMessage = 'Offer created successfully!';
      const expectedPurchaseMessage = 'Purchase completed successfully!';

      const sellerContext = await browser.newContext();
      const buyerContext = await browser.newContext();
      const sellerPage = await sellerContext.newPage();
      const buyerPage = await buyerContext.newPage();

      const throttled: string[] = [];
      for (const page of [sellerPage, buyerPage]) {
        page.on('response', (response) => {
          if (response.status() === 429)
            throttled.push(new URL(response.url()).pathname);
        });
      }

      const seller = prepareRandomUser();
      const buyer = prepareRandomUser();

      const testRunId = Date.now();
      const offerPrice = 250;
      const offerDescription = `E2E trade ${testRunId}`;
      let soldField: { id: number; name: string; area: number };

      try {
        await test.step('register and login seller & buyer in parallel', async () => {
          const [sellerProfile, buyerProfile] = await Promise.all([
            registerAndLogin(sellerPage, seller),
            registerAndLogin(buyerPage, buyer),
          ]);
          await expect(sellerProfile.profileInformationHeading).toBeVisible();
          await expect(buyerProfile.profileInformationHeading).toBeVisible();
        });

        await test.step('seller: add resource and create offer', async () => {
          const managementPage = new ManagementPage(sellerPage);
          const marketplaceSeller = new MarketplacePage(sellerPage);

          soldField = await test.step(
            'create seller field',
            async () => {
              await managementPage.goto();
              return createField(sellerPage, {
                name: `E2E field ${testRunId}`,
              });
            },
            { timeout: 20000 },
          );

          await expect(managementPage.fieldAddedMessage).toBeVisible();

          await test.step(
            'publish seller offer',
            async () => {
              await marketplaceSeller.gotoForOffer();

              await createMarketplaceOffer(sellerPage, {
                itemType: 'field',
                itemId: soldField.id,
                price: offerPrice,
                description: offerDescription,
              });

              await expect(
                marketplaceSeller.notificationWithText(expectedOfferMessage),
              ).toBeVisible();
            },
            { timeout: 20000 },
          );
        });

        await test.step('buyer: add funds and buy seller offer', async () => {
          const marketplaceBuyer = new MarketplacePage(buyerPage);

          await topUpAmount(buyerPage.request, offerPrice * 4);

          await marketplaceBuyer.goto();
          await marketplaceBuyer.buyOfferByDescription(offerDescription);

          await expect(
            marketplaceBuyer.notificationWithText(expectedPurchaseMessage),
          ).toBeVisible();

          await test.step('verify field ownership transfer', async () => {
            const buyerFields = await getFields(buyerPage.request);

            expect(buyerFields.map((field) => field.name)).toContain(
              soldField.name,
            );

            const sellerFields = await getFields(sellerPage.request);

            expect(sellerFields.map((field) => field.name)).not.toContain(
              soldField.name,
            );
          });
        });
      } finally {
        await Promise.all([sellerContext.close(), buyerContext.close()]);
      }
      expect(throttled, 'HTTP 429 during Marketplace purchase').toEqual([]);
    },
  );

  test(
    'verify blocked transaction',
    {
      annotation: { type: 'case-id', description: 'TC-JOURNEY-003' },
      tag: [`@e2e`, `@edge-case`, `@validation`],
    },
    async ({ page, marketplacePage }) => {
      const expectedErrorMessage =
        'Insufficient funds to complete purchase (no overdraft allowed)';

      await test.step('register and login new user', async () => {
        const user = await prepareRandomUser();
        const profilePage = await registerAndLogin(page, user);
        await expect(profilePage.profileInformationHeading).toBeVisible();
      });

      await test.step('verify zero user balance', async () => {
        await marketplacePage.goto();
        expect(await marketplacePage.getBalance()).toBe(0);
        expect(await getAccountBalance(page.request)).toBe(0);
      });

      await test.step('attempt expensive purchase with empty balance', async () => {
        const mostExpensive = (await getMarketplaceOffers(page.request))
          .filter((offer) => offer.price > 0 && offer.status === 'active')
          .sort((a, b) => b.price - a.price)
          .at(0);

        const [buyResponse] = await Promise.all([
          page.waitForResponse('**/api/v1/marketplace/buy'),
          marketplacePage.buyOfferByDescription(mostExpensive!.description),
        ]);

        expect(buyResponse.status()).toBe(400);
        await expect(
          marketplacePage.notificationWithText(expectedErrorMessage),
        ).toBeVisible();

        await test.step('verify transaction was blocked', async () => {
          expect(await getAccountBalance(page.request)).toBe(0);
          expect(await getFields(page.request)).toEqual([]);
          expect(await getAnimals(page.request)).toEqual([]);

          await marketplacePage.transactionHistory.click();
          await expect(marketplacePage.transactionType).toHaveCount(0);
        });
      });
    },
  );
});
