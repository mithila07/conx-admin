import { useSyncExternalStore } from 'react';
import type { Appointment, AppointmentKind, AppointmentStatus, BookedThrough, OpeningHours, Period, RefundRules, Tone, UnavailabilityReason, RotaSetup } from '../types/contract';
import { formatMoney } from './format';

/*
 * The rules for the Appointments page (appointments-design.md). Every count on the page, the
 * tiles, the saved views and By service, is worked out here from the same rows, so they agree.
 */

export const CONX_URL = 'https://conx.example.com';

/* ---------------- Words ---------------- */

export const STATUS: Record<AppointmentStatus, { label: string; tone: Tone }> = {
  'awaiting-payment': { label: 'Not paid yet', tone: 'warning' },
  booked: { label: 'Booked', tone: 'info' },
  waiting: { label: 'Waiting', tone: 'warning' },
  'in-consultation': { label: 'In consultation', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  'did-not-attend': { label: 'No-show', tone: 'critical' },
};

export const KIND: Record<AppointmentKind, { label: string; icon: string }> = {
  'face-to-face': { label: 'Face to face', icon: 'user' },
  video: { label: 'Video', icon: 'video-camera-alt' },
  phone: { label: 'Phone', icon: 'phone-call' },
};

export const THROUGH: Record<BookedThrough, string> = {
  website: 'Website',
  'in-pharmacy': 'In pharmacy',
  phone: 'Phone',
  'ad-hoc': 'The pharmacist',
  recall: 'Recall campaign',
};

export const REASON: Record<UnavailabilityReason, string> = {
  break: 'Break',
  lunch: 'Lunch',
  training: 'Training',
  meeting: 'Meeting or one-to-one',
  idle: 'Not taking bookings',
  dms: 'Discharge medicines (DMS stage 1)',
  other: 'Other',
};

/* ---------------- Time ---------------- */

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Mock times carry no zone and are read as local, so new ones are written the same way. */
export const isoLocal = (d: Date) => `${isoDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
export const addDays = (d: Date, n: number) => {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
};
export const minutesOf = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
};
export const hm = (mins: number) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
export const endOf = (a: Appointment) => new Date(new Date(a.start).getTime() + a.lengthMins * 60000);
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

const whenFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** "Tue 16 Dec, 10:30" */
export const fmtWhen = (iso: string) => `${whenFmt.format(new Date(iso)).replace(',', '')}, ${timeFmt.format(new Date(iso))}`;
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso));
export const fmtDay = (iso: string) => dayFmt.format(new Date(iso)).replace('Sept', 'Sep');
export const fmtWeekday = (d: Date) => whenFmt.format(d).replace(',', '');

export const inRange = (iso: string, p: Pick<Period, 'from' | 'to'>) => {
  const d = iso.slice(0, 10);
  return d >= p.from && d <= p.to;
};

/** The same length of time just before, for "compared with". */
export function previousRange(p: Pick<Period, 'from' | 'to'>) {
  const from = new Date(`${p.from}T00:00:00`);
  const to = new Date(`${p.to}T00:00:00`);
  const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  return { from: isoDay(addDays(from, -days)), to: isoDay(addDays(from, -1)) };
}

type DayHours = { open: boolean; start: string; end: string; times: { start: string; end: string }[]; why: string | null };

/** Opening hours for a date, with bank holidays and closures applied. start and end are the first opening and last closing. */
export function hoursOn(day: string, oh: OpeningHours | null): DayHours {
  const closed = (why: string): DayHours => ({ open: false, start: '09:00', end: '18:00', times: [], why });
  const open = (times: DayHours['times'], why: string | null = null): DayHours => ({ open: true, start: times[0].start, end: times[times.length - 1].end, times, why });
  if (!oh) return open([{ start: '09:00', end: '18:00' }]);
  const closure = oh.closures.find((c) => c.date === day);
  if (closure) return closure.open && closure.times?.length ? open(closure.times, closure.reason) : closed(`Closed: ${closure.reason}`);
  const bh = oh.bankHolidays.find((b) => b.date === day);
  if (bh) return bh.open ? open([{ start: bh.start ?? '10:00', end: bh.end ?? '16:00' }], bh.name) : closed(`Closed: ${bh.name}`);
  const w = oh.week.find((d) => d.day === DAY_KEYS[new Date(`${day}T00:00:00`).getDay()]);
  return w && w.open ? open(w.times) : closed('Closed');
}

/** The Monday of a date's week. */
export const mondayOf = (day: string) => {
  const d = new Date(`${day}T00:00:00`);
  return isoDay(addDays(d, -((d.getDay() + 6) % 7)));
};

/**
 * Working hours and clinician count for a date. A change for some dates wins, then a changed week,
 * then the usual week. With none set, the working hours are the opening hours.
 */
export function rotaOn(day: string, rota: RotaSetup | null, oh: OpeningHours | null = null) {
  const weekday = DAY_KEYS[new Date(`${day}T00:00:00`).getDay()];
  const hits = (rota?.mode === 'pharmacy' ? (rota.changes ?? []) : []).filter((c) => day >= c.from && day <= c.to && c.days.includes(weekday));
  const timesChange = [...hits].reverse().find((c) => c.times?.length);
  const countChange = [...hits].reverse().find((c) => c.perDay != null);
  // Clinician led has no working hours to set: shifts fill in from the opening hours
  const pharmacy = rota?.mode === 'pharmacy';
  const week = pharmacy ? rota?.weeks?.[mondayOf(day)] : undefined;
  const opening = hoursOn(day, oh);
  const usual = week?.hours[weekday] ?? (pharmacy ? rota?.hoursByDay?.[weekday] : undefined) ?? { open: opening.open, times: opening.times.length ? opening.times : [{ start: opening.start, end: opening.end }] };
  const count = countChange ? countChange.perDay! : week && weekday in week.perDay ? (week.perDay[weekday] ?? null) : (rota?.perDay?.[weekday] ?? null);
  return {
    times: timesChange?.times ?? (usual.open ? usual.times : []),
    perDay: count,
    timesChanged: timesChange ?? null,
    countChanged: countChange ?? null,
    weekChanged: !!week && (weekday in week.hours || weekday in week.perDay),
  };
}

/** "09:00 to 13:00 and 14:00 to 18:00" */
export const hoursText = (h: Pick<DayHours, 'times'>) => h.times.map((t) => `${t.start} to ${t.end}`).join(' and ');

/* ---------------- Payment ---------------- */

/** The Payment column, in words: "Paid online £30.00", "Deposit £10.00 · £20.00 due". */
export function paymentText(a: Appointment): { text: string; tone: 'due' | 'refund' | 'plain' } {
  const p = a.payment;
  if (p.refundDueGbp > 0) return { text: `Refund due ${formatMoney(p.refundDueGbp)}`, tone: 'refund' };
  if (p.refundedGbp > 0) return { text: `Refunded ${formatMoney(p.refundedGbp)}`, tone: 'plain' };
  if (p.method === 'nhs') return { text: `NHS fee ${formatMoney(p.priceGbp)}`, tone: 'plain' };
  if (a.status === 'did-not-attend') return { text: p.paidGbp > 0 ? `${p.method === 'online' ? 'Paid online' : 'Paid'} ${formatMoney(p.paidGbp)}, kept` : 'Nothing paid', tone: 'plain' };
  if (a.status === 'cancelled') return { text: p.paidGbp > 0 ? `Paid ${formatMoney(p.paidGbp)}, kept` : 'Nothing paid', tone: 'plain' };
  if (a.status === 'awaiting-payment') return { text: `Not paid yet ${formatMoney(p.priceGbp)}`, tone: 'due' };
  if (p.depositPaidGbp > 0 && p.balanceGbp > 0) return { text: `Deposit ${formatMoney(p.depositPaidGbp)} · ${formatMoney(p.balanceGbp)} due`, tone: 'due' };
  if (p.balanceGbp > 0) return { text: `Pay in pharmacy ${formatMoney(p.balanceGbp)}`, tone: 'due' };
  return { text: `Paid ${p.method === 'in-pharmacy' ? 'in pharmacy' : 'online'} ${formatMoney(p.paidGbp)}`, tone: 'plain' };
}

/** What cancelling now gives back, from the refund rules. Online payments only. */
export function refundIfCancelled(a: Appointment, rules: RefundRules | null, now: Date) {
  const paidOnline = a.payment.method === 'online' ? a.payment.paidGbp - a.payment.refundedGbp : 0;
  if (!rules || rules.bands.length === 0) return { amount: 0, text: 'No refund rules set. Patients get nothing back.', noRules: true };
  if (paidOnline <= 0) return { amount: 0, text: a.payment.method === 'nhs' ? 'An NHS service: the patient paid nothing, so there is nothing to refund.' : 'Nothing was paid online, so there is nothing to refund.', noRules: false };
  const hours = (new Date(a.start).getTime() - now.getTime()) / 3600000;
  const bands = [...rules.bands].sort((x, y) => y.moreThanHours - x.moreThanHours);
  const i = bands.findIndex((b) => hours > b.moreThanHours);
  const pct = i === -1 ? rules.otherwisePct : bands[i].refundPct;
  const when =
    i === -1
      ? `less than ${bands[bands.length - 1].moreThanHours} hours before`
      : i === 0
        ? `more than ${bands[0].moreThanHours} hours before`
        : `between ${bands[i - 1].moreThanHours} and ${bands[i].moreThanHours} hours before`;
  const amount = Math.round(paidOnline * pct) / 100;
  return { amount, text: `Cancelling now refunds ${formatMoney(amount)} (${pct}%, ${when}).`, noRules: false };
}

/** What marking did not attend keeps. */
export function keptIfDna(a: Appointment, rules: RefundRules | null) {
  const deposit = a.payment.depositPaidGbp;
  const back = rules ? (deposit * rules.dna.depositPct) / 100 : 0;
  if (a.payment.method === 'nhs') return 'An NHS service: nothing is charged to the patient.';
  if (a.payment.paidGbp <= 0) return 'Nothing was paid, so nothing is kept.';
  if (deposit > 0) return back > 0 ? `${formatMoney(back)} of the ${formatMoney(deposit)} deposit is refunded; the rest is kept.` : `The ${formatMoney(deposit)} deposit is kept.`;
  const fullBack = rules ? (a.payment.paidGbp * rules.dna.fullPct) / 100 : 0;
  return fullBack > 0 ? `${formatMoney(fullBack)} is refunded; the rest is kept.` : `The ${formatMoney(a.payment.paidGbp)} paid is kept.`;
}

/* ---------------- Saved views (List) ---------------- */

export type ViewId = 'upcoming' | 'today' | 'unassigned' | 'rebook' | 'refund-due' | 'unpaid' | 'past' | 'all';

const open = (a: Appointment) => a.status === 'booked' || a.status === 'awaiting-payment' || a.status === 'waiting' || a.status === 'in-consultation';

export const VIEWS: { id: ViewId; label: string; note: string; /** Work queues show everything outstanding, whatever the period. */ allTime?: boolean; warn?: boolean }[] = [
  { id: 'upcoming', label: 'Upcoming', note: 'Booked from now to the end of the period, soonest first.' },
  { id: 'today', label: 'Today', note: "Today's appointments, in time order." },
  { id: 'unassigned', label: 'Unassigned', note: 'Booked with no clinician yet, soonest first. Assign gives them to clinicians who are free and trained.', allTime: true, warn: true },
  { id: 'rebook', label: 'Rebook', note: "Patients who didn't attend and haven't been booked again, most recent first.", allTime: true },
  { id: 'refund-due', label: 'Refund due', note: 'Cancelled where the refund rules owe the patient money that hasn’t been paid, oldest first.', allTime: true, warn: true },
  { id: 'unpaid', label: 'Owes us', note: 'A balance to pay in the pharmacy, by appointment date.', allTime: true },
  { id: 'past', label: 'Past', note: 'Before now, most recent first.' },
  { id: 'all', label: 'All', note: 'Every appointment in the period, by date.' },
];

export function inView(a: Appointment, v: ViewId, now: Date, today: string): boolean {
  const start = new Date(a.start);
  switch (v) {
    case 'upcoming':
      return start >= now && open(a);
    case 'today':
      return a.start.startsWith(today);
    case 'unassigned':
      return !a.clinician && open(a) && endOf(a) >= now;
    case 'rebook':
      return a.status === 'did-not-attend' && !a.rebooked;
    case 'refund-due':
      return a.payment.refundDueGbp > 0;
    case 'unpaid':
      return a.payment.balanceGbp > 0 && a.status !== 'cancelled' && a.status !== 'did-not-attend' && a.payment.method !== 'nhs';
    case 'past':
      return start < now;
    case 'all':
      return true;
  }
}

export function sortForView(rows: Appointment[], v: ViewId): Appointment[] {
  const by = (dir: 1 | -1) => (x: Appointment, y: Appointment) => (x.start < y.start ? -dir : x.start > y.start ? dir : 0);
  return [...rows].sort(v === 'rebook' || v === 'past' ? by(-1) : by(1));
}

/* ---------------- Free slots ---------------- */

export type Shift = { personId: string; date: string; start: string; end: string };
export type Block = { personId: string; start: string; end: string };

/**
 * Unbooked slots from now, inside opening hours and someone's shift, less bookings and time off.
 * One slot is the usual consultation length.
 */
export function freeSlots(shifts: Shift[], blocks: Block[], rows: Appointment[], oh: OpeningHours | null, p: Pick<Period, 'from' | 'to'>, now: Date, slot: number) {
  const out: { personId: string; start: Date }[] = [];
  for (const s of shifts) {
    if (s.date < p.from || s.date > p.to) continue;
    const h = hoursOn(s.date, oh);
    if (!h.open) continue;
    const busy = [
      ...rows.filter((a) => a.clinician?.id === s.personId && a.start.startsWith(s.date) && a.status !== 'cancelled').map((a) => [new Date(a.start).getTime(), endOf(a).getTime()]),
      ...blocks.filter((b) => b.personId === s.personId && b.start.startsWith(s.date)).map((b) => [new Date(b.start).getTime(), new Date(b.end).getTime()]),
    ];
    for (const open of h.times) {
      const from = Math.max(minutesOf(s.start), minutesOf(open.start));
      const to = Math.min(minutesOf(s.end), minutesOf(open.end));
      for (let m = from; m + slot <= to; m += slot) {
        const t = new Date(`${s.date}T${hm(m)}:00`);
        const e = t.getTime() + slot * 60000;
        if (t < now) continue;
        if (busy.some(([b0, b1]) => b0 < e && b1 > t.getTime())) continue;
        out.push({ personId: s.personId, start: t });
      }
    }
  }
  return out;
}

/* ---------------- Messages and activity, from the fields ---------------- */

const shift = (iso: string, mins: number) => isoLocal(new Date(new Date(iso).getTime() + mins * 60000));
const seed = (id: string) => [...id].reduce((n, c) => n + c.charCodeAt(0), 0);

export function messagesOf(a: Appointment, now: Date) {
  const out: { kind: string; channel: 'email' | 'sms'; at: string; delivered: boolean }[] = [];
  const add = (kind: string, at: string) => {
    if (new Date(at) > now) return;
    out.push({ kind, channel: 'email', at, delivered: true });
    out.push({ kind, channel: 'sms', at, delivered: !(kind === 'Reminder' && seed(a.id) % 9 === 0) });
  };
  add('Booking confirmed', a.bookedAt);
  if (a.status !== 'cancelled' || (a.cancelledAt && new Date(a.cancelledAt) > new Date(shift(a.start, -1440)))) add('Reminder, 1 day before', shift(a.start, -1440));
  if (a.cancelledAt) add('Booking cancelled', a.cancelledAt);
  if (a.status === 'completed') out.push({ kind: 'Aftercare', channel: 'email', at: shift(a.start, a.lengthMins + 120), delivered: true });
  return out.filter((m) => new Date(m.at) <= now).sort((x, y) => (x.at < y.at ? -1 : 1));
}

export function activityOf(a: Appointment, now: Date) {
  const out: { at: string; who: string; change: string }[] = [{ at: a.bookedAt, who: a.bookedBy, change: `Booked by ${THROUGH[a.bookedThrough].toLowerCase()}` }];
  if (a.clinician) out.push({ at: shift(a.bookedAt, 2), who: 'ConX', change: `Assigned to ${a.clinician.name}` });
  if (a.status === 'cancelled' && a.cancelledAt) out.push({ at: a.cancelledAt, who: a.patient.name, change: 'Cancelled' });
  const startedish = ['waiting', 'in-consultation', 'completed'].includes(a.status);
  if (startedish) out.push({ at: shift(a.start, -6), who: 'Megan Lloyd', change: 'Patient arrived' });
  if (a.status === 'in-consultation' || a.status === 'completed') out.push({ at: a.start, who: a.clinician?.name ?? 'Clinician', change: 'Consultation started' });
  if (a.status === 'completed') out.push({ at: shift(a.start, a.lengthMins), who: a.clinician?.name ?? 'Clinician', change: a.tags.includes('in-review') ? 'Consultation ended. Notes in review' : 'Completed' });
  if (a.status === 'did-not-attend') out.push({ at: shift(a.start, 15), who: a.clinician?.name ?? 'Megan Lloyd', change: 'Marked as a no-show' });
  if (a.payment.refundedGbp > 0) out.push({ at: shift(a.cancelledAt ?? a.start, 60), who: 'Aisha Patel', change: `Refunded ${formatMoney(a.payment.refundedGbp)} online` });
  return out.filter((x) => new Date(x.at) <= now).sort((x, y) => (x.at < y.at ? -1 : 1));
}

/* ---------------- Review-only store: actions tried on the mock ---------------- */

let changes: Record<string, Partial<Appointment>> = {};
let log: Record<string, { at: string; who: string; change: string }[]> = {};
let sent: Record<string, { kind: string; channel: 'email' | 'sms'; at: string; delivered: boolean }[]> = {};
let addedShifts: Shift[] = [];
let addedBlocks: { id: string; personId: string; start: string; end: string; reason: UnavailabilityReason; note: string | null }[] = [];
let version = 0;
const listeners = new Set<() => void>();
const emit = () => {
  version += 1;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Changes made on screen, kept until reload. The real API replaces this. */
export function useAppointmentChanges() {
  useSyncExternalStore(subscribe, () => version);
  return changes;
}

/** Applies a change and records it in the appointment's activity. */
export function changeAppointment(id: string, patch: Partial<Appointment> | ((a: Appointment) => Partial<Appointment>), current: Appointment, entry?: { who: string; change: string; at: Date }) {
  const p = typeof patch === 'function' ? patch({ ...current, ...changes[id] }) : patch;
  changes = { ...changes, [id]: { ...changes[id], ...p } };
  if (entry) log = { ...log, [id]: [...(log[id] ?? []), { at: isoLocal(entry.at), who: entry.who, change: entry.change }] };
  emit();
}

/** A message sent again from the detail. */
export function recordMessage(id: string, kind: string, channel: 'email' | 'sms', at: Date, who: string) {
  sent = { ...sent, [id]: [...(sent[id] ?? []), { kind, channel, at: isoLocal(at), delivered: true }] };
  log = { ...log, [id]: [...(log[id] ?? []), { at: isoLocal(at), who, change: `${kind} sent again by ${channel === 'sms' ? 'SMS' : 'email'}` }] };
  emit();
}

export const loggedFor = (id: string) => log[id] ?? [];
export const sentFor = (id: string) => sent[id] ?? [];

/** Shifts and time off added on screen (Rota, Add unavailability). */
export function useRotaChanges() {
  useSyncExternalStore(subscribe, () => version);
  return { shifts: addedShifts, blocks: addedBlocks };
}
export function addShifts(s: Shift[]) {
  addedShifts = [...addedShifts, ...s];
  emit();
}
export function addUnavailability(b: (typeof addedBlocks)[number]) {
  addedBlocks = [...addedBlocks, b];
  emit();
}

export const applyChanges = (rows: Appointment[], c: Record<string, Partial<Appointment>>) => (Object.keys(c).length ? rows.map((a) => (c[a.id] ? { ...a, ...c[a.id] } : a)) : rows);

/** "Weight management" → the service's page in Settings, at a section. */
const SECTION_ANCHOR = { who: 'who-and-how', booking: 'booking-rules', journey: 'journey', price: 'price', messages: 'messages' } as const;
export const serviceSetting = (serviceId: string, section?: keyof typeof SECTION_ANCHOR) => `services/${serviceId}${section ? `#${SECTION_ANCHOR[section]}` : ''}`;

/* ---------------- Assign ---------------- */

type Person = { id: string; name: string };

/** Clinicians on shift at that time, trained for the service, not booked or away. */
export function freeClinicians(a: Appointment, people: Person[], trained: string[], shifts: Shift[], blocks: Block[], rows: Appointment[]) {
  const t0 = new Date(a.start).getTime();
  const t1 = endOf(a).getTime();
  const day = a.start.slice(0, 10);
  const t = minutesOf(a.start.slice(11, 16));
  return people.filter((p) => {
    if (!trained.includes(p.id)) return false;
    const on = shifts.some((s) => s.personId === p.id && s.date === day && minutesOf(s.start) <= t && minutesOf(s.end) >= t + a.lengthMins);
    if (!on) return false;
    const busy = rows.some((r) => r.id !== a.id && r.clinician?.id === p.id && r.status !== 'cancelled' && new Date(r.start).getTime() < t1 && endOf(r).getTime() > t0);
    const away = blocks.some((b) => b.personId === p.id && new Date(b.start).getTime() < t1 && new Date(b.end).getTime() > t0);
    return !busy && !away;
  });
}

/** Assign: who each unassigned appointment would go to, first free trained clinician with the fewest bookings that day. */
export function planAssign(todo: Appointment[], people: Person[], trainedFor: (serviceId: string) => string[], shifts: Shift[], blocks: Block[], rows: Appointment[]) {
  let working = rows;
  const plan: { a: Appointment; to: Person | null }[] = [];
  for (const a of [...todo].sort((x, y) => (x.start < y.start ? -1 : 1))) {
    const free = freeClinicians(a, people, trainedFor(a.service.id), shifts, blocks, working);
    const load = (p: Person) => working.filter((r) => r.clinician?.id === p.id && r.start.startsWith(a.start.slice(0, 10))).length;
    const to = free.sort((x, y) => load(x) - load(y))[0] ?? null;
    plan.push({ a, to });
    if (to) working = working.map((r) => (r.id === a.id ? { ...r, clinician: to } : r));
  }
  return plan;
}

/** Booking in ConX, with the time and clinician filled in. */
export const conxBookingUrl = (o: { start?: string; clinicianId?: string; patientId?: string; serviceId?: string; appointmentRef?: string }) => {
  const q = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]);
  return `${CONX_URL}/bookings/new?${q.toString()}`;
};
export const conxAppointmentUrl = (a: Appointment) => `${CONX_URL}/appointments/${a.ref}`;
