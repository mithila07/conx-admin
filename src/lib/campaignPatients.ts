import type { PatientRow, RecallCampaign, RecallChannel, RecallData, RecallList, RecallPurpose, RecallSettings, ServiceSetting, Tone } from '../types/contract';
import { ASKS } from './asks';
import { capital } from './format';
import { countList, sentence, serviceOf } from './recallLists';
import { inOrder, splitByChannel, type OpportunityRow } from './recall';

/**
 * Who is in an audience, and what each campaign did for each of them (campaigns-rework-plan.md 3.3, 3.5).
 * The mocks hold counts, not every patient, so these are made-up people that add up to those counts
 * exactly and are the same each time. The real API returns the rows, a page at a time.
 */
export type SendStatus = 'queued' | 'sent' | 'delivered' | 'opened' | 'read' | 'clicked' | 'booked' | 'attended' | 'failed' | 'opted-out' | 'excluded';

export type PatientLine = {
  id: string;
  /** Their record in Patients, when this sample has one. */
  recordId: string | null;
  name: string;
  /** Null when the record has only contact details. */
  age: number | null;
  sex: 'Female' | 'Male' | 'Other' | null;
  nhs4: string | null;
  why: string;
  lastVisit: string | null;
  /** Every way they can be reached. */
  reach: RecallChannel[];
  /** Said yes to offers. */
  offers: boolean;
  branch: string;
  /** Why they're left out automatically, whatever the campaign. */
  out?: string;
  status?: SendStatus;
  /** What else they told us: "Said not for me". */
  detail?: string;
  channel?: RecallChannel;
  bookedFor?: string | null;
  matched?: RecallCampaign['patients'][number]['matched'];
};

export const SEND_STATUS: Record<SendStatus, { label: string; tone: Tone }> = {
  queued: { label: 'Queued', tone: 'neutral' },
  sent: { label: 'Sent', tone: 'neutral' },
  delivered: { label: 'Delivered', tone: 'neutral' },
  opened: { label: 'Opened', tone: 'info' },
  read: { label: 'Read', tone: 'info' },
  clicked: { label: 'Clicked', tone: 'info' },
  booked: { label: 'Booked', tone: 'success' },
  attended: { label: 'Attended', tone: 'success' },
  failed: { label: 'Failed', tone: 'critical' },
  'opted-out': { label: 'Opted out', tone: 'warning' },
  excluded: { label: 'Excluded', tone: 'neutral' },
};
/** Opened or read, or went further. */
export const isOpened = (s?: SendStatus) => !!s && ['opened', 'read', 'clicked', 'booked', 'attended'].includes(s);

/** What the audience pages need from useRecall. */
export type Source = { data: RecallData | null; rows: OpportunityRow[]; services?: ServiceSetting[]; settings: RecallSettings | null; now: Date; branch: string };

export type Audience = {
  id: string;
  name: string;
  kind: 'eligibility' | 'custom' | 'picked';
  /** The criteria, as the end of a sentence or a line. */
  criteria: string;
  purpose: RecallPurpose;
  serviceId: string | null;
  lines: PatientLine[];
  row?: OpportunityRow;
  list?: RecallList;
};

/* ---------------- Made-up people ---------------- */

const WOMEN = ['Margaret', 'Patricia', 'Susan', 'Linda', 'Carol', 'Christine', 'Janet', 'Amina', 'Priya', 'Helen', 'Fiona', 'Grace', 'Joan', 'Sheila', 'Yasmin', 'Claire', 'Ruth', 'Nadia', 'Angela', 'Maureen', 'Denise', 'Farah', 'Judith', 'Beverley', 'Olivia', 'Zofia', 'Heather', 'Lorraine', 'Sunita', 'Eileen'];
const MEN = ['David', 'John', 'Peter', 'Michael', 'Robert', 'Alan', 'Stephen', 'Imran', 'Rajesh', 'Graham', 'Keith', 'Brian', 'Colin', 'Omar', 'Trevor', 'Neil', 'Derek', 'Ian', 'Marcus', 'Kenneth', 'Andrew', 'Tomasz', 'Hassan', 'Philip', 'Roger', 'Samuel', 'Clive', 'Vikram', 'Gordon', 'Martin'];
const SURNAMES = ['Allen', 'Ahmed', 'Baker', 'Bennett', 'Brooks', 'Carter', 'Chapman', 'Choudhury', 'Clarke', 'Collins', 'Cooper', 'Davies', 'Dixon', 'Edwards', 'Evans', 'Fletcher', 'Foster', 'Gibson', 'Graham', 'Green', 'Griffiths', 'Hall', 'Harris', 'Hughes', 'Hussain', 'Jackson', 'Johnson', 'Kaur', 'Kelly', 'Khan', 'King', 'Kowalski', 'Lewis', 'Marshall', 'Mason', 'Miller', 'Mitchell', 'Morgan', 'Murphy', 'Murray', 'Nowak', 'Okafor', 'Owen', 'Palmer', 'Parker', 'Patel', 'Pearson', 'Phillips', 'Powell', 'Price', 'Rahman', 'Reid', 'Reynolds', 'Roberts', 'Robinson', 'Rogers', 'Russell', 'Shah', 'Sharma', 'Simpson', 'Singh', 'Stevens', 'Stewart', 'Taylor', 'Thomas', 'Turner', 'Walker', 'Ward', 'Watson', 'White', 'Williams', 'Wilson', 'Wood', 'Wright', 'Young'];

function random(seed: string) {
  let a = 2166136261;
  for (const ch of seed) a = Math.imul(a ^ ch.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(xs: T[], rnd: () => number) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}
/** n true values among `of`, spread out. */
const flags = (n: number, of: number, rnd: () => number) => shuffle(Array.from({ length: of }, (_, i) => i < n), rnd);
const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * 864e5).toISOString().slice(0, 10);

type Make = { seed: string; n: number; now: Date; branch: string; why: string; ages: number[]; lastDays: [number, number]; sex?: 'Female' | 'Male' };
function people({ seed, n, now, branch, why, ages, lastDays, sex }: Make): PatientLine[] {
  const rnd = random(seed);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  return Array.from({ length: n }, (_, i) => {
    const s = sex ?? (rnd() < 0.54 ? 'Female' : rnd() < 0.006 ? 'Other' : 'Male');
    return {
      id: `${seed}-${i}`,
      recordId: null,
      name: `${pick(s === 'Female' ? WOMEN : s === 'Male' ? MEN : [...WOMEN, ...MEN])} ${pick(SURNAMES)}`,
      age: ages[i % ages.length],
      sex: s,
      nhs4: String(Math.floor(rnd() * 10000)).padStart(4, '0'),
      why,
      lastVisit: daysBefore(now, Math.round(lastDays[0] + rnd() * (lastDays[1] - lastDays[0]))),
      reach: [],
      offers: false,
      branch,
    };
  });
}

/** How each reachable patient can be reached, adding up to the branch's own email, WhatsApp and text split. */
function giveReach(lines: PatientLine[], reach: RecallData['reach'], rnd: () => number, only?: RecallChannel) {
  const split = splitByChannel(lines.length, reach, only);
  const ways = shuffle([...Array(split.email).fill('email'), ...Array(split.whatsapp).fill('whatsapp'), ...Array(split.sms).fill('sms')] as RecallChannel[], rnd);
  const wa = reach.some((r) => r.channel === 'whatsapp');
  lines.forEach((l, i) => {
    const w = ways[i];
    l.reach = w === 'email' ? ['email', ...(rnd() < 0.3 && wa ? (['whatsapp', 'sms'] as const) : rnd() < 0.8 ? (['sms'] as const) : [])] : w === 'whatsapp' ? ['whatsapp', 'sms'] : ['sms'];
  });
}

/** Ages between two numbers, older patients first in the draw when the range is wide. */
const agesBetween = (from: number, to: number, n: number, rnd: () => number) => Array.from({ length: Math.max(1, n) }, () => Math.round(from + rnd() * (Math.min(to, 94) - from)));

/* ---------------- Audiences ---------------- */

const cache = new Map<string, PatientLine[]>();
/** The same people for the same question, without working them out again on every render. */
function once(key: string, make: () => PatientLine[]) {
  const was = cache.get(key);
  if (was) return was;
  if (cache.size > 40) cache.clear();
  const lines = make();
  cache.set(key, lines);
  return lines;
}
const reachKey = (r: Source) => r.data!.reach.map((x) => x.channel + x.reachable).join();

export const recentlyContacted = 'Contacted recently';

function eligibilityLines(r: Source, o: OpportunityRow): PatientLine[] {
  const label = recentlyContacted;
  return once(`e|${o.serviceId}|${r.branch}|${reachKey(r)}|${label}`, () => {
    const seed = `svc-${o.serviceId}`;
    const rnd = random(`${seed}+`);
    const over = /aged (\d+) or over/i.exec(o.rule);
    const under = /under (\d+)/i.exec(o.rule);
    const ages = agesBetween(over ? Number(over[1]) : 18, under ? Number(under[1]) - 1 : 92, o.dueNow, rnd);
    const lines = people({ seed, n: o.dueNow, now: r.now, branch: r.branch, why: o.rule, ages, lastDays: [6, 380] });
    const ok = lines.slice(0, o.contactable);
    giveReach(ok, r.data!.reach, rnd);
    const agreed = flags(Math.min(o.agreedToOffers, o.contactable), o.contactable, rnd);
    ok.forEach((l, i) => {
      l.offers = agreed[i];
    });
    const ex = o.excluded;
    const why: [string, number][] = [['Opted out', ex.optedOut], ['Died (NHS records)', ex.deceased], ['Already booked', ex.alreadyBooked], [label, ex.contactedRecently], ['Said not for me', ex.notForMe], ['No mobile or email', ex.noContact]];
    const rest = why.flatMap(([t, n]) => Array<string>(n).fill(t));
    lines.slice(o.contactable).forEach((l, i) => {
      l.out = rest[i] ?? 'No mobile or email';
      if (l.out !== 'No mobile or email') l.reach = ['sms'];
    });
    return lines;
  });
}

/** Everyone who matches a custom audience's questions. Also shown while the audience is being built. */
export function listLines(r: Source, l: Pick<RecallList, 'id' | 'questions'>): PatientLine[] {
  const label = recentlyContacted;
  return once(`c|${l.id}|${JSON.stringify(l.questions)}|${r.branch}|${reachKey(r)}|${label}|${r.services?.length}`, () => {
    const data = r.data!;
    const care = countList(l.questions, 'care', data);
    const offer = countList(l.questions, 'offer', data);
    const rnd = random(`${l.id}+`);
    const from = Math.max(0, ...l.questions.filter((q) => q.key === 'age').map((q) => Number(q.values.from)));
    const ages = shuffle(care.ages.flatMap((b) => { const [lo, hi] = b.label === 'Under 18' ? [1, 17] : b.label === '65+' ? [65, 92] : b.label.split('–').map(Number); return agesBetween(Math.max(lo, from), Math.max(hi, from), b.n, rnd).slice(0, b.n); }), rnd);
    const last = l.questions.find((q) => q.key === 'last-visit');
    const months = Number(last?.values.months ?? 12);
    const sex = l.questions.find((q) => q.key === 'sex')?.values.sex;
    const only = l.questions.find((q) => q.key === 'reach')?.values.channel as RecallChannel | undefined;
    const lines = people({
      seed: `list-${l.id}`, n: care.count, now: r.now, branch: r.branch,
      why: l.questions.length ? capital(l.questions.map((q) => sentence(q, r.services)).join(', ')) : 'Registered here',
      ages: ages.length ? ages : [40],
      lastDays: !last ? [4, 360] : last.values.dir === 'more' ? [months * 30 + 5, months * 30 + 600] : [2, Math.max(4, months * 30 - 2)],
      sex: sex === 'female' ? 'Female' : sex === 'male' ? 'Male' : undefined,
    });
    const ok = lines.slice(0, care.reachable);
    giveReach(ok, data.reach, rnd, only);
    const agreed = flags(Math.min(offer.reachable, ok.length), ok.length, rnd);
    ok.forEach((p, i) => {
      p.offers = agreed[i];
    });
    lines.slice(care.reachable).forEach((p, i) => {
      const k = i % 20;
      p.out = k < 11 ? 'No mobile or email' : k < 17 ? 'Opted out' : k < 19 ? label : 'Died (NHS records)';
      if (p.out !== 'No mobile or email') p.reach = ['sms'];
    });
    return lines;
  });
}

/** Registered patients who haven't chosen a pharmacy for NHS prescriptions. Those who chose another one are never in it. */
const noNomination = (r: Source) =>
  once(`n|${r.branch}|${reachKey(r)}|${r.data!.nomination.none}`, () => {
    const n = r.data!.nomination.none;
    const c = r.data!.contacts;
    const rnd = random('nominate+');
    const lines = people({ seed: 'nominate', n, now: r.now, branch: r.branch, why: 'No pharmacy chosen for NHS prescriptions', ages: agesBetween(18, 88, n, rnd), lastDays: [3, 400] });
    const ok = lines.slice(0, Math.round((n * c.ready) / Math.max(1, c.ready + c.missing + c.checking)));
    giveReach(ok, r.data!.reach, rnd);
    const agreed = flags(Math.round(ok.length * 0.65), ok.length, rnd);
    ok.forEach((l, i) => {
      l.offers = agreed[i];
    });
    lines.slice(ok.length).forEach((l, i) => {
      l.out = i % 20 < 14 ? 'No mobile or email' : i % 20 < 19 ? 'Opted out' : 'Died (NHS records)';
      if (l.out !== 'No mobile or email') l.reach = ['sms'];
    });
    return lines;
  });

/** Records with only a mobile or an email: no age, sex or NHS number to show. */
const contactOnly = (r: Source) =>
  once(`k|${r.branch}|${JSON.stringify(r.data!.contactOnly)}`, () => {
    const { mobile, email, both } = r.data!.contactOnly;
    const lines = people({ seed: 'details', n: mobile + email + both, now: r.now, branch: r.branch, why: '', ages: [0], lastDays: [0, 1] });
    return lines.map((l, i) => ({
      ...l, age: null, sex: null, nhs4: null, lastVisit: null,
      why: i < mobile ? 'Only a mobile on record' : i < mobile + email ? 'Only an email on record' : 'Only a mobile and email on record',
      reach: i < mobile ? (['sms'] as RecallChannel[]) : i < mobile + email ? (['email'] as RecallChannel[]) : (['email', 'sms'] as RecallChannel[]),
      ...(i % 46 === 7 ? { out: 'Opted out' } : {}),
    }));
  });

/** Rows from Patients or Appointments, picked there. Consent for offers isn't in those rows, so it is a sample. */
const fromRecord = (r: Source, p: PatientRow, why: string): PatientLine => ({
  id: p.id, recordId: p.id, name: p.name, age: p.age, sex: p.sex === 'Female' || p.sex === 'Male' ? p.sex : 'Other', nhs4: p.nhsNumber?.slice(-4) ?? null, why,
  lastVisit: p.lastVisit?.date ?? null, reach: [...(p.email ? (['email'] as const) : []), ...(p.mobile ? (['sms'] as const) : [])], offers: Number(p.id) % 5 !== 0, branch: r.branch,
  ...(p.account === 'deactivated' ? { out: 'Account deactivated' } : !p.email && !p.mobile ? { out: 'No mobile or email' } : {}),
});

const PICKED: Record<string, { name: string; why: string; purpose: RecallPurpose }> = {
  'due-back': { name: 'Patients due back', why: 'Repeat service is due', purpose: 'care' },
  lapsed: { name: 'Patients not seen for a while', why: 'Not seen in the last 12 months', purpose: 'offer' },
  rebook: { name: 'Patients who missed an appointment', why: 'Missed an appointment', purpose: 'care' },
};

export const eligibilityAudience = (r: Source, o: OpportunityRow): Audience => ({ id: o.serviceId, name: o.name, kind: 'eligibility', criteria: o.rule, purpose: o.purpose, serviceId: o.serviceId, lines: eligibilityLines(r, o), row: o });

export function customAudience(r: Source, l: RecallList, edits?: { added: PatientLine[]; removed: string[] }): Audience {
  const lines = listLines(r, l);
  return {
    id: l.id, name: l.name, kind: 'custom', purpose: l.purpose, serviceId: serviceOf(l.questions), list: l,
    criteria: l.questions.length ? `Patients who ${l.questions.map((q) => sentence(q, r.services)).join(', ')}` : 'No criteria yet',
    lines: edits ? [...edits.added, ...lines.filter((p) => !edits.removed.includes(p.id))] : lines,
  };
}

export type Edits = Record<string, { added: PatientLine[]; removed: string[] }>;

/** One audience by its address: a service, or a saved custom audience. */
export function audienceById(r: Source, id: string | undefined, edits: Edits): Audience | null {
  const o = r.rows.find((x) => x.serviceId === id);
  if (o) return eligibilityAudience(r, o);
  const l = r.data?.lists.find((x) => x.id === id && !x.archived);
  return l ? customAudience(r, l, edits[l.id]) : null;
}

/** Who a campaign is for, from its address: service, list, from (a follow-up), or people picked on another page. */
export function audienceFrom(r: Source, params: URLSearchParams, edits: Edits, records: PatientRow[] = []): Audience | null {
  const from = r.data?.campaigns.find((c) => c.id === params.get('from'));
  if (from) {
    const lines = sentLines(r, from).filter((l) => l.status !== 'booked' && l.status !== 'attended' && l.status !== 'failed');
    const other: RecallChannel = from.channels.includes('email') ? 'sms' : 'email';
    return {
      id: `follow-${from.id}`, name: `${from.name}: didn’t book`, kind: 'picked', criteria: `Had ${from.name} and didn’t book`, purpose: from.purpose, serviceId: from.serviceId,
      lines: lines.map((l) => ({ ...l, status: undefined, why: 'Didn’t book from the first message', reach: [other, ...l.reach.filter((c) => c !== other)], offers: true, out: l.status === 'opted-out' ? 'Opted out' : l.detail === 'Said not for me' || l.detail === 'Will walk in' ? l.detail : undefined, detail: undefined })),
    };
  }
  const source = params.get('source');
  if (source === 'sick-notes') return { id: 'sick-notes', name: 'Everyone who said yes to offers', kind: 'picked', criteria: 'Said yes to offers', purpose: 'offer', serviceId: null, lines: listLines(r, { id: 'everyone', questions: [] }).filter((l) => l.offers || l.out).map((l) => ({ ...l, why: 'Said yes to offers' })) };
  if (source === 'nominate') return { id: source, name: 'Patients with no nomination', kind: 'picked', criteria: 'Registered here, with no pharmacy chosen for NHS prescriptions', purpose: ASKS.nominate.purpose, serviceId: null, lines: noNomination(r) };
  if (source === 'details') return { id: source, name: 'Records with only a phone number or email', kind: 'picked', criteria: 'Can’t be checked with NHS records until the patient adds their details', purpose: ASKS.details.purpose, serviceId: null, lines: contactOnly(r) };
  if (source && PICKED[source]) {
    const ids = (params.get('ids') ?? '').split(',').filter(Boolean);
    const s = PICKED[source];
    return { id: source, name: s.name, kind: 'picked', criteria: s.why, purpose: s.purpose, serviceId: null, lines: records.filter((p) => ids.includes(p.id)).map((p) => fromRecord(r, p, source === 'due-back' && p.nextDue ? `${p.nextDue.service} is due` : s.why)) };
  }
  return audienceById(r, params.get('service') ?? params.get('list') ?? undefined, edits);
}

/** Why a patient can't get this campaign, or null. Depends on its purpose and the channels chosen. */
export function outReason(l: PatientLine, purpose: RecallPurpose, channels?: RecallChannel[]): string | null {
  if (l.out) return l.out;
  if (purpose === 'offer' && !l.offers) return 'Hasn’t said yes to offers';
  if (channels && !channels.some((c) => l.reach.includes(c))) return 'No contact for the chosen channels';
  return null;
}
export const canReach = (a: Pick<Audience, 'lines' | 'purpose'>) => a.lines.filter((l) => !outReason(l, a.purpose));

/** How many go each way: each patient once, by the first channel in order that reaches them. */
export function countByChannel(lines: PatientLine[], order: RecallChannel[]): Record<RecallChannel, number> {
  const n = { email: 0, whatsapp: 0, sms: 0 };
  for (const l of lines) {
    const c = order.find((x) => l.reach.includes(x));
    if (c) n[c]++;
  }
  return n;
}

/* ---------------- What a campaign did for each patient ---------------- */

/** Read receipts from WhatsApp. A sample share until our provider confirms we get one per patient. */
export const readOf = (b: RecallCampaign['byChannel'][number]) => b.opened ?? (b.channel === 'whatsapp' ? Math.max(b.tapped, Math.round(b.delivered * 0.85)) : undefined);

const SEEN: Record<RecallCampaign['patients'][number]['status'], { status: SendStatus; detail?: string }> = {
  sent: { status: 'delivered' },
  opened: { status: 'opened' },
  tapped: { status: 'clicked' },
  booked: { status: 'booked' },
  attended: { status: 'attended' },
  'did-not-attend': { status: 'booked', detail: 'Missed the appointment' },
  'walk-in': { status: 'clicked', detail: 'Will walk in' },
  'not-for-me': { status: 'clicked', detail: 'Said not for me' },
};

/** Everyone a campaign has been sent to, with how far each of them got. Adds up to the campaign's own totals. */
export function sentLines(r: Source, c: RecallCampaign): PatientLine[] {
  const o = r.rows.find((x) => x.serviceId === c.serviceId);
  const l = r.data?.lists.find((x) => x.id === c.listId);
  const why = o?.rule ?? (l ? capital(l.questions.map((q) => sentence(q, r.services)).join(', ')) : 'Chosen for this campaign');
  return once(`s|${c.id}|${c.sent}|${r.branch}|${why}`, () => {
    const rnd = random(`sent-${c.id}+`);
    const over = /aged (\d+) or over/i.exec(why);
    const lines = people({ seed: `sent-${c.id}`, n: c.sent, now: r.now, branch: r.branch, why, ages: agesBetween(over ? Number(over[1]) : 18, 92, c.sent, rnd), lastDays: [3, 360] });
    const last = Math.max(...c.byChannel.map((b, i) => (b.booked ? i : 0)));
    let at = 0;
    let came = 0;
    let stop = Math.round(c.sent * 0.008);
    c.byChannel.forEach((b, i) => {
      const attended = i === last ? c.attended - came : Math.round((c.attended * b.booked) / Math.max(1, c.booked));
      came += attended;
      const read = readOf(b) ?? b.tapped;
      for (let k = 0; k < b.sent && at < lines.length; k++, at++) {
        const p = lines[at];
        p.channel = b.channel;
        p.reach = b.channel === 'sms' ? ['sms'] : [b.channel, 'sms'];
        p.status = k < attended ? 'attended' : k < b.booked ? 'booked' : k < b.tapped ? 'clicked' : k < read ? (b.channel === 'email' ? 'opened' : 'read') : k < b.delivered ? 'delivered' : 'failed';
        if (p.status === 'delivered' && stop > 0 && k > b.delivered - 8) {
          p.status = 'opted-out';
          stop--;
        }
        if (p.status === 'attended') p.bookedFor = `${daysBefore(r.now, 1 + Math.floor(rnd() * 40))}T${String(9 + Math.floor(rnd() * 8)).padStart(2, '0')}:${rnd() < 0.5 ? '00' : '20'}:00`;
        if (p.status === 'booked') p.bookedFor = `${daysBefore(r.now, -1 - Math.floor(rnd() * 13))}T${String(9 + Math.floor(rnd() * 8)).padStart(2, '0')}:${rnd() < 0.5 ? '00' : '40'}:00`;
        if (p.bookedFor) p.matched = rnd() < 0.7 ? 'link' : rnd() < 0.6 ? 'phone' : 'in-pharmacy';
        if (p.status === 'booked' || p.status === 'attended') p.lastVisit = p.status === 'attended' ? p.bookedFor!.slice(0, 10) : p.lastVisit;
      }
    });
    // Patients this sample knows by name take the place of a made-up one who got as far
    const used = new Set<number>();
    for (const k of c.patients) {
      const s = SEEN[k.status];
      let i = lines.findIndex((p, n) => !used.has(n) && p.channel === k.channel && p.status === s.status);
      if (i < 0) i = lines.findIndex((p, n) => !used.has(n) && p.channel === k.channel && p.status === 'delivered');
      if (i < 0) continue;
      used.add(i);
      lines[i] = { ...lines[i], recordId: k.patientId, name: k.name, detail: s.detail, bookedFor: k.bookedFor, matched: k.matched, sex: MEN.includes(k.name.split(' ')[0]) ? 'Male' : WOMEN.includes(k.name.split(' ')[0]) ? 'Female' : lines[i].sex };
    }
    return lines;
  });
}

/** The address a campaign's audience comes from: its own, or the service or list it was made for. */
export const audienceQuery = (c: RecallCampaign) => c.audienceQuery ?? (c.listId ? `list=${c.listId}` : c.serviceId ? `service=${c.serviceId}` : '');

/** Everyone in a campaign: who it went to (with a status each), or who it will go to, and who is left out. */
export function campaignLines(r: Source, c: RecallCampaign, edits: Edits, records: PatientRow[]): { audience: Audience | null; included: PatientLine[]; auto: { line: PatientLine; reason: string }[]; manual: PatientLine[] } {
  const audience = audienceFrom(r, new URLSearchParams(audienceQuery(c)), edits, records);
  const all = audience?.lines ?? [];
  const order = c.order ?? inOrder(c.channels);
  const auto = all.flatMap((line) => {
    const reason = outReason(line, c.purpose, order);
    return reason ? [{ line, reason }] : [];
  });
  const gone = new Set(c.excludedIds ?? []);
  const manual = all.filter((l) => gone.has(l.id));
  if (c.sent > 0 && !c.audienceQuery) return { audience, included: sentLines(r, c), auto, manual };
  const out = new Set(auto.map((a) => a.line.id));
  const open = all.filter((l) => !out.has(l.id) && !gone.has(l.id));
  if (c.status === 'draft' || c.status === 'needs-approval' || (!c.sent && c.status === 'scheduled')) return { audience, included: open, auto, manual };
  return { audience, included: open.map((l, i) => ({ ...l, status: i < c.sent ? ('sent' as const) : ('queued' as const), channel: order.find((x) => l.reach.includes(x)) })), auto, manual };
}
