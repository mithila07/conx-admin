/**
 * NHS lookup for Add patient: the NHS number check, and a mock of the Personal Demographics
 * Service (PDS). The real PDS call replaces `findByNhsNumber` and `searchByDetails`; the
 * result shapes stay the same. Every person here is made up.
 */

/** When every patient's details were last checked against NHS records. The real check runs overnight. */
export const PDS_LAST_CHECKED = '2026-12-03T06:00:00';

export type PdsPerson = {
  nhsNumber: string;
  first: string;
  last: string;
  dob: string;
  sex: string;
  /** Null on a restricted record: never shown, never stored. */
  address: string | null;
  postcode: string | null;
  gp: string | null;
  mobile: string | null;
  email: string | null;
  restricted: boolean;
};

export type PdsResult =
  | { kind: 'one'; person: PdsPerson; fetchedAt: string }
  | { kind: 'superseded'; person: PdsPerson; fetchedAt: string; oldNumber: string }
  | { kind: 'restricted'; person: PdsPerson; fetchedAt: string }
  | { kind: 'many'; people: PdsPerson[]; fetchedAt: string }
  | { kind: 'none' }
  | { kind: 'deceased' }
  | { kind: 'unavailable' };

export const nhsDigits = (s: string) => s.replace(/\D/g, '').slice(0, 10);
/** Formats as typed: 968 636 8612. */
export const formatNhsTyped = (s: string) => {
  const d = nhsDigits(s);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join(' ');
};

/** The NHS number checksum (modulus 11). Checked before any lookup is made. */
export function isValidNhsNumber(s: string): boolean {
  const d = nhsDigits(s);
  if (d.length !== 10) return false;
  const sum = [...d.slice(0, 9)].reduce((n, c, i) => n + Number(c) * (10 - i), 0);
  const check = 11 - (sum % 11);
  return check !== 10 && (check === 11 ? 0 : check) === Number(d[9]);
}

/** Sample: the most matches a search shows. To confirm. */
export const MAX_MATCHES = 5;

const person = (p: Partial<PdsPerson> & Pick<PdsPerson, 'nhsNumber' | 'first' | 'last' | 'dob' | 'sex'>): PdsPerson => ({
  address: null,
  postcode: null,
  gp: null,
  mobile: null,
  email: null,
  restricted: false,
  ...p,
});

const MARSH = person({
  nhsNumber: '9686368612',
  first: 'Hannah',
  last: 'Marsh',
  dob: '1984-07-22',
  sex: 'Female',
  address: '31 Orchard Close, Northbridge',
  postcode: 'NB2 7HX',
  gp: 'Northbridge Medical Centre',
  mobile: '07700900317',
  email: 'hannah.marsh@example.com',
});
const MOVED = person({ nhsNumber: '9434765919', first: 'Leon', last: 'Carter', dob: '1975-11-03', sex: 'Male', address: '8 Weir Street, Northbridge', postcode: 'NB1 2LD', gp: 'Riverside Family Practice' });
const RESTRICTED = person({ nhsNumber: '9000000300', first: 'Jo', last: 'Reeve', dob: '1990-02-17', sex: 'Female', restricted: true });
const SHAHS = [
  person({ nhsNumber: '9000000580', first: 'Anil', last: 'Shah', dob: '1962-05-09', sex: 'Male', address: '4 Canal Row, Northbridge', postcode: 'NB1 4QT', gp: 'Mill Lane Surgery' }),
  person({ nhsNumber: '9000000610', first: 'Anish', last: 'Shah', dob: '1962-05-09', sex: 'Male', address: '77 Park Road, Northbridge', postcode: 'NB3 1ET', gp: 'Northbridge Medical Centre', mobile: '07700900655' }),
  person({ nhsNumber: '9000000750', first: 'Amit', last: 'Shah', dob: '1962-05-09', sex: 'Male', address: '12 Station Road, Riverside', postcode: 'RV1 3SG', gp: 'Riverside Family Practice' }),
];

/** Sample NHS numbers for review. Any other valid number returns no match. */
export const SAMPLE_NUMBERS = {
  oneMatch: '9686368612',
  superseded: '9000000130',
  deceased: '9000000270',
  restricted: '9000000300',
  unavailable: '9000000440',
  alreadyPatient: '4857773430',
} as const;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const stamp = () => new Date().toISOString();

export async function findByNhsNumber(nhsNumber: string, dob: string): Promise<PdsResult> {
  await wait(900);
  const n = nhsDigits(nhsNumber);
  if (n === SAMPLE_NUMBERS.unavailable) return { kind: 'unavailable' };
  if (n === SAMPLE_NUMBERS.deceased) return { kind: 'deceased' };
  if (n === SAMPLE_NUMBERS.superseded) return { kind: 'superseded', person: MOVED, fetchedAt: stamp(), oldNumber: n };
  if (n === SAMPLE_NUMBERS.restricted) return { kind: 'restricted', person: RESTRICTED, fetchedAt: stamp() };
  // The date of birth must match the record, as it would on PDS
  if (n === MARSH.nhsNumber && dob === MARSH.dob) return { kind: 'one', person: MARSH, fetchedAt: stamp() };
  return { kind: 'none' };
}

export async function searchByDetails(q: { last: string; dob: string; sex: string; postcode: string; first?: string }): Promise<PdsResult> {
  await wait(900);
  const last = q.last.trim().toLowerCase();
  if (last === 'offline') return { kind: 'unavailable' };
  if (last === 'marsh') return { kind: 'one', person: MARSH, fetchedAt: stamp() };
  if (last === 'shah') return { kind: 'many', people: SHAHS.slice(0, MAX_MATCHES), fetchedAt: stamp() };
  return { kind: 'none' };
}

/** Review screen: a result of each kind, without waiting. */
export const SAMPLE_RESULTS: Record<Exclude<PdsResult['kind'], 'none' | 'deceased' | 'unavailable'>, PdsResult> = {
  one: { kind: 'one', person: MARSH, fetchedAt: '2026-12-09T10:42:00' },
  superseded: { kind: 'superseded', person: MOVED, fetchedAt: '2026-12-09T10:42:00', oldNumber: SAMPLE_NUMBERS.superseded },
  restricted: { kind: 'restricted', person: RESTRICTED, fetchedAt: '2026-12-09T10:42:00' },
  many: { kind: 'many', people: SHAHS, fetchedAt: '2026-12-09T10:42:00' },
};
