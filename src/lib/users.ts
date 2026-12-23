import type { SettingsUser } from '../types/contract';

/** The five roles a branch can give. A person has one clinical role, one support role, or one of each. What each can do is still to confirm. */
export const ROLES = [
  { id: 'clinician', label: 'Clinician', can: 'Run consultations in ConX.' },
  { id: 'prescriber', label: 'Prescriber', can: 'Run consultations and prescribe in ConX.' },
  { id: 'non-prescriber', label: 'Non-prescriber', can: 'Run PGD consultations in ConX, without prescribing.' },
  { id: 'customer-support', label: 'Customer support', can: 'Book patients in, and see orders and payments. No clinical records.' },
  { id: 'customer-support-manager', label: 'Customer support manager', can: 'Everything customer support can do, plus settings and users.' },
] as const;

export const CLINICAL_ROLES = ['clinician', 'prescriber', 'non-prescriber'];
export const SUPPORT_ROLES = ['customer-support', 'customer-support-manager'];
export const ROLE_GROUPS = [
  { id: 'clinical', label: 'Clinical role', none: 'No clinical role', roles: CLINICAL_ROLES },
  { id: 'support', label: 'Support role', none: 'No support role', roles: SUPPORT_ROLES },
];
export const isClinical = (u: Pick<SettingsUser, 'roles'>) => u.roles.some((r) => CLINICAL_ROLES.includes(r));

const label = (id: string) => ROLES.find((r) => r.id === id)?.label ?? id;
/** "Prescriber, Customer support" */
export const roleNames = (u: Pick<SettingsUser, 'roles' | 'healthyaSupport'>) => (u.healthyaSupport ? 'Set by Healthya' : u.roles.map(label).join(', '));

/* ---------------- Logs and activities ----------------
 * Sample entries, worked out from the user so the same person always shows the same log.
 * The real API replaces logsFor. IP addresses are from the range kept for examples. */

export type LogKind = 'login' | 'general' | 'ncrs' | 'email' | 'sms';
/** failed is set only where something was sent: false is delivered, true is not. */
export type LogRow = { id: string; at: string; what: string; detail: string; failed?: boolean };

export const LOGS: { id: LogKind; label: string; icon: string; about: string; none: string }[] = [
  { id: 'login', label: 'Login activities', icon: 'sign-in-alt', about: 'Each time they signed in, and from where.', none: 'They haven’t signed in yet.' },
  { id: 'general', label: 'General activities', icon: 'list-check', about: 'What they did in ConX.', none: 'Nothing recorded yet.' },
  { id: 'ncrs', label: 'NCRS audit logs', icon: 'shield-check', about: 'Every time they used NHS patient records.', none: 'They haven’t looked anyone up on NHS records.' },
  { id: 'email', label: 'Email logs', icon: 'envelope', about: 'Emails sent to them.', none: 'No emails sent to them yet.' },
  { id: 'sms', label: 'SMS logs', icon: 'comment-alt', about: 'OTPs texted to them.', none: 'No texts sent to them yet.' },
];

const CLINICAL_WORK: [string, string][] = [
  ['Started a consultation', 'Consultations'],
  ['Saved a consultation', 'Consultations'],
  ['Reviewed a questionnaire', 'Appointments'],
  ['Opened a patient record', 'Patients'],
];
const DESK_WORK: [string, string][] = [
  ['Booked a patient in', 'Appointments'],
  ['Took a payment', 'Payments'],
  ['Marked an order collected', 'Orders'],
  ['Opened a patient record', 'Patients'],
  ['Moved an appointment', 'Appointments'],
];
const SUPPORT_WORK: [string, string][] = [['Opened settings', 'Settings']];
const NCRS = ['Searched for a patient', 'Viewed patient details', 'Updated contact details from NHS records'];
const EMAILS = ['OTP', 'New booking', 'Daily summary', 'Appointment cancelled', 'Password reset'];
const TEXTS = ['OTP'];

const pad = (n: number) => String(n).padStart(2, '0');

export function logsFor(u: SettingsUser, kind: LogKind): LogRow[] {
  if (!u.lastSignedIn) return [];
  const seed = [...u.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  const last = new Date(u.lastSignedIn);

  // Newest first: the last sign-in, then three entries a day going back, inside working hours
  const rows = (count: number, everyDays: number, cells: (i: number) => [string, string, boolean?]): LogRow[] =>
    Array.from({ length: count }, (_, i) => {
      const d = new Date(last);
      if (i > 0) {
        d.setDate(d.getDate() - (Math.floor((i - 1) / 3) + 1) * everyDays);
        d.setHours(17 - ((i - 1) % 3) * 3, (seed * 7 + i * 13) % 60);
      }
      const [what, detail, failed] = cells(i);
      return { id: `${kind}${i}`, at: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`, what, detail, failed };
    });

  switch (kind) {
    case 'login':
      return rows(47, 1, (i) => [`Signed in as ${u.healthyaSupport ? 'Healthya support' : label(u.roles[i % u.roles.length]).toLowerCase()}`, `IP address 203.0.113.${20 + ((seed + Math.floor(i / 4)) % 6)}`]);
    case 'general': {
      const work = u.healthyaSupport ? SUPPORT_WORK : isClinical(u) ? CLINICAL_WORK : DESK_WORK;
      return rows(64, 1, (i) => work[(seed + i) % work.length]);
    }
    case 'ncrs':
      return u.healthyaSupport ? [] : rows(23, 2, (i) => [NCRS[(seed + i) % NCRS.length], `Patient ${16300 + ((seed * 3 + i * 7) % 90)}`]);
    case 'email':
      return rows(31, 1, (i) => [EMAILS[(seed + i) % EMAILS.length], i % 11 === 6 ? 'Not delivered' : 'Delivered', i % 11 === 6]);
    case 'sms':
      return u.sms ? rows(12, 3, (i) => [TEXTS[(seed + i) % TEXTS.length], i % 9 === 4 ? 'Not delivered' : 'Delivered', i % 9 === 4]) : [];
  }
}
