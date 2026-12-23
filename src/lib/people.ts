import type { Appointment, DayId, OpeningHours, PersonDay, PersonRota, RotaSetup } from '../types/contract';
import { addDays, hoursOn, isoDay, type Shift } from './appointments';

/*
 * Clinician led and Pharmacy led: each clinician's usual rota. A usual week repeats from a date until
 * at most a year ahead; a change for one date (off, or other hours) wins over it. Shifts added by hand
 * for a date stand in for the usual week on that date.
 */

const KEYS: DayId[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const weekday = (day: string) => KEYS[new Date(`${day}T00:00:00`).getDay()];

/** The last date a usual rota can run to: a year from today. */
export const lastDate = (today: string) => isoDay(addDays(new Date(`${today}T00:00:00`), 365));

export type PersonOn = { times: { start: string; end: string }[]; source: 'change' | 'added' | 'usual' | 'none'; change: PersonDay | null };

/** One person on one date. */
export function personOn(pid: string, day: string, rota: RotaSetup | null, oh: OpeningHours | null, added: Shift[]): PersonOn {
  const change = rota?.personDays?.[day]?.[pid] ?? null;
  if (!hoursOn(day, oh).open) return { times: [], source: 'none', change };
  if (change) return { times: change.off ? [] : (change.times ?? []), source: 'change', change };
  const mine = added.filter((s) => s.personId === pid && s.date === day);
  if (mine.length) return { times: mine.map((s) => ({ start: s.start, end: s.end })), source: 'added', change };
  const u = rota?.usualRota?.[pid];
  const w = u && day >= u.from && day <= u.until ? u.week[weekday(day)] : undefined;
  return { times: w?.open ? w.times : [], source: w?.open ? 'usual' : 'none', change };
}

/** Every shift between two dates: usual rotas, changes and shifts added by hand, as one list. */
export function rotaShifts(rota: RotaSetup | null, oh: OpeningHours | null, added: Shift[], people: string[], from: string, to: string): Shift[] {
  if (!rota || rota.mode === 'rooms') return added;
  const out: Shift[] = [];
  for (let d = new Date(`${from}T00:00:00`); isoDay(d) <= to; d = addDays(d, 1)) {
    const day = isoDay(d);
    for (const pid of people) for (const t of personOn(pid, day, rota, oh, added).times) out.push({ personId: pid, date: day, start: t.start, end: t.end });
  }
  // Shifts for people no longer on the team still show where they were added
  return [...out, ...added.filter((s) => !people.includes(s.personId) && s.date >= from && s.date <= to)];
}

const hhmm = (iso: string) => iso.slice(11, 16);
const endHm = (a: Appointment) => {
  const m = Number(a.start.slice(11, 13)) * 60 + Number(a.start.slice(14, 16)) + a.lengthMins;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const fits = (a: Appointment, times: { start: string; end: string }[]) => times.some((t) => hhmm(a.start) >= t.start && endHm(a) <= t.end);
const live = (a: Appointment) => a.status === 'booked' || a.status === 'awaiting-payment' || a.status === 'waiting';

/** A person's bookings from now on that a set of times for one date would leave out. */
export const hitOnDay = (pid: string, day: string, times: { start: string; end: string }[], rows: Appointment[], now: string) =>
  rows.filter((a) => a.clinician?.id === pid && a.start >= now && live(a) && a.start.startsWith(day) && !fits(a, times));

/** A person's bookings from now on that a new usual rota would leave out (dates with their own change or added shifts keep theirs). */
export function hitByUsual(pid: string, next: PersonRota | null, rota: RotaSetup, oh: OpeningHours | null, added: Shift[], rows: Appointment[], now: string) {
  const trial = { ...rota, usualRota: { ...rota.usualRota, ...(next ? { [pid]: next } : {}) } };
  if (!next) delete trial.usualRota[pid];
  return rows.filter((a) => {
    if (a.clinician?.id !== pid || a.start < now || !live(a)) return false;
    const day = a.start.slice(0, 10);
    // Only bookings the change would push out: they fit now and wouldn't after
    return fits(a, personOn(pid, day, rota, oh, added).times) && !fits(a, personOn(pid, day, trial, oh, added).times);
  });
}
