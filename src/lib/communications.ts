import { useSyncExternalStore } from 'react';
import type { Appointment, CallNote, Enquiry, MessageKind, MessageRow, Order, SickNoteRequest, Tone } from '../types/contract';
import { messagesOf, sentFor } from './appointments';
import { NOTE_TYPE } from './sicknotes';

/*
 * The rules for Communications (communications-design.md). Automatic messages are worked out
 * from the appointments, orders and sick notes they belong to, so a patient's record, the
 * appointment and this page all show the same messages. Campaign messages live in Campaigns.
 */

export const KIND_LABEL: Record<MessageKind, string> = {
  confirmation: 'Booking confirmed',
  moved: 'Booking rescheduled',
  cancelled: 'Booking cancelled',
  reminder: 'Reminder, 1 day before',
  aftercare: 'Aftercare',
  'order-ready': 'Order ready',
  'sick-note': 'Sick note',
  staff: 'Sent by staff',
};

export const MSG_STATUS: Record<MessageRow['status'], { label: string; tone: Tone }> = {
  delivered: { label: 'Delivered', tone: 'success' },
  sent: { label: 'Sent', tone: 'info' },
  failed: { label: 'Failed', tone: 'critical' },
};

export const CHANNEL_LABEL = { email: 'Email', sms: 'SMS', push: 'App' } as const;

export const CALL_KIND: Record<CallNote['kind'], string> = { 'call-in': 'Call in', 'call-out': 'Call out', note: 'Note' };
export const ENQUIRY_STATUS: Record<Enquiry['status'], { label: string; tone: Tone }> = {
  new: { label: 'New', tone: 'warning' },
  replied: { label: 'Replied', tone: 'success' },
  closed: { label: 'Closed', tone: 'neutral' },
};

/** What a provider says when a message doesn't arrive. */
const SMS_FAILS = ['Number not in use', 'Patient opted out of texts', 'Phone off or out of signal for 72 hours'];

const KIND_OF: Record<string, MessageKind> = {
  'Booking confirmed': 'confirmation',
  'Reminder, 1 day before': 'reminder',
  'Booking cancelled': 'cancelled',
  'Booking rescheduled': 'moved',
  Aftercare: 'aftercare',
};

const FIRST_LINE: Record<MessageKind, (x: string) => string> = {
  confirmation: (s) => `Your ${s} appointment is booked.`,
  moved: (s) => `Your ${s} appointment has moved.`,
  cancelled: (s) => `Your ${s} appointment is cancelled.`,
  reminder: (s) => `A reminder: your ${s} appointment is tomorrow.`,
  aftercare: (s) => `After your ${s}: what to do next.`,
  'order-ready': () => 'Your order is ready for collection.',
  'sick-note': (s) => s,
  staff: (s) => s,
};

const seed = (s: string) => [...s].reduce((n, c) => n + c.charCodeAt(0), 0);

/** Services whose name shouldn't appear in a text (sexual health, contraception, erectile dysfunction). */
const SENSITIVE = /^(ehc|contraception|ed|chlamydia|contraceptive|sexual|erectile)/;
/** "Flu vaccination (NHS)" → "flu vaccination": the name as it reads mid-sentence, acronyms kept. */
const serviceWords = (name: string) => {
  const n = name.replace(/ \((NHS|private)\)$/i, '');
  return /^[A-Z]{2}/.test(n) ? n : n[0].toLowerCase() + n.slice(1);
};

export function buildMessages(appointments: Appointment[], orders: Order[], notes: SickNoteRequest[], staff: MessageRow[], now: Date, smsGbp: number): MessageRow[] {
  const out: MessageRow[] = [];
  for (const a of appointments) {
    const all = [...messagesOf(a, now), ...sentFor(a.id)];
    all.forEach((m, i) => {
      const kind = KIND_OF[m.kind] ?? (/remind/i.test(m.kind) ? 'reminder' : /cancel/i.test(m.kind) ? 'cancelled' : 'confirmation');
      out.push({
        id: `${a.id}-${i}`,
        sentAt: m.at,
        patient: a.patient,
        channel: m.channel,
        kind,
        // Sensitive services never show their name on a lock screen; others keep the service name's own casing
        summary: FIRST_LINE[kind](m.channel === 'sms' && SENSITIVE.test(a.service.id) ? 'pharmacy' : serviceWords(a.service.name)),
        about: { kind: 'appointment', id: a.id, label: `${a.service.name} · ${a.ref}` },
        status: m.delivered ? 'delivered' : 'failed',
        failReason: m.delivered ? null : SMS_FAILS[seed(a.id) % SMS_FAILS.length],
        sentBy: null,
        costGbp: m.channel === 'sms' ? smsGbp : null,
        serviceId: a.service.id,
      });
    });
  }
  for (const o of orders) {
    o.messages.forEach((m, i) =>
      out.push({
        id: `or-${o.id}-${i}`,
        sentAt: m.sentAt,
        patient: { id: o.patient.id, name: o.patient.name },
        channel: m.channel,
        kind: 'order-ready',
        summary: FIRST_LINE['order-ready'](''),
        about: { kind: 'order', id: o.id, label: `Order ${o.number}` },
        status: 'delivered',
        failReason: null,
        sentBy: null,
        costGbp: m.channel === 'sms' ? smsGbp : null,
      }),
    );
  }
  for (const n of notes) {
    const done = n.timeline.find((t) => t.step === 'issued' || t.step === 'declined');
    if (!done) continue;
    out.push({
      id: `sn-${n.id}`,
      sentAt: done.at,
      patient: { id: n.patient.id, name: n.patient.name },
      channel: 'email',
      kind: 'sick-note',
      summary: done.step === 'issued' ? `Your ${NOTE_TYPE[n.type].toLowerCase()} is attached.` : 'We could not issue your note. Your payment has been refunded.',
      about: { kind: 'sick-note', id: n.id, label: `${NOTE_TYPE[n.type]} · ${n.ref}` },
      status: 'delivered',
      failReason: null,
      sentBy: 'Healthya on your behalf',
      costGbp: null,
    });
  }
  out.push(...staff.map((m) => ({ ...m, costGbp: m.channel === 'sms' ? smsGbp : null })));
  return out.filter((m) => new Date(m.sentAt) <= now).sort((x, y) => (x.sentAt < y.sentAt ? 1 : -1));
}

export type CommView = 'messages' | 'failed' | 'calls' | 'enquiries';

/** What to do about a failed message. */
export function fixFor(m: MessageRow): 'contact' | 'resend' {
  return /not in use|bounced|does not exist/i.test(m.failReason ?? '') ? 'contact' : 'resend';
}

/* ---------------- Review-only store: calls logged, enquiries answered, messages resent ---------------- */

type Store = { calls: CallNote[]; enquiries: Record<string, Enquiry['status']>; resent: Record<string, string> };
let store: Store = { calls: [], enquiries: {}, resent: {} };
const listeners = new Set<() => void>();
const set = (next: Partial<Store>) => {
  store = { ...store, ...next };
  listeners.forEach((l) => l());
};
export const useCommStore = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
  );

/** The only way to create a call entry. Opening a patient record never does. */
export const logCall = (c: CallNote) => set({ calls: [c, ...store.calls] });
export const setEnquiry = (id: string, s: Enquiry['status']) => set({ enquiries: { ...store.enquiries, [id]: s } });
export const markResent = (id: string, at: string) => set({ resent: { ...store.resent, [id]: at } });
