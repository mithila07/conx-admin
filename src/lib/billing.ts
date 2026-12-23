import type { BillingInvoice, PlanAndBilling, SavedMethod } from '../types/contract';

export const invoiceTotal = (i: BillingInvoice) => i.lines.reduce((n, l) => n + l.gbp, 0) + i.vatGbp;

export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

/** The month a card expires in, as MM/YY, for the "expires this month" banner. Sample "now" is December 2026. */
export const EXPIRING = '12/26';

/** The page's view of the setting: the default method picked out. */
export type BillingView = PlanAndBilling & { payment: SavedMethod | null };

/**
 * Review states on the mock: ?billing=none (no payment method), failed (last payment failed),
 * expiring (the default card expires this month), pending (a Direct Debit being set up in Ryft).
 */
export function billingReview(v: PlanAndBilling, mode: string | null): BillingView {
  let x: PlanAndBilling = v;
  if (mode === 'none') x = { ...v, methods: [] };
  if (mode === 'failed') {
    const last = v.invoices.find((i) => i.status === 'paid');
    x = {
      ...v,
      failed: last ? { amountGbp: invoiceTotal(last), on: last.date, retryOn: addDays(last.date, 3) } : null,
      invoices: v.invoices.map((i) => (i.id === last?.id ? { ...i, status: 'failed' as const } : i)),
    };
  }
  if (mode === 'expiring') x = { ...v, methods: [{ id: 'mx', kind: 'card', brand: 'Visa', last4: '1881', expires: EXPIRING, isDefault: true }, ...v.methods.map((m) => ({ ...m, isDefault: false }))] };
  if (mode === 'pending') x = { ...v, methods: [...v.methods, { id: 'mp', kind: 'direct-debit', bank: 'HSBC', last2: '18', holder: v.details.businessName, isDefault: false, pending: true }] };
  return { ...x, payment: x.methods.find((m) => m.isDefault && !m.pending) ?? null };
}

/** Plan and billing needs the manager: no payment method, a failed payment, or a default card that expires this month. */
export const billingNeedsAction = (v: BillingView | null) =>
  !!v && (!v.payment || !!v.failed || v.invoices.some((i) => i.status === 'failed') || (v.payment.kind === 'card' && v.payment.expires === EXPIRING));

/**
 * The branch's Ryft account, signed in through single sign-on with their ConX account (set up at
 * onboarding). Card and bank details live only in Ryft; ConX shows a read-only copy. Sample address.
 */
export const RYFT_SSO_URL = 'https://dashboard.ryftpay.com/';
