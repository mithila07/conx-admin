/**
 * Settings (pharmacy manager): the list of settings, the search, and a review-only store so
 * changes can be made, saved and discarded on mock data. The real API replaces the store.
 */
import { useCallback, useState, useSyncExternalStore } from 'react';
import type { SettingChange, SettingFile, SettingGroup, SettingMeta } from '../types/contract';
import { pmUser } from './sample';
import { useMock } from './useMock';

export const TODAY = '2026-12-08';

export type SettingDef = Omit<SettingMeta, 'lastChanged'> & {
  /** One sentence on what the setting changes, in the manager's words. */
  summary: string;
  icon: string;
  /** Where this lived in the old portal. Search matches these too. */
  oldNames: string[];
  /** When a saved change takes effect. */
  effect?: string;
};

export const SETTING_GROUPS: { id: SettingGroup; label: string }[] = [
  { id: 'pharmacy', label: 'Pharmacy' },
  { id: 'team', label: 'Team' },
  { id: 'services', label: 'Services' },
  { id: 'prices', label: 'Prices' },
  { id: 'payments', label: 'Payments and refunds' },
  { id: 'messages', label: 'Patient messages' },
  { id: 'alerts', label: 'Team alerts' },
  { id: 'plan', label: 'Plan and billing' },
];

const def = (d: Partial<SettingDef> & Pick<SettingDef, 'id' | 'group' | 'title' | 'summary' | 'icon'>): SettingDef => ({
  keywords: [],
  oldNames: [],
  scope: 'branch',
  canEdit: true,
  ...d,
});

export const SETTINGS: SettingDef[] = [
  def({
    id: 'pharmacy-details',
    group: 'pharmacy',
    title: 'Pharmacy details',
    icon: 'shop',
    summary: 'The name, address and contact details patients see for this pharmacy.',
    keywords: ['name', 'address', 'phone', 'email', 'website', 'logo', 'gphc', 'ods', 'ods code', 'ods number', 'registration', 'contact', 'profile'],
    effect: 'Shows on new messages and your booking page as soon as you save.',
  }),
  def({
    id: 'opening-hours',
    group: 'pharmacy',
    title: 'Opening hours',
    icon: 'clock',
    summary: 'When patients can book, and when the pharmacy is shown as open on your website.',
    keywords: ['hours', 'open', 'closed', 'bank holidays', 'special days', 'closures', 'breaks', 'lunch', 'times'],
    oldNames: ['Business hours', 'Rota Management'],
    effect: 'Applies to new bookings straight away. Bookings already made stay as they are.',
  }),
  def({
    id: 'users-and-roles',
    group: 'team',
    title: 'Users and roles',
    icon: 'users',
    summary: 'Who can sign in at this pharmacy, and what each person can do.',
    keywords: ['users', 'team', 'staff', 'invite', 'add user', 'roles', 'permissions', 'disable', 'deactivate', 'reset password', 'sms', 'logs', 'activity', 'ncrs', 'audit', 'clinician', 'prescriber', 'customer support'],
    oldNames: ['System Users'],
    effect: 'A new role applies the next time the person signs in.',
  }),
  def({
    id: 'rota-setup',
    group: 'team',
    title: 'Rota setup',
    icon: 'calendar-clock',
    summary: 'How you run the rota, and the usual shift times. Set once; who works each week is in Appointments.',
    keywords: ['rota', 'rooms', 'shift', 'default shift', 'usual shift', 'schedule', 'calendar', 'clinician led', 'pharmacy led', 'clinicians each day'],
    oldNames: ['Rota Management', 'Rota of Clinicians'],
    effect: 'Applies to new bookings and shifts straight away. Bookings already made stay as they are.',
  }),
  def({
    id: 'services',
    group: 'services',
    title: 'Services',
    icon: 'stethoscope',
    summary: 'The services patients can book at this pharmacy, and how each one is booked, paid for and followed up.',
    keywords: ['services', 'switch on', 'enable', 'disable', 'pgd', 'ready', 'booking journey', 'pharmacy first', 'vaccination', 'configure', 'appointment type', 'reminders', 'aftercare', 'booking rules', 'follow-up', 'website', 'questionnaire', 'user journey'],
    oldNames: ['Pre-Consult', 'Active', 'Disabled'],
    effect: 'A service you switch on can be booked straight away. One you switch off keeps its booked appointments.',
  }),
  def({
    id: 'shop-products',
    group: 'services',
    title: 'Shop products',
    icon: 'shopping-bag',
    summary: 'The medicines and products patients can buy from your online shop.',
    keywords: ['shop', 'products', 'otc', 'p-meds', 'poms', 'private poms', 'medicines', 'publish'],
    oldNames: ['Product Management', 'Private POMs'],
    effect: 'Published products show in your shop straight away.',
  }),
  def({
    id: 'consultation-prices',
    group: 'prices',
    title: 'Consultation prices',
    icon: 'tags',
    summary: 'What patients pay for each private service, and the deposit taken when they book online.',
    keywords: ['prices', 'price', 'deposit', 'cost', 'fee', 'token amount', 'full amount', 'symptoms'],
    oldNames: ['Price Configuration', 'Appointment Config', 'Pricing Configs for Symptoms'],
    effect: 'New prices apply to new bookings. Patients already booked pay what they were quoted.',
  }),
  def({
    id: 'medicine-pricing',
    group: 'prices',
    title: 'Medicine pricing',
    icon: 'pills',
    summary: 'How much is added to the cost of a medicine to reach the price a patient pays.',
    keywords: ['markup', 'medicines', 'drugs', 'minimum price', 'bands', 'margin'],
    oldNames: ['Price Configuration', 'Consultation Drugs', 'Admin Minimum Price'],
    scope: 'account',
    effect: 'Applies to medicines supplied from today. Orders already paid for keep their price.',
  }),
  def({
    id: 'document-fees',
    group: 'prices',
    title: 'Document fees',
    icon: 'document',
    summary: 'What patients pay for a private prescription, a referral note or a sick note.',
    keywords: ['prescription', 'referral note', 'sick note', 'fit note', 'documents', 'fees'],
    oldNames: ['Price Configuration', 'Downloads'],
    scope: 'account',
    canEdit: false,
    effect: 'Applies to documents issued from today.',
  }),
  def({
    id: 'refund-rules',
    group: 'payments',
    title: 'Refund rules',
    icon: 'refund-alt',
    summary: 'What a patient gets back when they cancel or do not turn up.',
    keywords: ['refunds', 'cancel', 'cancellation', 'did not attend', 'dna', 'no show', 'money back'],
    oldNames: ['Price Configuration', 'Appointment Config'],
    effect: 'Applies to bookings made from today. Earlier bookings keep the rules they were made under.',
  }),
  def({
    id: 'payment-methods',
    group: 'payments',
    title: 'Payment methods',
    icon: 'credit-card',
    summary: 'How patients can pay this pharmacy, online and at the counter.',
    keywords: ['card', 'online payments', 'payout', 'bank', 'cash', 'till'],
    canEdit: false,
  }),
  def({
    id: 'discount-codes',
    group: 'payments',
    title: 'Discount codes',
    icon: 'ticket',
    summary: 'Codes patients can enter when they book online to pay less.',
    keywords: ['discount', 'codes', 'voucher', 'promo', 'coupon', 'offer'],
    oldNames: ['Discount Codes'],
    effect: 'A new code works straight away, from its start date.',
  }),
  def({
    id: 'notifications',
    group: 'messages',
    title: 'Notifications',
    icon: 'bell',
    summary: 'The messages patients get by themselves when something happens.',
    keywords: ['notifications', 'email', 'sms', 'text', 'reminder', 'booking confirmed', 'prescription ready'],
    oldNames: ['Patient Booking Email Notification', 'Prescription Ready Notifications', 'Price Configuration'],
    effect: 'Applies to messages sent from now on.',
  }),
  def({
    id: 'message-templates',
    group: 'messages',
    title: 'Message templates',
    icon: 'envelope',
    summary: 'Ready-written messages your team can send to patients.',
    keywords: ['templates', 'messages', 'sms', 'email', 'merge fields', 'wording'],
    oldNames: ['Communications', 'Templates'],
    effect: 'A new template can be used straight away.',
  }),
  def({
    id: 'campaigns',
    group: 'messages',
    title: 'Campaigns',
    icon: 'megaphone',
    summary: 'The rules every campaign follows: how you reach patients, how often, when, and what you spend.',
    keywords: ['recall', 'campaigns', 'sender name', 'quiet hours', 'frequency cap', 'spend cap', 'whatsapp', 'attribution', 'invites'],
    oldNames: ['Recall'],
    effect: 'Applies to campaigns sent from now on. Campaigns already sending pick it up within the hour.',
  }),
  def({
    id: 'team-alerts',
    group: 'alerts',
    title: 'Team alerts',
    icon: 'megaphone',
    summary: 'Which team members get an email when something needs attention.',
    keywords: ['alerts', 'safety', 'failed payments', 'new booking', 'questionnaire', 'issues', 'emails'],
    effect: 'Applies to alerts sent from now on.',
  }),
  def({
    id: 'plan-and-billing',
    group: 'plan',
    title: 'Plan and billing',
    icon: 'receipt',
    summary: 'Your plan and prices, usage this month, how you pay, invoices and price changes.',
    keywords: ['plan', 'subscription', 'billing', 'invoice', 'invoices', 'products', 'healthya', 'direct debit', 'card', 'payment method', 'usage', 'vat', 'price changes', 'pricing history'],
    oldNames: ['Subscription', 'Plan and products', 'Pricing history', 'Billing and usage'],
    canEdit: false,
  }),
];

export const DEFAULT_SETTING = SETTINGS[0].id;
export const settingById = (id: string | undefined) => SETTINGS.find((s) => s.id === id);

export type SettingHit = { def: SettingDef; /** Set when the match came from an old name. */ oldName?: string };

/** Matches titles, keywords and the old names, so people trained on the old layout still land in the right place. */
export function searchSettings(query: string): SettingHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return SETTINGS.map((d) => ({ def: d }));
  const hits: SettingHit[] = [];
  for (const d of SETTINGS) {
    const group = SETTING_GROUPS.find((g) => g.id === d.group)?.label ?? '';
    if (d.title.toLowerCase().includes(q) || group.toLowerCase().includes(q) || d.keywords.some((k) => k.includes(q) || q.includes(k))) {
      hits.push({ def: d });
      continue;
    }
    const old = d.oldNames.find((n) => n.toLowerCase().includes(q) || q.includes(n.toLowerCase()));
    if (old) hits.push({ def: d, oldName: old });
  }
  return hits;
}

/* ---------------- Review-only store ---------------- */

type Entry = { saved?: unknown; draft?: unknown; lastChanged?: SettingChange; history?: SettingChange[] };
const store = new Map<string, Entry>();
const listeners = new Set<() => void>();
let version = 0;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const put = (key: string, patch: Entry) => {
  store.set(key, { ...store.get(key), ...patch });
  version++;
  listeners.forEach((l) => l());
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Review aid: add ?save=fail to any settings URL to see a failed save. */
const saveFails = () => new URLSearchParams(window.location.search).get('save') === 'fail';

export type Setting<T> = {
  state: 'loading' | 'ready' | 'empty' | 'error';
  retry: () => void;
  /** What is on screen: the unsaved changes if there are any, otherwise what is saved. */
  value: T | null;
  saved: T | null;
  dirty: boolean;
  saving: boolean;
  failed: boolean;
  lastChanged: SettingChange | null;
  history: SettingChange[];
  /** Changes the draft. The save bar appears. */
  set: (next: T | ((v: T) => T)) => void;
  /** Applies a change straight away, for actions that confirm on their own (invite, delete). */
  commit: (fn: (v: T) => T, what: string) => void;
  discard: () => void;
  /** What the change log says was changed. */
  save: (what?: string) => Promise<boolean>;
};

export function useSetting<T>(id: string, branchId: string): Setting<T> {
  const mock = useMock<SettingFile<T>>(`settings/${id}`, branchId);
  useSyncExternalStore(subscribe, () => version);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const key = `${branchId}|${id}`;
  const e = store.get(key) ?? {};
  const loaded = mock.state === 'ready' || mock.state === 'empty';
  const base = loaded ? (mock.data?.value ?? null) : null;
  const saved = (e.saved as T | undefined) ?? base;
  const value = (e.draft as T | undefined) ?? saved;
  const dirty = e.draft !== undefined && !same(e.draft, saved);
  const history = e.history ?? mock.data?.history ?? [];

  const set = useCallback(
    (next: T | ((v: T) => T)) => {
      const cur = store.get(key) ?? {};
      const from = (cur.draft as T | undefined) ?? (cur.saved as T | undefined) ?? base;
      if (from === null) return;
      put(key, { draft: typeof next === 'function' ? (next as (v: T) => T)(from) : next });
    },
    [key, base],
  );

  const stamp = (what: string): Pick<Entry, 'lastChanged' | 'history'> => {
    const change = { by: pmUser.name, at: new Date().toISOString(), what };
    return { lastChanged: change, history: [change, ...(store.get(key)?.history ?? mock.data?.history ?? [])] };
  };

  const commit = (fn: (v: T) => T, what: string) => {
    const cur = store.get(key) ?? {};
    const from = (cur.saved as T | undefined) ?? base;
    if (from === null) return;
    put(key, { saved: fn(from), draft: cur.draft !== undefined ? fn(cur.draft as T) : undefined, ...stamp(what) });
  };

  const discard = () => {
    setFailed(false);
    put(key, { draft: undefined });
  };

  const save = async (what = 'Changed') => {
    setSaving(true);
    setFailed(false);
    await wait(700);
    setSaving(false);
    if (saveFails()) {
      setFailed(true);
      return false;
    }
    const cur = store.get(key) ?? {};
    if (cur.draft !== undefined) put(key, { saved: cur.draft, draft: undefined, ...stamp(what) });
    return true;
  };

  return {
    state: mock.state,
    retry: mock.retry,
    value,
    saved,
    dirty,
    saving,
    failed,
    lastChanged: e.lastChanged ?? mock.data?.lastChanged ?? null,
    history,
    set,
    commit,
    discard,
    save,
  };
}

/* ---------------- Formatting ---------------- */

const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 2 });
export const money = (n: number) => gbp.format(n);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const parse = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
export const day = (iso: string) => {
  const d = parse(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
export const weekdayDay = (iso: string) => `${WEEKDAYS[parse(iso).getDay()]} ${day(iso)}`;
export const dayTime = (iso: string) => {
  const d = parse(iso);
  return `${day(iso)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const weekdayOf = (iso: string) => (['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const)[parse(iso).getDay()];
/* Field values as Astryx hands them back. An empty number field is NaN, so a page can tell "blank" from 0. */
export const num = (v: number | string | null | undefined) => (v === null || v === undefined || v === '' ? NaN : Number(v));
export const text = (v: string) => v;
export const ticked = (v: boolean) => v;

/** 06:00 to 23:00 in 15-minute steps. */
export const TIMES: string[] = Array.from({ length: 69 }, (_, i) => {
  const m = 360 + i * 15;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
});

