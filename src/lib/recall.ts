import { useSyncExternalStore } from 'react';
import type {
  RecallAudience,
  RecallCampaign,
  RecallCampaignStatus,
  RecallChannel,
  RecallData,
  RecallOpportunity,
  RecallPurpose,
  RecallSettings,
  ServiceSetting,
  Tone,
} from '../types/contract';
import { formatMoney } from './format';

/**
 * Recall rules (recall-design.md). Every £ is the service's own price from Settings › Services,
 * so Recall, Home and the service page agree. Counts are as of the data's asOf time.
 */

export const CHANNEL: Record<RecallChannel, { label: string; icon: string }> = {
  sms: { label: 'SMS', icon: 'comment-sms' },
  whatsapp: { label: 'WhatsApp', icon: 'messages' },
  email: { label: 'Email', icon: 'envelope' },
};

export const PURPOSE: Record<RecallPurpose, { label: string; help: string }> = {
  care: { label: 'Health reminder', help: 'For patients due NHS or clinical care. Goes to everyone due who hasn’t opted out of health reminders.' },
  offer: { label: 'Special offer', help: 'For private services and promotions. Goes only to patients who agreed to offers.' },
};

export const CAMPAIGN_STATUS: Record<RecallCampaignStatus, { label: string; tone: Tone }> = {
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
  tapped: { label: 'Tapped, not booked', tone: 'warning' },
  booked: { label: 'Booked', tone: 'info' },
  attended: { label: 'Came in', tone: 'success' },
  'did-not-attend': { label: 'No-show', tone: 'critical' },
  'walk-in': { label: 'Said they’ll walk in', tone: 'info' },
  'not-for-me': { label: 'Not for me', tone: 'neutral' },
};

export const MATCHED: Record<NonNullable<RecallCampaign['patients'][number]['matched']>, string> = {
  link: 'Booked from the invite',
  phone: 'Phoned, matched by NHS number',
  'in-pharmacy': 'In the pharmacy, matched by NHS number',
};

/** The service's own price: the NHS fee for an NHS service, otherwise your private price. */
export const priceOf = (s: ServiceSetting | undefined) => (s?.funding === 'nhs' ? (s.price.nhsFeeGbp ?? s.price.privatePriceGbp) : (s?.price.privatePriceGbp ?? s?.price.nhsFeeGbp)) ?? 0;

export type OpportunityRow = RecallOpportunity & { service: ServiceSetting | undefined; name: string; funding: 'nhs' | 'private'; offered: boolean; price: number; value: number };

/** One row per service. Offered services first, by £ value; services the branch doesn't offer last. */
/**
 * Care reminders are for NHS services, or private services with a course of treatment (a due-back rule).
 * Anything else is an Offer, which goes only to patients who agreed to offers.
 */
export const careAllowed = (s: ServiceSetting | undefined) => !s || s.funding === 'nhs' || s.followUp.dueBack !== null;

export function opportunityRows(opps: RecallOpportunity[], services: ServiceSetting[] | undefined): OpportunityRow[] {
  return opps
    .map((o) => {
      const s = services?.find((x) => x.id === o.serviceId);
      const price = priceOf(s);
      // "Can contact" is after consent for the purpose this service is sent as, so every page and the builder agree
      const contactable = careAllowed(s) ? o.contactable : Math.min(o.contactable, o.agreedToOffers);
      return { ...o, contactable, service: s, name: s?.name ?? o.serviceId, funding: s?.funding ?? 'private', offered: s?.offered ?? false, price, value: contactable * price };
    })
    .sort((a, b) => Number(b.offered) - Number(a.offered) || b.value - a.value);
}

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

/** "£24 back for every £1", or null when nothing was spent. */
export function returnText(earned: number, spent: number): string | null {
  if (spent <= 0) return null;
  if (earned <= 0) return 'Nothing earned yet';
  const r = earned / spent;
  return r >= 10 ? `£${Math.round(r).toLocaleString('en-GB')} back for every £1` : `£${r.toFixed(2)} back for every £1`;
}

/** Spent so far this calendar month, for the monthly cap. */
export function spentThisMonth(cs: RecallCampaign[], now: Date) {
  const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  return totalMoney(cs, { from, to: now.toISOString().slice(0, 10) }).spentGbp;
}

/* ---------------- Reach and cost ---------------- */

/** Share of contactable patients each channel reaches (sample, from the branch's contact data). */
export function coverage(reach: RecallData['reach']) {
  const top = Math.max(...reach.map((r) => r.reachable), 1);
  const f = Object.fromEntries(reach.map((r) => [r.channel, Math.min(0.95, r.reachable / (top / 0.9))])) as Record<RecallChannel, number>;
  return f;
}

/**
 * Who gets what, in fallback order: each patient once, on the first channel they can receive.
 * Choosing every channel reaches every contactable patient.
 */
export function fallbackSplit(contactable: number, channels: RecallChannel[], f: Record<RecallChannel, number>) {
  // Only channels the branch can use; a channel missing from the reach figures reaches no one
  const share = (c: RecallChannel) => (Number.isFinite(f[c]) ? f[c] : 0);
  const union = (cs: RecallChannel[]) => 1 - cs.reduce((p, c) => p * (1 - share(c)), 1);
  const full = union(CHANNELS) || 1;
  let left = 1;
  const out = channels.map((c) => {
    const part = left * share(c);
    left -= part;
    return { channel: c, patients: Math.round((contactable * part) / full) };
  });
  return out;
}

const GSM = /^[\n\r -~£€¥èéùìòÇØøÅå_ÆæßÉÄÖÑÜ§¿äöñüà]*$/;
/** SMS segments: 160 characters, or 153 each when longer (70 and 67 outside the GSM set). The link counts as 23. */
export function smsSegments(body: string) {
  const text = body.replace(/\{booking link\}/g, 'x'.repeat(23)).replace(/\{first name\}/g, 'Margaret').replace(/\{pharmacy\}/g, 'Riverside Pharmacy').replace(/\{service\}/g, 'flu jab');
  const gsm = GSM.test(text);
  const [one, many] = gsm ? [160, 153] : [70, 67];
  const n = text.length <= one ? 1 : Math.ceil(text.length / many);
  return { chars: text.length, segments: Math.max(1, n), gsm };
}

export const MERGE_FIELDS = ['first name', 'pharmacy', 'service', 'booking link', 'next free date', 'price'] as const;

/** WhatsApp stays hidden until it has a price (recall-design.md 8a). */
export const WHATSAPP_PRICED = false;
export const CHANNELS: RecallChannel[] = WHATSAPP_PRICED ? ['sms', 'whatsapp', 'email'] : ['sms', 'email'];

/** Healthya's branded email: the pharmacy edits the words only (recall-design.md 8b). Limits per field. */
export const EMAIL_LIMITS = { subject: 80, preview: 100, heading: 60, body: 600, button: 25 } as const;
export type EmailWords = { subject: string; preview: string; heading: string; body: string; button: string };
export type Templates = { sms: { body: string }; whatsapp: { body: string }; email: EmailWords };
export const badFields = (body: string) => [...body.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]).filter((f) => !(MERGE_FIELDS as readonly string[]).includes(f));

export function merge(body: string, p: { firstName: string; pharmacy: string; service: string; price?: string; nextFree?: string }) {
  return body
    .replace(/\{price\}/g, p.price ?? '£18.00')
    .replace(/\{next free date\}/g, p.nextFree ?? 'Fri 4 Dec')
    .replace(/\{first name\}/g, p.firstName)
    .replace(/\{pharmacy\}/g, p.pharmacy)
    .replace(/\{service\}/g, p.service)
    .replace(/\{booking link\}/g, 'rvsd.uk/b/7KQ2');
}

/** A service the patient has had here before and is due again (flu every year, a review), from its due rule. */
export const isRepeat = (rule: string | undefined) => !!rule && /last year|again|review|repeat|recheck|supply|second dose/i.test(rule);

export function defaultTemplates(purpose: RecallPurpose, service: string, repeat = false): Templates {
  const stop = purpose === 'offer' ? ' Reply STOP to stop offers.' : ' Reply STOP to stop reminders.';
  const lead = purpose === 'care' ? `Hi {first name}, you're due your {service} at {pharmacy}.` : repeat ? `Hi {first name}, your {service} is due again at {pharmacy}.` : `Hi {first name}, {pharmacy} now offers {service}.`;
  return {
    sms: { body: `${lead} Book a time that suits you: {booking link}${stop}` },
    whatsapp: { body: `${lead} Tap to choose a time: {booking link}${stop}` },
    email: {
      subject: purpose === 'care' ? `Your ${service} is due` : `${service[0].toUpperCase()}${service.slice(1)} at {pharmacy}`,
      preview: purpose === 'care' ? 'Book a time that suits you. The next free slot is {next free date}.' : 'Book online in a minute. The next free slot is {next free date}.',
      heading: purpose === 'care' || repeat ? `Time for your ${service}` : `${service[0].toUpperCase()}${service.slice(1)}, now at {pharmacy}`,
      body: `Hi {first name},\n\n${purpose === 'care' || repeat ? `You’re due your ${service}${purpose === 'offer' ? ', for {price}' : ''}.` : `{pharmacy} now offers ${service}, for {price}.`} It takes about 15 minutes, and the next free slot is {next free date}.\n\nIf you’ve already had it elsewhere, tap “Not for me” on the booking page and we won’t remind you again.`,
      button: 'Book a time',
    },
  };
}

/* ---------------- New campaign ---------------- */

export type Draft = {
  name: string;
  serviceId: string | null;
  audienceId: string | null;
  /** Patients picked on another page (Patients › Due back, a follow-up group). */
  patientCount: number | null;
  source: string | null;
  purpose: RecallPurpose;
  channels: RecallChannel[];
  templates: Templates;
  /** Invite only the first N, soonest due. Null invites everyone. */
  firstN: number | null;
  /** Always-on: the days and time invites go out. */
  sendDays: string[];
  sendTime: string;
  /** Monthly budget for paid messages; required when SMS is used. */
  budgetGbp: number | null;
  whenSpent: 'email-then-pause' | 'pause';
  when: 'always-on' | 'once';
  daysBeforeDue: number;
  sendAt: 'now' | 'later';
  date: string;
  time: string;
  pace: boolean;
  paceDays: number;
  reminderIfNotBooked: boolean;
  reminderDays: number;
  reminderBeforeAppointment: boolean;
};

export type Check = { id: string; label: string; pass: boolean; fix: string | null; href?: string };

export type Audience = { due: number; contactable: number; excluded: { label: string; n: number }[]; heldBack: number };

/** Who a draft reaches: due, less every exclusion, and for an Offer only those who agreed to offers. */
export function audienceFor(d: Draft, o: OpportunityRow | undefined, a: RecallAudience | undefined): Audience {
  if (d.patientCount !== null) {
    const contactable = Math.round(d.patientCount * 0.92);
    return { due: d.patientCount, contactable, excluded: [{ label: 'No mobile or email', n: d.patientCount - contactable }], heldBack: 0 };
  }
  if (o) {
    const ex = o.excluded;
    const offerOnly = d.purpose === 'offer' ? Math.max(0, o.contactable - Math.min(o.contactable, o.agreedToOffers)) : 0;
    const contactable = o.contactable - offerOnly;
    const heldBack = Math.round(contactable * 0.035);
    return {
      due: o.dueNow,
      contactable: contactable - heldBack,
      heldBack,
      excluded: [
        { label: 'Already booked', n: ex.alreadyBooked },
        { label: 'Opted out', n: ex.optedOut },
        { label: 'Said “Not for me”', n: ex.notForMe },
        { label: 'Deceased (NHS records)', n: ex.deceased },
        { label: 'No mobile or email', n: ex.noContact },
        { label: 'Contacted in the last 7 days', n: ex.contactedRecently },
        ...(offerOnly ? [{ label: 'Didn’t agree to offers', n: offerOnly }] : []),
        { label: 'Over the frequency cap', n: heldBack },
      ].filter((x) => x.n > 0),
    };
  }
  if (a) {
    const contactable = Math.round(a.count * (d.purpose === 'offer' ? 0.66 : 0.87));
    return { due: a.count, contactable, heldBack: 0, excluded: [{ label: d.purpose === 'offer' ? 'Didn’t agree to offers, or no contact' : 'Opted out, or no contact', n: a.count - contactable }] };
  }
  return { due: 0, contactable: 0, excluded: [], heldBack: 0 };
}

export function estimate(d: Draft, reach: number, f: Record<RecallChannel, number>, s: RecallSettings, past: RecallCampaign[], price: number) {
  const split = fallbackSplit(reach, d.channels, f);
  const seg = smsSegments(d.templates.sms.body).segments;
  const pence = (c: RecallChannel) => (c === 'sms' ? s.pricePence.sms * seg : c === 'whatsapp' ? s.pricePence.whatsapp : 0);
  const messages = split.reduce((n, x) => n + x.patients, 0);
  const remind = d.reminderIfNotBooked ? 0.55 : 0;
  const costGbp = split.reduce((n, x) => n + (x.patients * pence(x.channel) * (1 + remind)) / 100, 0);
  const same = past.filter((c) => c.sent >= 50 && (d.serviceId ? c.serviceId === d.serviceId : true));
  const rate = same.length ? same.reduce((n, c) => n + c.booked, 0) / same.reduce((n, c) => n + c.sent, 0) : null;
  const lift = rate === null ? 1 : (d.reminderIfNotBooked ? 1 : 0.85);
  const expectedBookings = rate === null ? null : Math.round(messages * rate * lift);
  return { split, segments: seg, messages, costGbp: Math.round(costGbp * 100) / 100, expectedBookings, expectedGbp: expectedBookings === null ? null : expectedBookings * price, rate };
}

const toMins = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
export function inQuietHours(time: string, q: RecallSettings['quiet']) {
  const t = toMins(time);
  const from = toMins(q.from);
  const to = toMins(q.to);
  return from > to ? t >= from || t < to : t >= from && t < to;
}

/** Every check is worked out from the draft. Send stays off until all pass. */
export function checks(
  d: Draft,
  o: { reach: number; service: ServiceSetting | undefined; cost: number; spentThisMonth: number; settings: RecallSettings; hasAudience: boolean },
): Check[] {
  const s = o.settings;
  const fields = (['sms', 'whatsapp', 'email'] as RecallChannel[]).filter((c) => d.channels.includes(c)).flatMap((c) => badFields(d.templates[c].body).map((f) => `{${f}}`));
  const noLink = d.channels.filter((c) => c !== 'email' && !d.templates[c].body.includes('{booking link}'));
  const e = d.templates.email;
  const emailBad = d.channels.includes('email') && ((Object.keys(EMAIL_LIMITS) as (keyof EmailWords)[]).some((k) => !e[k].trim() || e[k].length > EMAIL_LIMITS[k]) || [e.subject, e.preview, e.heading, e.button].some((x) => badFields(x).length > 0));
  const paid = d.channels.some((c) => c !== 'email');
  const bookingLive = !o.service || (o.service.offered && o.service.website.show && o.service.booking.online);
  const capLeft = s.spendCapGbp === null ? null : s.spendCapGbp - o.spentThisMonth;
  const all: (Check & { applies?: boolean })[] = [
    { id: 'who', label: o.reach > 0 ? `${o.reach.toLocaleString('en-GB')} patients chosen` : 'Patients chosen', pass: o.hasAudience && o.reach > 0, fix: o.hasAudience ? 'No one can be contacted. Choose another service or purpose.' : 'Choose a service or a saved audience in step 1.' },
    {
      id: 'consent',
      label: d.purpose === 'offer' ? 'Offer goes only to patients who agreed to offers' : 'Health reminder goes only to patients due care',
      // A care reminder needs a reason the patient is due: a service's due rule, a due-back list or a missed appointment
      pass: d.purpose === 'offer' || d.serviceId !== null || d.source !== null || d.audienceId === 'did-not-attend-30',
      fix: 'This list isn’t patients due care, so it can only be sent as an Offer. Choose Offer in step 1.',
    },
    { id: 'dpo', label: 'Consent rules signed off by your data protection officer (12 Nov 2026)', pass: true, fix: null },
    { id: 'channels', label: 'At least one channel', pass: d.channels.length > 0, fix: 'Add SMS or email in step 2.' },
    {
      id: 'templates',
      label: 'Messages ready',
      pass: d.channels.length > 0 && fields.length === 0 && noLink.length === 0 && !emailBad && d.channels.every((c) => d.templates[c].body.trim().length > 0),
      fix: emailBad ? 'Fill in every email field, within its limit, with Insert items from the list.' : fields.length ? `Fix ${fields.join(', ')}: use first name, pharmacy, service or booking link.` : noLink.length ? `Add {booking link} to the ${noLink.map((c) => CHANNEL[c].label).join(' and ')} message, or patients can’t book.` : 'Write a message for each channel.',
    },
    {
      id: 'whatsapp',
      applies: d.channels.includes('whatsapp'),
      label: 'WhatsApp template approved by Meta',
      pass: !d.channels.includes('whatsapp') || (s.whatsapp.status === 'approved' && d.purpose === 'care'),
      fix: s.whatsapp.status !== 'approved' ? 'WhatsApp isn’t set up for this branch. Remove WhatsApp, or set it up in Recall settings.' : 'Offer templates on WhatsApp are waiting for Meta’s approval, usually 1 working day. Remove WhatsApp to send now.',
    },
    {
      id: 'booking',
      label: 'Booking page is live',
      pass: bookingLive,
      fix: o.service && !o.service.offered ? `${o.service.name} isn’t offered at this branch. Switch it on first.` : 'Online booking is off for this service, so the link would lead nowhere. Turn on online booking.',
      href: o.service ? `/pm/settings/services/${o.service.id}#${o.service.offered ? 'booking-rules' : 'ready'}` : undefined,
    },
    {
      id: 'quiet',
      applies: d.when === 'once' && d.sendAt === 'later',
      label: `Not texted between ${s.quiet.from} and ${s.quiet.to}`,
      pass: d.when === 'always-on' || d.sendAt === 'now' || !inQuietHours(d.time, s.quiet),
      fix: `Patients aren’t messaged between ${s.quiet.from} and ${s.quiet.to}. Choose a time after ${s.quiet.to}.`,
    },
    {
      id: 'budget',
      applies: paid,
      label: d.budgetGbp ? `This month about ${formatMoney(o.cost)} of the ${formatMoney(d.budgetGbp)} spend limit${o.cost > d.budgetGbp ? `; then ${d.whenSpent === 'pause' ? 'it pauses' : 'email only, the rest pause'}` : ''}` : 'Spend limit set',
      pass: !paid || (d.budgetGbp !== null && d.budgetGbp > 0),
      fix: 'Texts cost money, so set how much to spend in step 3.',
    },
    {
      id: 'cap',
      label: capLeft === null ? 'No account-wide monthly limit set' : `Within your account-wide limit (${formatMoney(capLeft)} left of ${formatMoney(s.spendCapGbp ?? 0)})`,
      pass: capLeft === null || o.cost <= capLeft,
      fix: `This costs about ${formatMoney(o.cost)}, more than the ${formatMoney(Math.max(0, capLeft ?? 0))} left this month. Use email for some patients, invite fewer, or raise the limit.`,
      href: '/pm/settings/recall',
    },
  ];
  // Only the checks that apply to this campaign
  return all.filter((c) => c.applies !== false);
}

/* ---------------- Changes made in this review session ---------------- */

type Store = { added: RecallCampaign[]; patch: Record<string, Partial<RecallCampaign>>; archived: Record<string, boolean>; audiences: RecallAudience[] };
let store: Store = { added: [], patch: {}, archived: {}, audiences: [] };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export const useRecallChanges = () => useSyncExternalStore(subscribe, () => store);

export function addCampaign(c: RecallCampaign) {
  store = { ...store, added: [c, ...store.added] };
  emit();
}
export function patchCampaign(id: string, p: Partial<RecallCampaign>) {
  store = { ...store, patch: { ...store.patch, [id]: { ...store.patch[id], ...p } } };
  emit();
}
export function addAudience(a: RecallAudience) {
  store = { ...store, audiences: [a, ...store.audiences] };
  emit();
}
export function archiveAudience(id: string, archived: boolean) {
  store = { ...store, archived: { ...store.archived, [id]: archived } };
  emit();
}

export function withChanges(data: RecallData | null, s: Store): RecallData | null {
  if (!data) return null;
  const campaigns = [...s.added, ...data.campaigns].map((c) => (s.patch[c.id] ? { ...c, ...s.patch[c.id] } : c));
  const audiences = [...s.audiences, ...data.audiences].map((a) => (a.id in s.archived ? { ...a, archived: s.archived[a.id] } : a));
  const opportunities = data.opportunities.map((o) => {
    const on = campaigns.find((c) => c.serviceId === o.serviceId && c.status === 'always-on');
    return { ...o, alwaysOnCampaignId: on?.id ?? null };
  });
  return { ...data, campaigns, audiences, opportunities };
}

export const asOfText = (iso: string) => {
  const d = new Date(iso);
  return `patient data as of ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} today`;
};
