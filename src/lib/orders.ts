import { useSyncExternalStore } from 'react';
import type { Order, OrderStage, Tone } from '../types/contract';
import { formatMoney } from './format';

/*
 * The rules for Orders (orders-design.md). An order has two tracks side by side: fulfilment
 * (to dispense, ready, collected, cancelled) and payment. Every count on the page comes from
 * here, from the same rows, so the tiles, the stage tabs and the menu badge agree.
 */

export const STAGE: Record<OrderStage, { label: string; tone: Tone }> = {
  'to-dispense': { label: 'To dispense', tone: 'neutral' },
  ready: { label: 'Ready', tone: 'info' },
  collected: { label: 'Collected', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const SOURCE = { prescription: 'Prescribed', shop: 'Shop', 'document-fee': 'Document fee' } as const;

const DAY = 86400000;
export const ageDays = (o: Order, now: Date) => Math.floor((now.getTime() - new Date(o.createdAt).getTime()) / DAY);
export const owes = (o: Order) => o.payment.balanceGbp > 0 && o.stage !== 'cancelled';
export const overdueDays = (o: Order, now: Date, after: number) => (owes(o) && ageDays(o, now) > after ? ageDays(o, now) : null);

/** The Payment column, in words. */
export function paymentText(o: Order): string {
  const p = o.payment;
  if (p.status === 'refunded') return `Refunded ${formatMoney(p.refundedGbp)}`;
  if (p.status === 'part-refunded') return `Paid online · refunded ${formatMoney(p.refundedGbp)}`;
  if (o.stage === 'cancelled') return 'Not paid';
  if (p.status === 'unpaid') return p.paidGbp > 0 ? `${formatMoney(p.balanceGbp)} to pay` : 'Not paid yet';
  return p.method === 'online' ? 'Paid online' : 'Paid in pharmacy';
}

export type NextStep = 'dispense' | 'take-payment' | 'mark-collected' | null;

/** One next step per row, from the stage and the payment together. */
export function nextStep(o: Order): NextStep {
  if (o.stage === 'to-dispense') return 'dispense';
  if (o.stage === 'ready') return owes(o) ? 'take-payment' : 'mark-collected';
  if (o.stage === 'collected' && owes(o)) return 'take-payment';
  return null;
}
export const STEP_LABEL: Record<Exclude<NextStep, null>, string> = { dispense: 'Dispense', 'take-payment': 'Take payment', 'mark-collected': 'Mark collected' };

/* ---------------- Stage tabs ---------------- */

export type StageView = 'all' | 'to-pay' | 'to-dispense' | 'ready' | 'collected' | 'cancelled';

export const STAGE_VIEWS: { id: StageView; label: string; note: string; empty: string; warn?: boolean; /** Uses the header period. Open work always shows everything. */ inPeriod?: boolean }[] = [
  { id: 'all', label: 'All', note: 'Open orders of any date, and closed ones from the period. Newest first.', empty: 'No orders yet. Orders appear after consultations and shop purchases.' },
  { id: 'to-pay', label: 'To pay', note: 'Every order with money still to pay, whatever its stage or date. Oldest first.', empty: 'Nothing to pay. Every order is paid.', warn: true },
  { id: 'to-dispense', label: 'To dispense', note: 'Not dispensed yet. Oldest first.', empty: "Nothing to dispense. New orders appear here once they're placed." },
  { id: 'ready', label: 'Ready', note: 'Dispensed and waiting for the patient. Oldest first.', empty: "No orders ready to collect. Orders appear here once they're dispensed." },
  { id: 'collected', label: 'Collected', note: 'With the patient, in the period. Newest first.', empty: 'Nothing collected in this period.', inPeriod: true },
  { id: 'cancelled', label: 'Cancelled', note: 'Closed without collection, in the period. Newest first.', empty: 'Nothing cancelled in this period.', inPeriod: true },
];

export function inStage(o: Order, v: StageView, inPeriod: (o: Order) => boolean): boolean {
  switch (v) {
    case 'all':
      return o.stage === 'to-dispense' || o.stage === 'ready' || owes(o) || inPeriod(o);
    case 'to-pay':
      return owes(o);
    case 'collected':
    case 'cancelled':
      return o.stage === v && inPeriod(o);
    default:
      return o.stage === v;
  }
}

export function sortForStage(rows: Order[], v: StageView): Order[] {
  const oldest = v === 'to-pay' || v === 'to-dispense' || v === 'ready';
  return [...rows].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1) * (oldest ? -1 : 1));
}

/** Short names in the list: the first item, "+ 1 more". */
export const itemsText = (o: Order) => (o.items.length > 1 ? `${o.items[0].shortName} + ${o.items.length - 1} more` : o.items[0]?.shortName ?? '');

/* ---------------- Review-only store ---------------- */

let changes: Record<string, Partial<Order>> = {};
let version = 0;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useOrderChanges() {
  useSyncExternalStore(subscribe, () => version);
  return changes;
}

export function changeOrder(o: Order, patch: (o: Order) => Partial<Order>, who: string, change: string, now: Date) {
  const cur = { ...o, ...changes[o.id] };
  const p = patch(cur);
  changes = { ...changes, [o.id]: { ...changes[o.id], ...p, activity: [...cur.activity, { at: now.toISOString(), who, change }] } };
  version += 1;
  listeners.forEach((l) => l());
}

export const applyOrderChanges = (rows: Order[], c: Record<string, Partial<Order>>) => (Object.keys(c).length ? rows.map((o) => (c[o.id] ? { ...o, ...c[o.id] } : o)) : rows);

/** Money typed by hand: no more than the balance, no less than a penny, 2 decimal places. */
export function moneyError(v: number | null, max: number, what = 'the balance due') {
  if (v === null || !Number.isFinite(v)) return 'Enter an amount.';
  if (v <= 0) return 'Enter an amount above £0.00.';
  if (Math.round(v * 100) !== v * 100 && Math.abs(Math.round(v * 100) - v * 100) > 1e-6) return 'Use pounds and pence, 2 decimal places at most.';
  if (v > max + 1e-9) return `This is more than ${what}, ${formatMoney(max)}.`;
  return null;
}
