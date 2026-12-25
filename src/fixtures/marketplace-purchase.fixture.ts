import {
  type APIRequestContext,
  request as playwrightRequest,
} from '@playwright/test';
import { topUpAmount } from 'src/actions/user.actions';
import { loginAs, registerVerifiedUser } from 'src/api/auth.api';
import { deleteField, getFields } from 'src/api/farm.api';
import { getAccountBalance, getTransactions } from 'src/api/financial.api';
import { cancelOfferIfActive } from 'src/api/marketplace.api';
import { prepareRandomUser } from 'src/factories/user.factory';
import { test as baseTest } from 'src/fixtures/auth.fixture';
import type { Field } from 'src/models/farm';
import type { Transaction } from 'src/models/financial';

type AccountState = {
  balance: number;
  transactions: Transaction[];
  fields: Field[];
};

export const purchaseData = { funds: 100, price: 25 };

export async function prepareBuyer(api: APIRequestContext): Promise<number> {
  const user = prepareRandomUser();
  await registerVerifiedUser(api, user);
  const session = await loginAs(api, user);
  await topUpAmount(api, purchaseData.funds);
  return session.id;
}

export async function accountState(
  api: APIRequestContext,
): Promise<AccountState> {
  const balance = await getAccountBalance(api);
  const { transactions } = await getTransactions(api);
  const fields = await getFields(api);
  return { balance, transactions, fields };
}

export async function removeListing(
  seller: APIRequestContext,
  buyers: APIRequestContext[],
  name: string,
  fieldId?: number,
  offerId?: number,
): Promise<void> {
  if (fieldId === undefined) return;
  if (offerId !== undefined) await cancelOfferIfActive(seller, offerId);
  for (const owner of [...buyers, seller]) {
    const fields = await getFields(owner);
    if (fields.some((f) => f.id === fieldId && f.name === name)) {
      await deleteField(owner, fieldId);
      return;
    }
  }
}

type Buyers = { first: APIRequestContext; second: APIRequestContext };

export const test = baseTest.extend<{ buyers: Buyers }>({
  buyers: async ({}, use) => {
    const first = await playwrightRequest.newContext();
    try {
      const second = await playwrightRequest.newContext();
      try {
        await use({ first, second });
      } finally {
        await second.dispose();
      }
    } finally {
      await first.dispose();
    }
  },
});
