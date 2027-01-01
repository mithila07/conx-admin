import type { ListQuestion, RecallChannel, RecallData, RecallPurpose, ServiceSetting } from '../types/contract';
import { splitByChannel } from './recall';

/**
 * Patient lists (recall-v2-design.md 6): about 20 questions in plain words. Each reads as the end of
 * "Patients who…", with its blanks as the only things to fill in. Every question must be true.
 */
export type Blank = { id: string; label: string; kind: 'number' | 'choice' | 'service' | 'text'; options?: [string, string][]; min?: number; max?: number; start: string | number; width?: number };
export type QuestionDef = {
  key: string;
  group: string;
  /** Its name in the library. */
  name: string;
  /** The sentence: words and blanks in order. */
  parts: (string | Blank)[];
  offerOnly?: boolean;
  /** Medicines: health reminders only, and every use is logged. */
  medicines?: boolean;
  /** About health or a service: can't be combined with a birthday. */
  health?: boolean;
};

const num = (id: string, label: string, start: number, min: number, max: number): Blank => ({ id, label, kind: 'number', start, min, max, width: 76 });
const pick = (id: string, label: string, options: [string, string][], width = 170): Blank => ({ id, label, kind: 'choice', options, start: options[0][0], width });
const service: Blank = { id: 'service', label: 'Service', kind: 'service', start: 'flu-nhs', width: 260 };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const medicine = pick('group', 'Medicine', [['pill', 'the contraceptive pill'], ['bp', 'blood pressure tablets'], ['inhaler', 'an inhaler'], ['statin', 'a statin'], ['thinner', 'a blood thinner']], 230);

export const GROUPS = ['About them', 'Visits here', 'Medicines', 'Timing', 'Contact'];
export const MAX_QUESTIONS = 6;

export const QUESTIONS: QuestionDef[] = [
  { key: 'age', group: 'About them', name: 'Age', parts: ['are aged', num('from', 'From age', 18, 0, 110), 'to', num('to', 'To age', 70, 0, 110)] },
  { key: 'sex', group: 'About them', name: 'Sex', parts: ['are', pick('sex', 'Sex', [['female', 'female'], ['male', 'male']], 120)] },
  { key: 'distance', group: 'About them', name: 'Lives within', parts: ['live within', num('miles', 'Miles', 5, 1, 50), 'miles'] },
  { key: 'postcode', group: 'About them', name: 'Postcode area', parts: ['live in', { id: 'area', label: 'Postcode areas', kind: 'text', start: 'RV1', width: 140 }] },
  { key: 'language', group: 'About them', name: 'Language', parts: ['prefer', pick('language', 'Language', [['en', 'English'], ['pl', 'Polish'], ['ur', 'Urdu'], ['gu', 'Gujarati'], ['ro', 'Romanian']])] },
  { key: 'had', group: 'Visits here', name: 'Had a service', health: true, parts: ['had', service, 'in the last', num('months', 'Months', 12, 1, 60), 'months'] },
  { key: 'never', group: 'Visits here', name: 'Never had a service', health: true, parts: ['have never had', { ...service, start: 'pneumonia-vaccination-private' }, 'here'] },
  { key: 'last-visit', group: 'Visits here', name: 'Last visit', parts: ['last came in', pick('dir', 'More or less than', [['more', 'more than'], ['less', 'less than']], 130), num('months', 'Months', 12, 1, 60), 'months ago'] },
  { key: 'missed', group: 'Visits here', name: 'Missed an appointment', parts: ['missed an appointment in the last', num('days', 'Days', 30, 1, 365), 'days'] },
  { key: 'first-visit', group: 'Visits here', name: 'New patients', parts: ['first came in within the last', num('days', 'Days', 30, 1, 365), 'days'] },
  { key: 'spent', group: 'Visits here', name: 'Spent here', offerOnly: true, parts: ['have spent over £', num('gbp', 'Pounds', 100, 1, 5000), 'here in 12 months'] },
  { key: 'repeat', group: 'Medicines', name: 'Has a repeat for', medicines: true, health: true, parts: ['have a repeat for', medicine] },
  { key: 'started', group: 'Medicines', name: 'Started a new medicine', medicines: true, health: true, parts: ['started', medicine, 'in the last', num('days', 'Days', 28, 1, 180), 'days'] },
  { key: 'uncollected', group: 'Medicines', name: 'Hasn’t collected', medicines: true, health: true, parts: ['haven’t collected', medicine, 'in', num('days', 'Days', 45, 1, 365), 'days'] },
  { key: 'birthday', group: 'Timing', name: 'Birthday month', parts: ['have a birthday in', pick('month', 'Month', MONTHS.map((m, i) => [String(i + 1), m]))] },
  { key: 'due', group: 'Timing', name: 'Needs a service in a season', health: true, parts: ['need', service, 'in', pick('season', 'Season', [['winter', 'winter'], ['spring', 'spring'], ['summer', 'summer'], ['autumn', 'autumn']], 130)] },
  { key: 'reach', group: 'Contact', name: 'Can be reached by', parts: ['can be reached by', pick('channel', 'How', [['sms', 'text'], ['email', 'email'], ['whatsapp', 'WhatsApp']], 120)] },
  { key: 'not-invited', group: 'Contact', name: 'Not messaged lately', parts: ['haven’t been messaged in the last', num('days', 'Days', 30, 14, 365), 'days'] },
];
export const questionDef = (key: string) => QUESTIONS.find((q) => q.key === key);
export const blanks = (d: QuestionDef) => d.parts.filter((p): p is Blank => typeof p !== 'string');
export const startQuestion = (d: QuestionDef): ListQuestion => ({ key: d.key, values: Object.fromEntries(blanks(d).map((b) => [b.id, b.start])) });

export const BIRTHDAY_BLOCK = 'Birthday lists can’t be combined with health questions.';
/** Why a question can't be added now, or null. */
export function whyNot(d: QuestionDef, purpose: RecallPurpose, qs: ListQuestion[]): string | null {
  if (d.medicines && purpose === 'offer') return 'Health reminders only';
  if (d.offerOnly && purpose === 'care') return 'Special offers only';
  if (d.health && qs.some((q) => q.key === 'birthday')) return BIRTHDAY_BLOCK;
  if (d.key === 'birthday' && qs.some((q) => questionDef(q.key)?.health)) return BIRTHDAY_BLOCK;
  return null;
}
export const allowedFor = (q: ListQuestion, purpose: RecallPurpose) => {
  const d = questionDef(q.key);
  return !!d && !(d.medicines && purpose === 'offer') && !(d.offerOnly && purpose === 'care');
};

/** What's wrong with a filled-in question, or null. */
export function questionError(q: ListQuestion): string | null {
  const d = questionDef(q.key);
  if (!d) return null;
  for (const b of blanks(d)) {
    const v = q.values[b.id];
    if (b.kind === 'number' && (typeof v !== 'number' || Number.isNaN(v) || v < (b.min ?? 0) || v > (b.max ?? Infinity))) return `${b.label}: use ${b.min} to ${b.max}.`;
    if (b.kind === 'text' && !String(v ?? '').trim()) return `Fill in ${b.label.toLowerCase()}.`;
  }
  if (q.key === 'age' && Number(q.values.from) > Number(q.values.to)) return 'The first age must be the lower one.';
  return null;
}

/** "are aged 18 to 70" */
export function sentence(q: ListQuestion, services: ServiceSetting[] | undefined): string {
  const d = questionDef(q.key);
  if (!d) return '';
  return d.parts
    .map((p) => {
      if (typeof p === 'string') return p;
      const v = q.values[p.id];
      if (p.kind === 'service') return services?.find((s) => s.id === v)?.name ?? String(v);
      if (p.kind === 'choice') return p.options?.find(([id]) => id === String(v))?.[1] ?? String(v);
      return String(v);
    })
    .join(' ')
    .replace('£ ', '£');
}

/** The service a list is best invited to: the one they've never had, are due, or had before. */
export function serviceOf(qs: ListQuestion[]): string | null {
  for (const k of ['never', 'due', 'had']) {
    const q = qs.find((x) => x.key === k);
    if (q) return String(q.values.service);
  }
  return qs.some((q) => q.key === 'repeat' && q.values.group === 'pill') ? 'contraception' : null;
}

/** A name from the questions, until someone types their own. */
export function autoName(qs: ListQuestion[], services: ServiceSetting[] | undefined): string {
  if (!qs.length) return '';
  const t = qs.slice(0, 2).map((q) => sentence(q, services)).join(', ');
  return t[0].toUpperCase() + t.slice(1);
}

/* ---------------- The count (sample shares of the branch's patients; the real API counts) ---------------- */

const BANDS: { label: string; from: number; to: number; share: number }[] = [
  { label: 'Under 18', from: 0, to: 17, share: 0.06 },
  { label: '18–25', from: 18, to: 25, share: 0.12 },
  { label: '26–45', from: 26, to: 45, share: 0.3 },
  { label: '46–64', from: 46, to: 64, share: 0.3 },
  { label: '65+', from: 65, to: 95, share: 0.22 },
];
const SHARE: Record<string, (v: ListQuestion['values']) => number> = {
  sex: (v) => (v.sex === 'female' ? 0.54 : 0.46),
  distance: (v) => Math.min(1, 0.35 + Number(v.miles) * 0.11),
  postcode: (v) => Math.min(0.95, 0.34 * String(v.area).split(/[ ,]+/).filter(Boolean).length),
  language: (v) => ({ en: 0.88, pl: 0.04, ur: 0.03, gu: 0.03, ro: 0.02 })[String(v.language)] ?? 0.02,
  had: (v) => (String(v.service).startsWith('flu') ? 0.35 : v.service === 'travel-vacc' ? 0.0227 : 0.08) * Math.min(1, 0.6 + Number(v.months) / 15),
  never: (v) => (String(v.service).startsWith('flu') ? 0.6 : 0.767),
  'last-visit': (v) => (v.dir === 'more' ? Math.min(0.95, 1.5 / Number(v.months)) : Math.min(0.95, Number(v.months) / 14)),
  missed: (v) => (24 / 4891) * (Number(v.days) / 30),
  'first-visit': (v) => Math.min(1, (47 / 4891) * (Number(v.days) / 30)),
  spent: (v) => Math.max(0.01, 0.4 * Math.exp(-Number(v.gbp) / 120)),
  repeat: (v) => ({ pill: 0.041, bp: 0.17, inhaler: 0.09, statin: 0.14, thinner: 0.03 })[String(v.group)] ?? 0.05,
  started: (v) => 0.012 * (Number(v.days) / 28),
  uncollected: (v) => Math.max(0.004, 0.9 / Number(v.days)) * 0.5,
  birthday: () => 1 / 12,
  due: (v) => (String(v.service).startsWith('flu') ? 0.26 : 0.04),
  reach: (v) => (v.channel === 'sms' ? 0.6 : 0.21),
  'not-invited': (v) => Math.max(0.5, 1 - Number(v.days) / 400),
};
/** Share of agreed-to-offers, or not opted out of reminders, among matching patients with a contact detail. */
const REACHED: Record<RecallPurpose, number> = { care: 0.87, offer: 0.66, record: 0.87 };

export type ListCount = { count: number; reachable: number; email: number; whatsapp: number; sms: number; none: number; ages: { label: string; n: number }[] };

export function countList(qs: ListQuestion[], purpose: RecallPurpose, data: RecallData): ListCount {
  const base = data.contacts.ready + data.contacts.missing + data.contacts.checking;
  const f = qs.reduce((n, q) => n * (SHARE[q.key]?.(q.values) ?? 1), 1);
  const ages = qs.filter((q) => q.key === 'age');
  const bands = BANDS.map((b) => {
    const part = ages.reduce((n, q) => n * Math.max(0, Math.min(b.to, Number(q.values.to)) - Math.max(b.from, Number(q.values.from)) + 1) / (b.to - b.from + 1), 1);
    return { label: b.label, n: Math.round(base * f * b.share * part) };
  });
  const count = Math.round(bands.reduce((n, b) => n + b.n, 0));
  const only = qs.find((q) => q.key === 'reach')?.values.channel as RecallChannel | undefined;
  const reachable = Math.round(count * (only ? 1 : REACHED[purpose]));
  const s = splitByChannel(reachable, data.reach, only);
  return { count, reachable, email: s.email, whatsapp: s.whatsapp, sms: s.sms, none: count - reachable, ages: bands };
}

export const READY_MADE: { id: string; name: string; why: string; purpose: RecallPurpose; questions: ListQuestion[] }[] = [
  { id: 'no-shows', name: 'No-shows, last 30 days', why: 'Ask them to book again', purpose: 'care', questions: [{ key: 'missed', values: { days: 30 } }] },
  { id: 'year', name: 'Not seen for a year', why: 'Bring back patients who stopped coming', purpose: 'offer', questions: [{ key: 'last-visit', values: { dir: 'more', months: 12 } }] },
  { id: 'new', name: 'New patients, first 30 days', why: 'Show them what else you offer', purpose: 'offer', questions: [{ key: 'first-visit', values: { days: 30 } }] },
  { id: 'flu-pneumo', name: 'Had NHS flu, no pneumonia jab', why: 'Aged 65 or over', purpose: 'offer', questions: [{ key: 'age', values: { from: 65, to: 110 } }, { key: 'had', values: { service: 'flu-nhs', months: 6 } }, { key: 'never', values: { service: 'pneumonia-vaccination-private' } }] },
  { id: 'pill', name: 'Repeat for a contraceptive pill, review due', why: 'Uses medicines data, so health reminders only', purpose: 'care', questions: [{ key: 'repeat', values: { group: 'pill' } }, { key: 'last-visit', values: { dir: 'more', months: 6 } }] },
];
