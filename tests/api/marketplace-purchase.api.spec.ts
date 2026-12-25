import { createField } from 'src/api/farm.api';
import { getAccountBalance } from 'src/api/financial.api';
import {
  buyOfferResponse,
  createFieldOffer,
  getMarketplaceOffers,
  getMyOffers,
} from 'src/api/marketplace.api';
import { expectApiSuccess } from 'src/assertions/api.assertions';
import { expect } from 'src/fixtures/auth.fixture';
import {
  accountState,
  prepareBuyer,
  purchaseData,
  removeListing,
  test,
} from 'src/fixtures/marketplace-purchase.fixture';
import { FIELD_AREA, generateFieldName } from 'src/helpers/testDataHelpers';

test(
  'should reject a second buyer of a sold field without a second payment',
  {
    annotation: { type: 'case-id', description: 'TC-MARKET-010' },
    tag: ['@api', '@marketplace', '@negative'],
  },
  async ({ request: seller, apiSession, buyers }) => {
    const { first, second } = buyers;
    const { funds, price } = purchaseData;
    const name = generateFieldName();
    const unavailableMessage = 'Offer not found or not available';
    const sellerId = apiSession.session.id;
    let offerId: number | undefined;
    let fieldId: number | undefined;

    try {
      const firstId =
        await test.step('Fund two independent buyers and verify starting balances', async () => {
          const firstId = await prepareBuyer(first);
          const secondId = await prepareBuyer(second);
          expect(new Set([sellerId, firstId, secondId]).size).toBe(3);
          expect(await getAccountBalance(seller)).toBe(0);
          expect(await getAccountBalance(first)).toBe(funds);
          expect(await getAccountBalance(second)).toBe(funds);
          return firstId;
        });

      const listing =
        await test.step('List the field and verify both buyers see the same offer', async () => {
          fieldId = await createField(seller, { name, area: FIELD_AREA });
          offerId = await createFieldOffer(seller, { fieldId, price });
          const offer = expect.objectContaining({
            id: offerId,
            itemId: fieldId,
            price,
          });
          expect(await getMarketplaceOffers(first)).toContainEqual(offer);
          expect(await getMarketplaceOffers(second)).toContainEqual(offer);
          return { offerId, fieldId, secondBefore: await accountState(second) };
        });

      await test.step('Complete the purchase for the first buyer', async () => {
        const purchase = await buyOfferResponse(first, listing.offerId);
        const body = await expectApiSuccess(purchase, 200);
        expect(body.data).toMatchObject({
          transaction: {
            offerId: listing.offerId,
            itemId: listing.fieldId,
            buyerId: firstId,
            sellerId,
            price,
            status: 'completed',
          },
        });
      });

      const sale =
        await test.step('Verify ownership and exactly one payment on each side', async () => {
          const buyerAfterSale = await accountState(first);
          const sellerAfterSale = await accountState(seller);
          expect(buyerAfterSale.balance).toBe(funds - price);
          expect(sellerAfterSale.balance).toBe(price);
          expect(
            buyerAfterSale.transactions.filter(
              (t) => t.category === 'marketplace',
            ),
          ).toEqual([
            expect.objectContaining({ type: 'expense', amount: price }),
          ]);
          expect(sellerAfterSale.transactions).toEqual([
            expect.objectContaining({
              type: 'income',
              amount: price,
              category: 'marketplace',
            }),
          ]);
          expect(buyerAfterSale.fields).toEqual([
            expect.objectContaining({ id: listing.fieldId, name }),
          ]);
          expect(sellerAfterSale.fields).toEqual([]);

          return { buyerAfterSale, sellerAfterSale };
        });

      await test.step('Reject the second purchase using the original offer ID', async () => {
        const rejected = await buyOfferResponse(second, listing.offerId);
        expect(rejected.status()).toBe(404);
        expect(await rejected.json()).toMatchObject({
          success: false,
          error: unavailableMessage,
        });
      });

      await test.step('Verify all three accounts are unchanged and the offer stays sold', async () => {
        expect(await accountState(second)).toEqual(listing.secondBefore);
        expect(await accountState(first)).toEqual(sale.buyerAfterSale);
        expect(await accountState(seller)).toEqual(sale.sellerAfterSale);
        expect(await getMyOffers(seller)).toContainEqual(
          expect.objectContaining({ id: listing.offerId, status: 'sold' }),
        );
        expect(
          (await getMarketplaceOffers(second)).map((o) => o.id),
        ).not.toContain(listing.offerId);
      });
    } finally {
      await test.step('Remove the test field and cancel any active offer', async () => {
        await removeListing(seller, [first, second], name, fieldId, offerId);
      });
    }
  },
);
