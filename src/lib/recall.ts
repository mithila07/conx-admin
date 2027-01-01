import { useSyncExternalStore } from 'react';
import type { Edits, PatientLine } from './campaignPatients';
import type { ContactTask, ReadinessKind, RecallCampaign, RecallCampaignStatus, RecallChannel, RecallData, RecallList, RecallOpportunity, RecallPurpose, RecallSettings, ServiceSetting, Tone } from '../types/contract';
import { formatCount } from './format';

/**
 * Recall rules (recall-v2-design.md). Every £ is the service's own price from Settings › Services,
 * so Recall, Home and the service page agree. Counts are as of the data's asOf time.
 */

export const CHANNEL: Record<RecallChannel, { label: string; icon: string }> = {
  sms: { label: 'Text', icon: 'comment-sms' },
  whatsapp: { label: 'WhatsApp', icon: 'whatsapp' },
  email: { label: 'Email', icon: 'envelope' },
};

export const PURPOSE: Record<RecallPurpose, { label: string; help: string }> = {
  care: { label: 'Health reminder', help: 'For NHS or clinical care. Goes to everyone who needs it and hasn’t opted out of health reminders.' },
  offer: { label: 'Special offer', help: 'For private services and promotions. Goes only to patients who agreed to offers.' },
  record: { label: 'Details request', help: 'Asks a patient to complete their own record, and never mentions a service or an offer. Goes to everyone who hasn’t opted out.' },
};

export const CAMPAIGN_STATUS: Record<RecallCampaignStatus, { label: string; tone: Tone }> = {
  'needs-approval': { label: 'Needs approval', tone: 'warning' },
  'always-on': { label: 'Sending automatically', tone: 'info' },
  scheduled: { label: 'Scheduled', tone: 'neutral' },
  sending: { label: 'Sending', tone: 'info' },
  paused: { label: 'Paused', tone: 'warning' },
  finished: { label: 'Finished', tone: 'neutral' },
  draft: { label: 'Draft', tone: 'neutral' },
};

export const PATIENT_STATUS: Record<RecallCampaign['patients'][number]['status'], { label: string; tone: Tone }> = {
  sent: { label: 'Sent', tone: 'neutral' },
  opened: { label: 'Opened', tone: 'neutral' },
  tapped: { label: 'Clicked', tone: 'neutral' },
  booked: { label: 'Booked', tone: 'info' },
  attended: { label: 'Attended', tone: 'success' },
  'did-not-attend': { label: 'Missed appointment', tone: 'critical' },
  'walk-in': { label: 'Will walk in', tone: 'info' },
  'not-for-me': { label: 'Said not for me', tone: 'neutral' },
};

export const MATCHED: Record<NonNullable<RecallCampaign['patients'][number]['matched']>, string> = {
  link: 'Booked from the message',
  phone: 'Phoned, matched by NHS number',
  'in-pharmacy': 'In the pharmacy, matched by NHS number',
};

/** "1,284 eligible" or "46 due". Eligible: meets the criteria for a one-off or seasonal service. Due: the time since their last one has passed. */
export const readinessWord = (n: number) => `${formatCount(n)} eligible`;
/** "eligible for flu vaccination" or "due a blood pressure check". */
export const readyFor = (service: string) => `eligible for ${service}`;
/** For records that only name the service: vaccines are seasonal or one-off, so patients are eligible, never due. */
export const kindOf = (service: string): ReadinessKind => (/flu|pneumo|covid|travel|vaccin/i.test(service) ? 'eligible' : 'due');

/** The service's own price: the NHS fee for an NHS service, otherwise your private price. */
export const priceOf = (s: ServiceSetting | undefined) => (s?.funding === 'nhs' ? (s.price.nhsFeeGbp ?? s.price.privatePriceGbp) : (s?.price.privatePriceGbp ?? s?.price.nhsFeeGbp)) ?? 0;

export type OpportunityRow = RecallOpportunity & {
  service: ServiceSetting | undefined;
  name: string;
  funding: 'nhs' | 'private';
  offered: boolean;
  price: number;
  /** Set by the service, never by the person sending. */
  purpose: RecallPurpose;
  /** Due, less everyone left out, and for an offer only those who said yes to offers. */
  canInvite: number;
  leftOut: { label: string; n: number }[];
  /** £ that can be booked: min(can invite, free slots in 14 days) × price. The sort order. */
  bookableGbp: number;
};

/** Health reminders are for NHS services, or private ones with a course of treatment (a due-back time). Anything else is a special offer. */
export const careAllowed = (s: ServiceSetting | undefined) => !s || s.funding === 'nhs' || s.followUp.dueBack !== null;

/** One row per service, most £ that can be booked first; services the branch doesn't offer last. */
export function opportunityRows(opps: RecallOpportunity[], services: ServiceSetting[] | undefined): OpportunityRow[] {
  return opps
    .map((o) => {
      const s = services?.find((x) => x.id === o.serviceId);
      const price = priceOf(s);
      const purpose: RecallPurpose = careAllowed(s) ? 'care' : 'offer';
      const canInvite = purpose === 'care' ? o.contactable : Math.min(o.contactable, o.agreedToOffers);
      const ex = o.excluded;
      const leftOut = [
        { label: 'Haven’t said yes to offers', n: o.contactable - canInvite },
        { label: 'Already booked', n: ex.alreadyBooked },
        { label: 'Opted out', n: ex.optedOut },
        { label: 'No mobile or email', n: ex.noContact },
        { label: 'Said not for me', n: ex.notForMe },
        { label: 'Messaged recently', n: ex.contactedRecently },
        { label: 'Died (NHS records)', n: ex.deceased },
      ].filter((v) => v.n > 0);
      return { ...o, service: s, name: s?.name ?? o.serviceId, funding: s?.funding ?? 'private', offered: s?.offered ?? false, price, purpose, canInvite, leftOut, bookableGbp: Math.min(canInvite, o.freeSlots.fortnight) * price };
    })
    .sort((a, b) => Number(b.offered) - Number(a.offered) || b.bookableGbp - a.bookableGbp);
}

/** What a campaign needs to know about the service it books, even one with no eligibility audience. */
export function serviceFacts(r: { rows: OpportunityRow[]; services?: ServiceSetting[] }, id: string | null | undefined) {
  const row = r.rows.find((o) => o.serviceId === id);
  const s = row?.service ?? r.services?.find((x) => x.id === id);
  return row || s ? { service: s, name: row?.name ?? s!.name, price: row?.price ?? priceOf(s), funding: row?.funding ?? s!.funding, kind: row?.kind, freeSlots: row?.freeSlots } : undefined;
}

/** An invite already looking after this service, if any. */
export const liveFor = (cs: RecallCampaign[], serviceId: string) => cs.find((c) => c.serviceId === serviceId && ['always-on', 'sending', 'scheduled', 'needs-approval'].includes(c.status));

/** Never named in a message: the text says only the pharmacy (recall-v2-design.md 5). */
const SENSITIVE = new Set(['contraception', 'nhs-contraception-review', 'contraceptive-pill-review-private', 'contraceptive-injection', 'ehc', 'emergency-contraception-follow-up', 'ed', 'erectile-dysfunction-review', 'premature-ejaculation-treatment', 'weight', 'weight-loss-injection-review', 'sexual-health-screen', 'chlamydia-test', 'sti-treatment', 'genital-herpes-treatment', 'prep-consultation', 'low-mood-support', 'stress-and-anxiety-support']);
export const isSensitive = (serviceId: string | null | undefined) => !!serviceId && SENSITIVE.has(serviceId);

/** More than this many patients in one send needs the manager's OK (sample value). */
export const APPROVAL_OVER = 100;
/** Automatic invites: when they go each day, and the free slots a service needs to keep sending (sample values). */
export const AUTO_AT = '09:30';
/** When every audience is worked out again, each night (sample: still to confirm). */
export const AUDIENCE_REFRESH = '06:00';
export const AUTO_MIN_SLOTS = 3;

/** Review aid: ?send=off is a team member without "Send invites" permission. */
export const canSendInvites = () => new URLSearchParams(window.location.search).get('send') !== 'off';

/* ---------------- Money ---------------- */

type Range = { from: string; to: string };
const inWeek = (week: string, r: Range) => {
  const end = new Date(week);
  end.setDate(end.getDate() + 6);
  return week <= r.to && end.toISOString().slice(0, 10) >= r.from;
};

export type CampaignMoney = { sent: number; booked: number; attended: number; bookedGbp: number; earnedGbp: number; spentGbp: number };

export function campaignMoney(c: RecallCampaign, r?: Range): CampaignMoney {
  const weeks = r ? c.weeks.filter((w) => inWeek(w.week, r)) : c.weeks;
  const t = weeks.reduce((n, w) => ({ sent: n.sent + w.sent, booked: n.booked + w.booked, attended: n.attended + w.attended, spentGbp: n.spentGbp + w.spentGbp }), { sent: 0, booked: 0, attended: 0, spentGbp: 0 });
  return { ...t, bookedGbp: t.booked * c.priceGbp, earnedGbp: t.attended * c.priceGbp, spentGbp: Math.round(t.spentGbp * 100) / 100 };
}

export function totalMoney(cs: RecallCampaign[], r?: Range): CampaignMoney {
  return cs.map((c) => campaignMoney(c, r)).reduce(
    (n, m) => ({ sent: n.sent + m.sent, booked: n.booked + m.booked, attended: n.attended + m.attended, bookedGbp: n.bookedGbp + m.bookedGbp, earnedGbp: n.earnedGbp + m.earnedGbp, spentGbp: n.spentGbp + m.spentGbp }),
    { sent: 0, booked: 0, attended: 0, bookedGbp: 0, earnedGbp: 0, spentGbp: 0 },
  );
}

/** Booked after a campaign, week by week, oldest first. The last one is the week so far. */
export function bookedByWeek(cs: RecallCampaign[], now: Date, weeks = 6) {
  const monday = new Date(`${thisWeek(now).from}T12:00:00`);
  return Array.from({ length: weeks }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() - 7 * (weeks - 1 - i));
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), value: cs.reduce((n, c) => n + c.weeks.filter((w) => w.week === iso).reduce((m, w) => m + w.booked, 0), 0) };
  });
}

/** Spent so far this calendar month, for the monthly cap. */
export function spentThisMonth(cs: RecallCampaign[], now: Date) {
  const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  return totalMoney(cs, { from, to: now.toISOString().slice(0, 10) }).spentGbp;
}

/** This month's invited, booked and came in for one service. */
export const monthFor = (cs: RecallCampaign[], serviceId: string, now: Date) =>
  totalMoney(cs.filter((c) => c.serviceId === serviceId), { from: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`, to: now.toISOString().slice(0, 10) });

/** This week, Monday to today. */
export function thisWeek(now: Date): Range {
  const d = new Date(now);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const iso = (v: Date) => `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  return { from: iso(d), to: iso(now) };
}

/* ---------------- Reach and cost ---------------- */

/** Cheapest first: email is free, then WhatsApp, then a text for everyone else. */
export const CHANNEL_ORDER: RecallChannel[] = ['email', 'whatsapp', 'sms'];
export const inOrder = (cs: RecallChannel[]) => CHANNEL_ORDER.filter((c) => cs.includes(c));
export const whatsappOn = (s: RecallSettings | null | undefined) => !!s && s.whatsapp.status === 'approved' && s.whatsapp.on;

export type Split = Record<RecallChannel, number>;
/** Each patient once, on the cheapest way that reaches them. `reach` has no WhatsApp row while it is off, and its count is of patients without an email. */
export function splitByChannel(patients: number, reach: RecallData['reach'], only?: RecallChannel): Split {
  if (only) return { email: 0, whatsapp: 0, sms: 0, [only]: patients };
  const by = (c: RecallChannel) => reach.find((r) => r.channel === c)?.reachable ?? 0;
  const email = Math.round((patients * by('email')) / Math.max(1, by('email') + by('sms')));
  const whatsapp = Math.round(((patients - email) * by('whatsapp')) / Math.max(1, by('sms')));
  return { email, whatsapp, sms: patients - email - whatsapp };
}

/** £ by channel for one send. A long text counts as more than one. */
export function costOf(split: Split, price: RecallSettings['pricePence'], segments: number) {
  const sms = (split.sms * price.sms * segments) / 100;
  const whatsapp = (split.whatsapp * price.whatsapp) / 100;
  return { email: 0, whatsapp, sms, total: sms + whatsapp };
}

const BY: Record<RecallChannel, string> = { email: 'by email', whatsapp: 'by WhatsApp', sms: 'by text' };
/** "5 by email, 4 by WhatsApp, 9 by text". */
export const sentWords = (split: Split) => CHANNEL_ORDER.filter((c) => split[c] > 0).map((c) => `${split[c]} ${BY[c]}`).join(', ');
/** "8 email, 16 WhatsApp, 14 text". */
export const channelCounts = (split: Split) => CHANNEL_ORDER.filter((c) => split[c] > 0).map((c) => `${split[c]} ${c === 'whatsapp' ? 'WhatsApp' : c === 'sms' ? 'text' : 'email'}`).join(', ');
/** "email first, then WhatsApp, then text". */
export function channelWords(cs: RecallChannel[], order?: RecallChannel[]) {
  const o = order ?? inOrder(cs);
  if (o.length === 1) return o[0] === 'email' ? 'email only' : BY[o[0]];
  const w = o.map((c) => (c === 'whatsapp' ? 'WhatsApp' : c === 'sms' ? 'text' : 'email'));
  return `${w[0]} first, then ${w.slice(1).join(', then ')}`;
}

const GSM = /^[\n\r -~£€¥èéùìòÇØøÅå_ÆæßÉÄÖÑÜ§¿äöñüà]*$/;
/** SMS segments: 160 characters, or 153 each when longer (70 and 67 outside the GSM set). The link counts as 23. */
export function smsSegments(body: string) {
  const text = body.replace(/\{\{booking link\}\}/g, 'x'.repeat(23)).replace(/\{\{patient first name\}\}/g, 'Margaret').replace(/\{\{pharmacy\}\}/g, 'Riverside Pharmacy').replace(/\{\{service\}\}/g, 'flu jab').replace(/\{\{next available times\}\}/g, 'Tue 14:00, 14:20 or 15:00');
  const gsm = GSM.test(text);
  const [one, many] = gsm ? [160, 153] : [70, 67];
  const n = text.length <= one ? 1 : Math.ceil(text.length / many);
  return { chars: text.length, segments: Math.max(1, n), gsm };
}

export const MERGE_FIELDS = ['patient first name', 'pharmacy', 'service', 'booking link', 'next available date', 'next available times', 'price'] as const;

/** Healthya's branded email: the pharmacy edits the words only (recall-v2-design.md 5). Limits per field. */
export const EMAIL_LIMITS = { subject: 80, preview: 100, heading: 60, body: 600, button: 25 } as const;
export type EmailWords = { subject: string; preview: string; heading: string; body: string; button: string };
export type Templates = { sms: { body: string }; whatsapp: { body: string }; email: EmailWords };
/** Anything in braces that isn't one of ours, as it was typed. */
export const badFields = (body: string) => [...body.matchAll(/\{+[^{}]*\}+/g)].map((m) => m[0]).filter((f) => !MERGE_FIELDS.some((x) => f === `{{${x}}}`));

export function merge(body: string, p: { firstName: string; pharmacy: string; service: string; price?: string; nextFree?: string; nextTimes?: string }) {
  return body
    .replace(/\{\{price\}\}/g, p.price ?? '£18.00')
    .replace(/\{\{next available date\}\}/g, p.nextFree ?? 'Fri 4 Dec')
    .replace(/\{\{next available times\}\}/g, p.nextTimes ?? 'Tue 14:00, 14:20 or 15:00')
    .replace(/\{\{patient first name\}\}/g, p.firstName)
    .replace(/\{\{pharmacy\}\}/g, p.pharmacy)
    .replace(/\{\{service\}\}/g, p.service)
    .replace(/\{\{booking link\}\}/g, 'rvsd.uk/b/7KQ2');
}

/** WhatsApp only sends wording it has approved, so the manager picks one and can't write their own. The booking link is a button. */
export function whatsappWordings(purpose: RecallPurpose, service: string, kind?: ReadinessKind, opts?: { isPrivate?: boolean; again?: boolean }): { id: string; label: string; body: string }[] {
  const stop = purpose === 'offer' ? ' Reply STOP to stop offers.' : ' Reply STOP to stop reminders.';
  if (opts?.isPrivate) return [{ id: 'standard', label: 'Private wording', body: `Hi {{patient first name}}, it’s time to book your next appointment at {{pharmacy}}. Tap below to choose a time.${stop}` }];
  const lead = opts?.again
    ? `Hi {{patient first name}}, there’s still time to book your ${service} at {{pharmacy}}.`
    : purpose === 'care'
      ? kind === 'due'
        ? `Hi {{patient first name}}, you’re due your ${service} at {{pharmacy}}.`
        : `Hi {{patient first name}}, you can now book your ${service} at {{pharmacy}}.`
      : kind === 'due'
        ? `Hi {{patient first name}}, your ${service} is due again at {{pharmacy}}.`
        : `Hi {{patient first name}}, {{pharmacy}} now offers ${service}.`;
  return [
    { id: 'standard', label: 'Ask to book', body: `${lead} Tap below to choose a time that suits you.${stop}` },
    { id: 'times', label: 'With your next available times', body: `${lead} Next available: {{next available times}}. Tap below to choose.${stop}` },
  ];
}

export function defaultTemplates(purpose: RecallPurpose, service: string, kind?: ReadinessKind, opts?: { isPrivate?: boolean; again?: boolean }): Templates {
  const whatsapp = { body: whatsappWordings(purpose, service, kind, opts)[0].body };
  // Private wording: only the pharmacy is named
  if (opts?.isPrivate) {
    const s = ' Reply STOP to stop reminders.';
    const body = 'Hi {{patient first name}}, it’s time to book your next appointment at {{pharmacy}}. Choose a time: {{booking link}}';
    return {
      sms: { body: `${body.replace('’', "'")}${s}` },
      whatsapp,
      email: { subject: 'Your next appointment at {{pharmacy}}', preview: 'Choose a time that suits you.', heading: 'Time to book your next appointment', body: 'Hi {{patient first name}},\n\nIt’s time to book your next appointment at {{pharmacy}}. The next available appointment is {{next available date}}.', button: 'Book a time' },
    };
  }
  if (opts?.again) {
    const s = purpose === 'offer' ? ' Reply STOP to stop offers.' : ' Reply STOP to stop reminders.';
    const t = defaultTemplates(purpose, service, kind);
    return { ...t, whatsapp, sms: { body: `Hi {{patient first name}}, there's still time to book your ${service} at {{pharmacy}}. Next available: {{next available times}}. Book: {{booking link}}${s}` }, email: { ...t.email, subject: `Still time to book your ${service}`, heading: `Still time to book your ${service}` } };
  }
  const stop = purpose === 'offer' ? ' Reply STOP to stop offers.' : ' Reply STOP to stop reminders.';
  const due = kind === 'due';
  const lead = purpose === 'care' ? (due ? `Hi {{patient first name}}, you're due your {{service}} at {{pharmacy}}.` : `Hi {{patient first name}}, you can now book your {{service}} at {{pharmacy}}.`) : due ? `Hi {{patient first name}}, your {{service}} is due again at {{pharmacy}}.` : `Hi {{patient first name}}, {{pharmacy}} now offers {{service}}.`;
  return {
    sms: { body: `${lead} Book a time that suits you: {{booking link}}${stop}` },
    whatsapp,
    email: {
      subject: purpose === 'care' ? (due ? `Your ${service} is due` : `You can now book your ${service}`) : `${service[0].toUpperCase()}${service.slice(1)} at {{pharmacy}}`,
      preview: purpose === 'care' ? 'Book a time that suits you. The next available appointment is {{next available date}}.' : 'Book online in a minute. The next available appointment is {{next available date}}.',
      heading: purpose === 'care' || due ? `Time for your ${service}` : `${service[0].toUpperCase()}${service.slice(1)}, now at {{pharmacy}}`,
      body: `Hi {{patient first name}},\n\n${purpose === 'care' || due ? `${due ? 'You’re due' : 'You can now book'} your ${service}${purpose === 'offer' ? ', for {{price}}' : ''}.` : `{{pharmacy}} now offers ${service}, for {{price}}.`} It takes about 15 minutes, and the next available appointment is {{next available date}}.\n\nIf you’ve already had it elsewhere, tap “Not for me” on the booking page and we won’t remind you again.`,
      button: 'Book a time',
    },
  };
}

/** Sick notes awareness: a special offer, asked for online, so it never talks about appointment times. Sample wording until the clinical lead signs it off. */
export const SICK_NOTES_WORDS: Templates = {
  sms: { body: "Hi {{patient first name}}, {{pharmacy}} can now help with sick notes. Ask online, and a doctor will review it: {{booking link}} Reply STOP to stop offers." },
  whatsapp: { body: 'Hi {{patient first name}}, {{pharmacy}} can now help with sick notes. Ask online, and a doctor will review your request. Reply STOP to stop offers.' },
  email: {
    subject: 'Sick notes at {{pharmacy}}',
    preview: 'Ask online, and a doctor will review your request.',
    heading: 'Need a sick note?',
    body: 'Hi {{patient first name}},\n\nYou can now ask for a sick note online through {{pharmacy}}. A doctor reviews every request and decides whether a note is right for you.\n\nIf they agree, it’s emailed to you. If they don’t, you get your money back.',
    button: 'Ask for a sick note',
  },
};

const toMins = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
export function inQuietHours(time: string, q: RecallSettings['quiet']) {
  const t = toMins(time);
  const from = toMins(q.from);
  const to = toMins(q.to);
  return from > to ? t >= from || t < to : t >= from && t < to;
}

/* ---------------- Changes made in this review session ---------------- */

type HistoryLine = RecallData['history'][number];
type Store = { edits: Edits; added: RecallCampaign[]; patch: Record<string, Partial<RecallCampaign>>; archived: Record<string, boolean>; lists: RecallList[]; fixed: string[]; emailed: string[]; history: HistoryLine[] };
let store: Store = { edits: {}, added: [], patch: {}, archived: {}, lists: [], fixed: [], emailed: [], history: [] };
const subs = new Set<() => void>();
const put = (p: Partial<Store>) => {
  store = { ...store, ...p };
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export const useRecallChanges = () => useSyncExternalStore(subscribe, () => store);

/** Adds the invite, or replaces the one with the same id (a draft being finished). */
export function saveCampaign(c: RecallCampaign) {
  if (store.added.some((a) => a.id === c.id)) put({ added: store.added.map((a) => (a.id === c.id ? c : a)) });
  else put({ added: [c, ...store.added] });
}
export const patchCampaign = (id: string, p: Partial<RecallCampaign>) => put({ patch: { ...store.patch, [id]: { ...store.patch[id], ...p } } });
export const saveList = (l: RecallList) => put({ lists: [l, ...store.lists.filter((x) => x.id !== l.id)] });
export const archiveList = (id: string, archived: boolean) => put({ archived: { ...store.archived, [id]: archived } });
/** Every action is written to the campaign history. */
export const logRecall = (line: HistoryLine) => put({ history: [line, ...store.history] });
/** Moves patients from one custom audience to another. Either end can be left out. */
export function moveLines(lines: PatientLine[], from: string | null, to: string) {
  const edits = { ...store.edits };
  const ids = lines.map((l) => l.id);
  const was = (id: string) => edits[id] ?? { added: [], removed: [] };
  if (from) edits[from] = { added: was(from).added.filter((l) => !ids.includes(l.id)), removed: [...was(from).removed, ...ids] };
  edits[to] = { added: [...lines, ...was(to).added.filter((l) => !ids.includes(l.id))], removed: was(to).removed.filter((id) => !ids.includes(id)) };
  put({ edits });
}
export const fixContact = (id: string) => put({ fixed: [...store.fixed, id] });
export const askByEmail = (id: string) => put({ emailed: [...store.emailed, id] });

export function withChanges(data: RecallData | null, s: Store): RecallData | null {
  if (!data) return null;
  const byId = <T extends { id: string }>(first: T[], rest: T[]) => [...first, ...rest.filter((r) => !first.some((f) => f.id === r.id))];
  const campaigns = byId(s.added, data.campaigns).map((c) => (s.patch[c.id] ? { ...c, ...s.patch[c.id] } : c));
  const lists = byId(s.lists, data.lists).map((l) => (l.id in s.archived ? { ...l, archived: s.archived[l.id] } : l));
  const contactTasks = data.contactTasks.filter((t) => !s.fixed.includes(t.id));
  const done = data.contactTasks.filter((t) => s.fixed.includes(t.id));
  const checked = done.filter((t) => t.missing.includes('nhs-match')).length;
  const contacts = {
    ready: data.contacts.ready + done.length,
    missing: data.contacts.missing - (done.length - checked),
    checking: data.contacts.checking - checked,
    thisWeek: data.contacts.thisWeek - done.filter((t) => t.visit.kind !== 'last').length,
  };
  return { ...data, campaigns, lists, contactTasks, contacts, history: [...s.history, ...data.history] };
}

/** Patients in today who can't be reached: Home, the menu badge and Contacts to fix share this count. */
export const inToday = (d: RecallData | null) => (d?.contactTasks ?? []).filter((t: ContactTask) => t.visit.kind === 'today').length;
export const waiting = (d: RecallData | null) => (d?.campaigns ?? []).filter((c) => c.status === 'needs-approval');

/** Sends in the next 7 days, soonest first, for invites that are still live. */
export function goingOut(d: RecallData) {
  const live = (id: string) => d.campaigns.find((c) => c.id === id && ['always-on', 'scheduled', 'sending'].includes(c.status));
  return d.plan.flatMap((p) => {
    const c = live(p.campaignId);
    return c ? [{ ...p, campaign: c }] : [];
  });
}

export const plainService = (name: string) => name.toLowerCase().replace(/ \((nhs|private)\)/, '').replace('vaccination', 'jab');

export const asOfText = (iso: string) => {
  const d = new Date(iso);
  return `patient data as of ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} today`;
};
