import type { PmHome } from '../types/contract';
import { recallState, sickNotesActive } from './addons';

type Product = PmHome['products'][number];

/**
 * Sick notes as a Healthya product (sick-notes-design.md). It sits with the others on the
 * Products page, and on Home's product bar while the branch doesn't have it.
 */
export function sickNotesProduct(): Product {
  const active = sickNotesActive();
  return {
    id: 'sick-notes',
    name: 'Sick notes',
    state: active ? 'in-use' : 'not-in-use',
    capabilities: ['Patients request notes on your website', 'Healthya doctors review every request', 'You earn a share of each fee'],
    valueLine: active ? 'You earned £62.00 from 6 notes in the last 3 months.' : 'Branches like yours earn about £60 a month from sick notes, with no clinician time.',
    ssoUrl: active ? '/pm/sick-notes' : undefined,
  };
}

/** Home's products, plus Sick notes. */
export const withSickNotes = (products: Product[]) => [...products.filter((p) => p.id !== 'sick-notes'), sickNotesProduct()];

/** The Campaigns add-on follows the add-on's state (lib/addons.ts), so Home, Products and Billing agree with /pm/campaigns. */
export function withRecall(products: Product[]): Product[] {
  const state = recallState();
  return products.map((p) =>
    p.id !== 'recall'
      ? p
      : {
          ...p,
          name: 'Campaigns',
          state,
          ssoUrl: state === 'in-use' ? '/pm/campaigns' : undefined,
          valueLine:
            state === 'in-use'
              ? 'Messages patients when they’re eligible for a service. 418 bookings from the autumn flu campaign so far.'
              : state === 'requested'
                ? 'Requested. Nothing is added to your bill until the account owner agrees.'
                : '£54,500 is waiting from patients who are eligible. Campaigns messages them for you.',
        },
  );
}
