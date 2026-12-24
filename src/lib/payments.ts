import type { Appointment, Order, PaymentFor, PaymentRow, PaymentStatus, PaymentsExtra, SickNoteRequest, Tone } from '../types/contract';
import { formatMoney } from './format';
import { NOTE_TYPE } from './sicknotes';

/*
 * The rules for Payments (payments-design.md): one ledger for every pound in or out.
 * Nothing is stored twice. Rows are worked out from the appointments, orders and sick notes
 * themselves, so the totals here agree with Orders, Appointments, Sick notes and Home.
 * NHS appointments are left out: the NHS pays the fee and the patient pays nothing.
 */

export type LedgerRow = PaymentRow & {
  /** The record behind the row, so a refund here changes it in its own page too. */
  src?: { appointment?: Appointment; order?: Order; note?: SickNoteRequest };
};

export const PAY_STATUS: Record<PaymentStatus, { label: string; tone: Tone }> = {
  paid: { label: 'Paid', tone: 'success' },
  'part-refunded': { label: 'Part refunded', tone: 'info' },
  refunded: { label: 'Refunded', tone: 'neutral' },
  unpaid: { label: 'Owes us', tone: 'warning' },
  failed: { label: 'Failed', tone: 'critical' },
};

export const FOR_LABEL: Record<PaymentFor, string> = {
  appointment: 'Appointment',
  order: 'Order',
  'sick-note': 'Sick note',
  'document-fee': 'Document fee',
};

export const METHOD_LABEL = { online: 'Online (card)', 'in-pharmacy': 'In pharmacy' } as const;

export const REFUND_REASONS = ['Cancelled by patient', 'No-show', 'Product unavailable', 'Charged in error', 'Other'];

/** Larger than any real payment: shown as "Check this amount" and left out of every total. */
export const IMPOSSIBLE_GBP = 100_000;

const seed = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 100_000, 7);
const BRANDS = ['Visa', 'Mastercard', 'Visa', 'Amex'];
const cardFor = (key: string) => ({ brand: BRANDS[seed(key) % BRANDS.length], last4: String(1000 + (seed(key + 'c') % 9000)) });
const refOf = (key: string) => `PAY-${String(10000 + (seed(key) % 89999))}`;
const shift = (iso: string, mins: number) => {
  const d = new Date(new Date(iso).getTime() + mins * 60000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`;
};

function statusOf(paid: number, refunded: number): PaymentStatus {
  if (refunded <= 0) return 'paid';
  return refunded + 0.004 >= paid ? 'refunded' : 'part-refunded';
}

function fromAppointment(a: Appointment): LedgerRow[] {
  const p = a.payment;
  if (p.method === 'nhs') return [];
  const out: LedgerRow[] = [];
  const base = {
    patient: a.patient,
    for: { kind: 'appointment' as const, id: a.id, label: `Appointment · ${a.service.name}` },
    discount: null,
    serviceId: a.service.id,
    items: [{ label: a.service.name, gbp: p.priceGbp }],
    src: { appointment: a },
  };
  if (p.paidGbp > 0 && p.method) {
    const id = `ap-${a.id}`;
    const code = p.method === 'online' && seed(a.id) % 11 === 0 ? { code: 'WINTER10', offGbp: Math.round((p.priceGbp / 9) * 100) / 100 } : null;
    out.push({
      ...base,
      id,
      ref: refOf(id),
      at: p.method === 'online' ? a.bookedAt : a.start,
      method: p.method,
      card: p.method === 'online' ? cardFor(a.patient.id) : null,
      amountGbp: p.paidGbp,
      status: statusOf(p.paidGbp, p.refundedGbp),
      refundOf: null,
      refundableGbp: p.method === 'online' ? Math.max(0, Math.round((p.paidGbp - p.refundedGbp) * 100) / 100) : 0,
      discount: code,
      takenBy: p.method === 'in-pharmacy' ? 'Megan Lloyd' : null,
    });
    if (p.refundedGbp > 0) {
      out.push({
        ...base,
        id: `${id}-r`,
        ref: refOf(`${id}-r`),
        at: shift(a.cancelledAt ?? a.start, 60),
        method: p.method,
        card: p.method === 'online' ? cardFor(a.patient.id) : null,
        amountGbp: -p.refundedGbp,
        status: 'refunded',
        refundOf: id,
        refundableGbp: 0,
        takenBy: 'Aisha Patel',
        reason: a.status === 'did-not-attend' ? 'No-show' : 'Cancelled by patient',
      });
    }
  }
  const owes = p.balanceGbp > 0 && a.status !== 'cancelled' && a.status !== 'did-not-attend';
  if (owes) {
    const id = `ap-${a.id}-due`;
    out.push({ ...base, id, ref: refOf(id), at: a.start, method: null, card: null, amountGbp: p.balanceGbp, status: 'unpaid', refundOf: null, refundableGbp: 0, takenBy: null });
  }
  return out;
}

function fromOrder(o: Order): LedgerRow[] {
  const p = o.payment;
  const fees = o.items.every((i) => i.source === 'document-fee');
  const base = {
    patient: { id: o.patient.id, name: o.patient.name },
    for: fees ? { kind: 'document-fee' as const, id: o.id, label: o.items.map((i) => i.shortName).join(', ') } : { kind: 'order' as const, id: o.id, label: `Order ${o.number}` },
    discount: null,
    items: o.items.map((i) => ({ label: `${i.qty > 1 ? `${i.qty} × ` : ''}${i.shortName}`, gbp: i.lineTotalGbp })),
    src: { order: o },
  };
  const out: LedgerRow[] = [];
  if (p.paidGbp > 0 && p.method && p.paidAt) {
    const id = `or-${o.id}`;
    const taker = [...o.activity].reverse().find((x) => /paid|payment/i.test(x.change))?.who ?? null;
    out.push({
      ...base,
      id,
      ref: refOf(id),
      at: p.paidAt,
      method: p.method,
      card: p.method === 'online' ? cardFor(o.patient.id) : null,
      amountGbp: p.paidGbp,
      status: statusOf(p.paidGbp, p.refundedGbp),
      refundOf: null,
      refundableGbp: p.method === 'online' ? Math.max(0, Math.round((p.paidGbp - p.refundedGbp) * 100) / 100) : 0,
      takenBy: p.method === 'in-pharmacy' ? (taker === 'Online shop' ? null : taker) : null,
    });
    if (p.refundedGbp > 0) {
      const when = [...o.activity].reverse().find((x) => /refund/i.test(x.change));
      out.push({
        ...base,
        id: `${id}-r`,
        ref: refOf(`${id}-r`),
        at: when?.at ?? p.paidAt,
        method: p.method,
        card: p.method === 'online' ? cardFor(o.patient.id) : null,
        amountGbp: -p.refundedGbp,
        status: 'refunded',
        refundOf: id,
        refundableGbp: 0,
        takenBy: when?.who ?? null,
        reason: o.stage === 'cancelled' ? 'Cancelled by patient' : 'Product unavailable',
      });
    }
  }
  if (p.balanceGbp > 0 && o.stage !== 'cancelled') {
    const id = `or-${o.id}-due`;
    out.push({ ...base, id, ref: refOf(id), at: o.createdAt, method: null, card: null, amountGbp: p.balanceGbp, status: 'unpaid', refundOf: null, refundableGbp: 0, takenBy: null });
  }
  return out;
}

/** The branch's share of a sick note (sample 40%); the rest is Healthya's fee for the doctor's review. */
export const NOTE_SHARE = 0.4;

function fromNote(n: SickNoteRequest): LedgerRow[] {
  const p = n.payment;
  // Only the branch's share is the branch's money: Taken and Net count that, not what the patient paid
  const share = Math.round(p.paidGbp * NOTE_SHARE * 100) / 100;
  const refundShare = Math.round(p.refundedGbp * NOTE_SHARE * 100) / 100;
  const base = {
    patient: { id: n.patient.id, name: n.patient.name },
    for: { kind: 'sick-note' as const, id: n.id, label: NOTE_TYPE[n.type] },
    discount: null,
    items: [
      { label: `${NOTE_TYPE[n.type]}: paid by the patient`, gbp: p.paidGbp },
      { label: 'Healthya’s fee for the doctor’s review', gbp: -(p.paidGbp - share) },
    ],
    card: cardFor(n.patient.id),
    method: 'online' as const,
    src: { note: n },
  };
  const out: LedgerRow[] = [
    // Sick notes are refunded automatically when declined, never by hand here
    { ...base, id: p.paymentId, ref: refOf(p.paymentId), at: p.paidAt, amountGbp: share, status: statusOf(share, refundShare), refundOf: null, refundableGbp: 0, takenBy: null },
  ];
  if (p.refundedGbp > 0 && p.refundedAt) {
    out.push({ ...base, id: `${p.paymentId}-r`, ref: refOf(`${p.paymentId}-r`), at: p.refundedAt, amountGbp: -refundShare, status: 'refunded', refundOf: p.paymentId, refundableGbp: 0, takenBy: 'Automatic', reason: 'Declined by the doctor: refunded automatically' });
  }
  return out;
}

export function buildLedger(appointments: Appointment[], orders: Order[], notes: SickNoteRequest[], extra: PaymentsExtra['extra']): LedgerRow[] {
  const rows: LedgerRow[] = [
    ...appointments.flatMap(fromAppointment),
    ...orders.flatMap(fromOrder),
    ...notes.flatMap(fromNote),
    ...extra.map((x) => ({ ...x, refundOf: null, refundableGbp: 0, discount: null, takenBy: x.method === 'in-pharmacy' ? 'Megan Lloyd' : null, flagged: x.flagged || Math.abs(x.amountGbp) >= IMPOSSIBLE_GBP })),
  ];
  return rows.sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0));
}

/** Rows that count towards totals: not failed, not flagged. */
export const counts = (r: LedgerRow) => r.status !== 'failed' && !r.flagged;
export const isRefund = (r: LedgerRow) => r.amountGbp < 0;
export const isTaken = (r: LedgerRow) => counts(r) && !isRefund(r) && r.status !== 'unpaid';

export type PayView = 'all' | 'online' | 'in-pharmacy' | 'refunds' | 'unpaid';
export const PAY_VIEWS: { id: PayView; label: string; note: string; allTime?: boolean; warn?: boolean }[] = [
  { id: 'all', label: 'All', note: 'Every payment, refund and failed attempt in the period, newest first.' },
  { id: 'online', label: 'Online', note: 'Paid by card when booking or ordering, and refunds back to the card.' },
  { id: 'in-pharmacy', label: 'In pharmacy', note: 'Taken at the till. Refunds for these are made at the till too.' },
  { id: 'refunds', label: 'Refunds', note: 'Money given back in the period. Each one links to the payment it refunds.' },
  { id: 'unpaid', label: 'Owes us', note: 'Owed by patients for appointments and orders, whatever the date. Oldest first.', allTime: true, warn: true },
];

export function inPayView(r: LedgerRow, v: PayView) {
  switch (v) {
    case 'all':
      return r.status !== 'unpaid';
    case 'online':
      return r.method === 'online';
    case 'in-pharmacy':
      return r.method === 'in-pharmacy';
    case 'refunds':
      return isRefund(r);
    case 'unpaid':
      return r.status === 'unpaid';
  }
}

/** "−£15.00" for a refund, "Check this amount" for an impossible one. */
export function amountText(r: LedgerRow) {
  if (r.flagged) return 'Check this amount';
  return r.amountGbp < 0 ? `−${formatMoney(-r.amountGbp)}` : formatMoney(r.amountGbp);
}

/** Where the row's source lives. */
export function sourceHref(r: LedgerRow) {
  switch (r.for.kind) {
    case 'appointment':
      return r.for.id ? `/pm/appointments/${r.for.id}` : null;
    case 'order':
    case 'document-fee':
      return r.for.id ? `/pm/orders/${r.for.id}` : null;
    case 'sick-note':
      return `/pm/sick-notes/${r.for.id}`;
  }
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Plain rows as CSV. A cell a spreadsheet would run as a formula is kept as text. */
export const csvText = (head: string[], rows: (string | number)[][]) =>
  [head, ...rows].map((r) => r.map((v) => csvCell(typeof v === 'string' && /^[=+@-]/.test(v) ? `'${v}` : String(v))).join(',')).join('\n');

/** CSV for the accountant: exactly the rows on screen. */
export function ledgerCsv(rows: LedgerRow[]) {
  const head = ['Date', 'Reference', 'Patient', 'For', 'Method', 'Amount (GBP)', 'Status', 'Refund of'];
  const lines = rows.map((r) =>
    [
      r.at.replace('T', ' ').slice(0, 16),
      r.ref,
      r.patient?.name ?? '',
      r.for.label,
      r.method ? METHOD_LABEL[r.method] : '',
      r.flagged ? 'CHECK' : r.amountGbp.toFixed(2),
      PAY_STATUS[r.status].label,
      r.refundOf ? (rows.find((x) => x.id === r.refundOf)?.ref ?? r.refundOf) : '',
    ]
      .map(csvCell)
      .join(','),
  );
  return [head.join(','), ...lines].join('\r\n');
}

/** Downloads text the page made itself. Nothing is fetched. */
export function downloadText(name: string, text: string, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
