/**
 * Services (pharmacy manager settings): what makes a service ready to offer, plain wording for
 * times and amounts, and the checks run before saving. Shared by the list and the service page.
 */
import type { Appointment, AppointmentKind, JourneyStepKind, MessageMoment, NotificationSettings, ServiceSetting, SettingsUser } from '../types/contract';
import { TODAY, day, money } from './settings';

export const KINDS: { kind: AppointmentKind; label: string; icon: string; defaultMins: number }[] = [
  { kind: 'face-to-face', label: 'Face to face', icon: 'user', defaultMins: 15 },
  { kind: 'video', label: 'Video', icon: 'video-camera-alt', defaultMins: 15 },
  { kind: 'phone', label: 'Phone', icon: 'phone-call', defaultMins: 10 },
];
export const kindLabel = (k: AppointmentKind) => KINDS.find((x) => x.kind === k)!.label;

export const MOMENTS: { moment: MessageMoment; label: string }[] = [
  { moment: 'confirmed', label: 'Booking confirmed' },
  { moment: 'moved', label: 'Booking moved' },
  { moment: 'cancelled', label: 'Booking cancelled' },
  { moment: 'aftercare', label: 'Aftercare' },
];

/** Roles that can deliver a consultation. */
export const CLINICAL_ROLES = ['prescriber', 'pharmacist', 'nurse'];
export const ROLE_NAMES: Record<string, string> = {
  manager: 'Manager',
  prescriber: 'Pharmacist prescriber',
  pharmacist: 'Pharmacist',
  nurse: 'Nurse',
  hcsw: 'Healthcare support worker',
  counter: 'Counter and support staff',
  support: 'Healthya support',
};

/** "1 day", "2 hours", "3 months". */
export const amount = (n: number, unit: string) => {
  const one = unit.replace(/s$/, '');
  return `${Number.isFinite(n) ? n : '?'} ${n === 1 ? one : unit}`;
};

export const pgdExpired = (x: ServiceSetting) => !!x.readiness.pgdExpiresOn && x.readiness.pgdExpiresOn < TODAY;
/** A private price applies to private services, and to NHS ones that offer a private appointment. */
export const hasPrivatePrice = (x: ServiceSetting) => x.funding === 'private' || x.journey.privateIfNotNhsEligible === true;

export type Check = { id: string; done: boolean; label: string; short: string; fix: string };

/** The "Ready to offer" checklist. A service can't be offered until every item is done. */
export function readiness(x: ServiceSetting, rooms: boolean): Check[] {
  const trained = x.readiness.trainedUserIds.length;
  const expired = pgdExpired(x);
  const checks: Check[] = [
    {
      id: 'pgd',
      done: x.readiness.pgdSigned && !expired,
      label: expired ? `PGD expired on ${day(x.readiness.pgdExpiresOn!)}` : 'PGD signed in iLM by at least one clinician',
      short: expired ? 'PGD expired' : 'PGD not signed',
      fix: expired ? 'A clinician must sign the new PGD in iLM.' : 'A clinician must sign the PGD for this service in iLM.',
    },
    {
      id: 'trained',
      done: trained > 0,
      label: trained > 0 ? `${trained} team ${trained === 1 ? 'member' : 'members'} trained` : 'At least one team member trained',
      short: 'No one trained',
      fix: 'At least one team member must finish the training for this service in iLM.',
    },
    {
      id: 'assigned',
      done: rooms ? x.roomIds.length > 0 : x.clinicianIds.length > 0,
      label: rooms ? 'At least one room assigned' : 'At least one clinician assigned',
      short: rooms ? 'No room' : 'No one assigned',
      fix: rooms ? 'Choose a room under Who and how.' : 'Choose who delivers it under Who and how.',
    },
  ];
  if (hasPrivatePrice(x)) {
    checks.push({ id: 'price', done: x.price.privatePriceGbp !== null && Number.isFinite(x.price.privatePriceGbp), label: 'Price set', short: 'No price', fix: 'Set a price under Price and payment.' });
  }
  return checks;
}
export const gaps = (x: ServiceSetting, rooms: boolean) => readiness(x, rooms).filter((c) => !c.done);
export const isReady = (x: ServiceSetting, rooms: boolean) => gaps(x, rooms).length === 0;

/** Field errors on one service, keyed by where they show. Save is refused while any exist. */
export function serviceErrors(x: ServiceSetting): Record<string, string> {
  const e: Record<string, string> = {};
  if (x.types.length === 0) e.types = 'Tick at least one way to see patients.';
  for (const t of x.types) if (!(t.lengthMins >= 5)) e[`length-${t.kind}`] = 'At least 5 minutes.';
  const b = x.booking;
  if (!(b.minNotice.amount >= 0)) e.minNotice = 'Enter 0 or more.';
  if (!(b.maxAhead.amount >= 1)) e.maxAhead = 'Enter 1 or more.';
  if (b.maxPerDay !== null && !(b.maxPerDay >= 1)) e.maxPerDay = 'Enter 1 or more, or leave it blank for no limit.';
  if (!(b.gapAfterMins >= 0)) e.gapAfter = 'Enter 0 or more.';
  for (const s of x.journey.steps) if (!s.label.trim()) e[`label-${s.kind}`] = 'Enter what patients see.';
  const p = x.price;
  if (x.offered && hasPrivatePrice(x) && p.privatePriceGbp === null) e.price = 'Enter a price, or stop offering the service.';
  if (p.payment === 'deposit-online') {
    if (p.depositGbp === null || !(p.depositGbp > 0)) e.deposit = 'Enter a deposit above £0.';
    else if (p.privatePriceGbp !== null && p.depositGbp > p.privatePriceGbp) e.deposit = `The deposit can't be more than the price, ${money(p.privatePriceGbp)}.`;
  }
  if (p.refunds !== 'branch') {
    p.refunds.bands.forEach((r, i) => {
      if (!(r.refundPct >= 0 && r.refundPct <= 100)) e[`refund-${i}`] = 'A refund is between 0% and 100%.';
    });
  }
  x.messages.reminders.forEach((r, i) => {
    if (!(r.amount >= 1)) e[`reminder-${i}`] = 'Enter 1 or more.';
  });
  if (!(x.messages.aftercare.afterAmount >= 0)) e.aftercare = 'Enter 0 or more.';
  if (x.followUp.dueBack && !(x.followUp.dueBack.amount >= 1)) e.dueBack = 'Enter 1 or more.';
  if (x.website.show && !x.website.displayName.trim()) e.displayName = 'Enter the name patients see.';
  return e;
}

/** Message settings as they are in Settings › Notifications, for "Use branch defaults". */
export function branchMessageDefaults(n: NotificationSettings | null): ServiceSetting['messages'] {
  const row = (id: string) => n?.rows.find((r) => r.id === id);
  const c = row('confirmed') ?? { email: true, sms: false };
  const r = row('reminder') ?? { email: true, sms: false };
  return {
    moments: [
      { moment: 'confirmed', email: c.email, sms: c.sms },
      { moment: 'moved', email: c.email, sms: c.sms },
      { moment: 'cancelled', email: c.email, sms: false },
      { moment: 'aftercare', email: true, sms: false },
    ],
    reminders: [{ amount: 1, unit: 'days', channel: r.sms && !r.email ? 'sms' : 'email' }],
    aftercare: { afterAmount: 2, afterUnit: 'hours', templateId: null },
  };
}

/** Team members who can be chosen to deliver a service: clinical roles, not deactivated. */
export const deliverers = (users: SettingsUser[]) => users.filter((u) => CLINICAL_ROLES.includes(u.role) && u.status !== 'deactivated' && !u.healthyaSupport);
/** Team members who can get an email alert. */
export const alertable = (users: SettingsUser[]) => users.filter((u) => u.status === 'active' && !u.healthyaSupport);

/** "Women, 16 to 55". */
export function whoCanBook(x: ServiceSetting) {
  const { ageMin, ageMax, sex } = x.eligibility;
  const age = ageMax >= 120 ? (ageMin <= 1 ? 'all ages' : `${ageMin} and over`) : `${ageMin} to ${ageMax}`;
  return sex === 'any' ? age.charAt(0).toUpperCase() + age.slice(1) : `${sex === 'female' ? 'Women' : 'Men'}, ${age}`;
}

export const STEP_NAMES: Record<JourneyStepKind, string> = {
  'signup-pds': 'Sign up, with an NHS records check',
  questionnaire: 'Questionnaire',
  book: 'Book appointment',
};

/** Changed services, by name, for the change log. */
export function changedNames(saved: ServiceSetting[] | null, draft: ServiceSetting[] | null) {
  if (!saved || !draft) return 'Changed';
  const names = draft.filter((d) => JSON.stringify(d) !== JSON.stringify(saved.find((x) => x.id === d.id))).map((d) => d.name);
  return names.length ? `Changed ${names.join(', ')}` : 'Changed';
}

/** Bookings in the next 14 days, for the question before a service stops being offered. */
const LIVE: Appointment['status'][] = ['booked', 'awaiting-payment', 'waiting'];
export function upcomingFor(appointments: Appointment[] | undefined, serviceId: string, now: string) {
  if (!appointments) return [];
  const end = new Date(new Date(now).getTime() + 14 * 86_400_000).toISOString().slice(0, 19);
  return appointments.filter((a) => a.service.id === serviceId && LIVE.includes(a.status) && a.start >= now && a.start < end).sort((a, b) => a.start.localeCompare(b.start));
}
