/**
 * Patients: formatting, view rules and the review-only store.
 * The store keeps what a reviewer does (add, edit, merge, log a call) for the session,
 * so the flows can be tried end to end on mock data. The real API replaces it.
 */
import { useSyncExternalStore } from 'react';
import type { AccountStatus, Nomination, PatientActivity, PatientRecord, PatientRow, PatientViewId } from '../types/contract';

/** The mock's "today". Real data uses the server date. */
export const TODAY = '2026-12-08';
export const PERIOD_START = '2026-12-01';
/** Sample rule, to confirm: months without a visit or order before a patient counts as lapsed. */
export const LAPSED_MONTHS = 12;
export const CONX_URL = 'https://conx.example.com';

const dFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dtFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const gbp2 = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 2 });
const gbp0 = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });

export const fmtDate = (iso: string) => dFmt.format(new Date(iso)).replace('Sept', 'Sep');
export const fmtDateTime = (iso: string) => dtFmt.format(new Date(iso)).replace(',', '').replace('Sept', 'Sep');
/** Whole pounds stay whole; pence show only when there are some. */
export const fmtMoney = (n: number) => (Number.isInteger(n) ? gbp0.format(n) : gbp2.format(n));
export const fmtMobile = (m: string) => (/^07\d{9}$/.test(m) ? `${m.slice(0, 5)} ${m.slice(5)}` : m);
export const fmtPostcode = (p: string) => {
  const c = p.replace(/\s+/g, '').toUpperCase();
  return c.length > 3 ? `${c.slice(0, -3)} ${c.slice(-3)}` : c;
};
export const fmtNhs = (n: string) => (/^\d{10}$/.test(n) ? `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` : n);
export const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);
export const ageFrom = (dob: string) => {
  const [y, m, d] = dob.split('-').map(Number);
  const [ty, tm, td] = TODAY.split('-').map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
};

export const ACCOUNT: Record<AccountStatus, { label: string; tone: 'success' | 'info' | 'neutral' }> = {
  active: { label: 'Active', tone: 'success' },
  invited: { label: 'Invited', tone: 'info' },
  deactivated: { label: 'Deactivated', tone: 'neutral' },
};

export const VIEWS: { id: PatientViewId; label: string; note: string }[] = [
  { id: 'all', label: 'All', note: 'Every patient at this branch, latest visit first.' },
  { id: 'new', label: 'New', note: 'Added this month, newest first.' },
  { id: 'due-back', label: 'Due back', note: 'A repeat service is due within 30 days or overdue. Oldest due date first.' },
  { id: 'lapsed', label: 'Not seen for a year', note: `No visit or order for ${LAPSED_MONTHS} months. Highest lifetime spend first.` },
  { id: 'owes', label: 'Owes us', note: 'Orders not paid or consultations. Largest amount first.' },
  { id: 'duplicates', label: 'Same person twice?', note: 'Same phone and date of birth, or same email and name. Strongest match first.' },
];

const lastDays = (r: PatientRow) => (r.lastVisit ? daysBetween(r.lastVisit.date, TODAY) : null);

export function inView(r: PatientRow, view: PatientViewId): boolean {
  switch (view) {
    case 'new':
      return r.added >= PERIOD_START;
    case 'due-back':
      return !!r.nextDue;
    case 'lapsed': {
      const d = lastDays(r);
      return d !== null && d > LAPSED_MONTHS * 30.4;
    }
    case 'owes':
      return r.owesGbp > 0;
    case 'duplicates':
      return !!r.duplicate;
    default:
      return true;
  }
}

export function sortForView(rows: PatientRow[], view: PatientViewId): PatientRow[] {
  const by = <T,>(get: (r: PatientRow) => T, dir: 1 | -1) => (a: PatientRow, b: PatientRow) => (get(a) > get(b) ? dir : get(a) < get(b) ? -dir : 0);
  const out = [...rows];
  switch (view) {
    case 'new':
      return out.sort(by((r) => r.added, -1));
    case 'due-back':
      return out.sort(by((r) => r.nextDue?.date ?? '9', 1));
    case 'lapsed':
      return out.sort(by((r) => r.lifetimeSpendGbp, -1));
    case 'owes':
      return out.sort(by((r) => r.owesGbp, -1));
    case 'duplicates':
      return out.sort((a, b) => (b.duplicate?.strength ?? 0) - (a.duplicate?.strength ?? 0) || pairKey(a.id, a.duplicate?.withId ?? '').localeCompare(pairKey(b.id, b.duplicate?.withId ?? '')));
    default:
      return out.sort(by((r) => r.lastVisit?.date ?? '', -1));
  }
}

export type LastVisitFilter = '' | '30' | '90' | '365' | 'over' | 'never';
export function matchesLastVisit(r: PatientRow, f: LastVisitFilter): boolean {
  const d = lastDays(r);
  if (!f) return true;
  if (f === 'never') return d === null;
  if (d === null) return false;
  return f === 'over' ? d > 365 : d <= Number(f);
}

const digits = (s: string) => s.replace(/\D/g, '');
export function matchesSearch(r: PatientRow, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  const n = digits(t);
  return (
    r.name.toLowerCase().includes(t) ||
    r.id.includes(t.replace(/^#/, '')) ||
    (r.email ?? '').toLowerCase().includes(t) ||
    (n.length >= 3 && (digits(r.mobile ?? '').includes(n) || (r.nhsNumber ?? '').includes(n)))
  );
}

/* ---------------- Review-only store ---------------- */

export const pairKey = (a: string, b: string) => [a, b].sort().join('+');

type Edits = Partial<Pick<PatientRow, 'name' | 'mobile' | 'email' | 'postcode'>> & { address?: string };
type Store = {
  merged: Record<string, string>; // removed id → kept id
  mergedValues: Record<string, Edits>; // kept id → values picked in the merge
  dismissed: string[]; // pair keys marked "not a duplicate"
  added: PatientRow[];
  edits: Record<string, Edits>;
  activity: Record<string, PatientActivity[]>;
  deactivated: string[];
};

let store: Store = { merged: {}, mergedValues: {}, dismissed: [], added: [], edits: {}, activity: {}, deactivated: [] };
const listeners = new Set<() => void>();
const set = (next: Partial<Store>) => {
  store = { ...store, ...next };
  listeners.forEach((l) => l());
};
export const usePatientStore = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
  );

const now = () => `${TODAY}T${new Date().toTimeString().slice(0, 5)}`;
export function logActivity(id: string, who: string, kind: PatientActivity['kind'], detail: string) {
  set({ activity: { ...store.activity, [id]: [{ date: now(), who, kind, detail }, ...(store.activity[id] ?? [])] } });
}
export const actions = {
  addPatient: (row: PatientRow, who: string) => {
    set({ added: [row, ...store.added] });
    logActivity(row.id, who, 'change', 'Added the patient');
  },
  edit: (id: string, edits: Edits, who: string, what: string) => {
    set({ edits: { ...store.edits, [id]: { ...store.edits[id], ...edits } } });
    logActivity(id, who, 'change', what);
  },
  merge: (keptId: string, removedId: string, values: Edits, who: string) => {
    set({ merged: { ...store.merged, [removedId]: keptId }, mergedValues: { ...store.mergedValues, [keptId]: values } });
    logActivity(keptId, who, 'change', `Merged #${removedId} into this record`);
  },
  notDuplicate: (a: string, b: string, who: string) => {
    set({ dismissed: [...store.dismissed, pairKey(a, b)] });
    logActivity(a, who, 'change', `Marked #${b} as not a duplicate`);
    logActivity(b, who, 'change', `Marked #${a} as not a duplicate`);
  },
  deactivate: (id: string, who: string) => {
    set({ deactivated: [...store.deactivated, id] });
    logActivity(id, who, 'change', 'Deactivated the account');
  },
};

/** Rows as the reviewer left them: test accounts out, merges, edits and additions applied. */
export function applyStore(base: PatientRow[], s: Store): PatientRow[] {
  const all = [...s.added, ...base].filter((r) => !r.isTest);
  const byId = new Map(all.map((r) => [r.id, r]));
  return all
    .filter((r) => !s.merged[r.id])
    .map((r) => {
      let row = { ...r, ...s.edits[r.id], ...s.mergedValues[r.id] } as PatientRow;
      for (const [removed, kept] of Object.entries(s.merged)) {
        const gone = byId.get(removed);
        if (kept !== r.id || !gone) continue;
        row = {
          ...row,
          visits: row.visits + gone.visits,
          lifetimeSpendGbp: row.lifetimeSpendGbp + gone.lifetimeSpendGbp,
          periodSpendGbp: row.periodSpendGbp + gone.periodSpendGbp,
          owesGbp: row.owesGbp + gone.owesGbp,
          mobileVerified: row.mobileVerified || gone.mobileVerified,
          services: [...new Set([...row.services, ...gone.services])],
          paid: [...new Set([...row.paid, ...gone.paid])],
        };
      }
      if (row.duplicate && (s.merged[row.duplicate.withId] || s.dismissed.includes(pairKey(row.id, row.duplicate.withId)))) row = { ...row, duplicate: null };
      if (s.deactivated.includes(row.id)) row = { ...row, account: 'deactivated' };
      return row;
    });
}

/** A record for any row. #16326 has the full mock; the others get a short history built from their row. */
/** Where the patient's prescriptions are sent (EPS nomination). Always shown under or after the words "EPS nomination". */
export const NOMINATION: Record<Nomination, string> = { here: 'This pharmacy', elsewhere: 'Another pharmacy', none: 'None' };

export function recordFor(row: PatientRow, full: PatientRecord | null, branch: string): PatientRecord {
  if (full && full.id === row.id) {
    return {
      ...full,
      name: row.name,
      account: row.account,
      contact: { ...full.contact, mobile: row.mobile, email: row.email, postcode: row.postcode, mobileVerified: row.mobileVerified },
      summary: { ...full.summary, visits: row.visits, lifetimeSpendGbp: row.lifetimeSpendGbp, owesGbp: row.owesGbp },
      duplicates: row.duplicate ? full.duplicates : [],
    };
  }
  const price = row.visits ? Math.round(row.lifetimeSpendGbp / row.visits) : 0;
  const channel = row.paid[0] ?? 'in-pharmacy';
  const history: PatientRecord['history'] = row.lastVisit
    ? [{ date: row.lastVisit.date, type: 'appointment', item: row.lastVisit.service, status: 'Came in', priceGbp: price, paid: channel, conxUrl: `${CONX_URL}/patients/${row.id}` }]
    : [];
  if (row.owesGbp > 0) history.unshift({ date: row.lastVisit?.date ?? row.added, type: 'order', item: 'Pharmacy order', status: 'Not paid yet', priceGbp: row.owesGbp, paid: null, conxUrl: `${CONX_URL}/patients/${row.id}` });
  return {
    id: row.id,
    name: row.name,
    dob: row.dob,
    sex: row.sex,
    patientSince: row.added,
    addedBy: 'Aisha Patel',
    branch,
    account: row.account,
    contact: { mobile: row.mobile, mobileVerified: row.mobileVerified, email: row.email, address: '', postcode: row.postcode },
    health: { nhsNumber: row.nhsNumber, gp: null },
    securityQuestionSet: row.account === 'active',
    preferences: { channel: row.mobile ? 'SMS' : 'Email', language: 'English' },
    summary: { lifetimeSpendGbp: row.lifetimeSpendGbp, visits: row.visits, lastVisit: row.lastVisit?.date ?? null, owesGbp: row.owesGbp, nextDue: row.nextDue },
    history,
    payments: row.lastVisit && price ? [{ date: row.lastVisit.date, amountGbp: price, channel, refundableGbp: channel === 'online' ? price : 0 }] : [],
    consent: (['sms', 'email', 'whatsapp'] as const).flatMap((c) => (['care', 'offers'] as const).map((p) => ({ channel: c, purpose: p, given: c !== 'whatsapp' && p === 'care' && row.account === 'active', date: c !== 'whatsapp' && p === 'care' && row.account === 'active' ? row.added : null }))),
    messages: [],
    activity: [{ date: `${row.added}T09:00`, who: 'Aisha Patel', kind: 'change', detail: 'Added the patient' }],
    duplicates: row.duplicate ? [{ id: row.duplicate.withId, name: row.duplicate.name, reason: row.duplicate.reason }] : [],
    conxRecordUrl: `${CONX_URL}/patients/${row.id}`,
  };
}

/** A view is logged once each time a record is opened from the list. */
let viewLogged = '';
export const resetViewLog = () => void (viewLogged = '');
export function logViewOnce(id: string, who: string) {
  if (viewLogged === id) return;
  viewLogged = id;
  logActivity(id, who, 'view', 'Viewed the record');
}
