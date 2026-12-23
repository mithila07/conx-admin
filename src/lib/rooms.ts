import type { Appointment, DayId, OpeningHours, Room, RoomClosure, RoomDay, RotaSetup, ServiceSetting, WorkingDay } from '../types/contract';
import { addDays, hoursOn, isoDay, mondayOf } from './appointments';

/*
 * Rooms mode (rota-brief.md, section 8). A room sees one patient at a time, keeps a usual week
 * inside opening hours, and can be closed for a day or part of a day without touching that week.
 */

export const DAYS: [DayId, string, string][] = [
  ['mon', 'Monday', 'Mon'],
  ['tue', 'Tuesday', 'Tue'],
  ['wed', 'Wednesday', 'Wed'],
  ['thu', 'Thursday', 'Thu'],
  ['fri', 'Friday', 'Fri'],
  ['sat', 'Saturday', 'Sat'],
  ['sun', 'Sunday', 'Sun'],
];
const KEYS: DayId[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const weekdayOf = (day: string) => KEYS[new Date(`${day}T00:00:00`).getDay()];

export const CLOSE_REASON: Record<RoomClosure['reason'], string> = { cleaning: 'Cleaning', maintenance: 'Maintenance', other: 'In use for something else' };

/** Names display as typed, without stray dashes or spaces at either end ("Room 1-" is "Room 1"). */
export const cleanName = (s: string) => s.replace(/^[\s\-–—_]+|[\s\-–—_]+$/g, '').replace(/\s+/g, ' ');

export function roomNameError(name: string, rooms: Room[], id: string) {
  const n = cleanName(name);
  if (!n) return 'Give the room a name.';
  if (rooms.some((r) => r.id !== id && cleanName(r.name).toLowerCase() === n.toLowerCase())) return `There is already a room called ${n}.`;
  return null;
}

/** A new room's usual week: the opening hours, day by day. */
export const weekFromOpening = (oh: OpeningHours | null): Room['week'] =>
  Object.fromEntries(DAYS.map(([d]) => {
    const w = oh?.week.find((x) => x.day === d);
    return [d, { open: !!w?.open, times: w?.times.length ? w.times.map((t) => ({ ...t })) : [{ start: '09:00', end: '17:00' }] }];
  }));

const times = (w: WorkingDay | undefined) => (w?.open ? w.times.map((t) => `${t.start}–${t.end}`).join(', ') : '');

/** "Mon–Fri 09:00–17:00, Sat 10:00–16:00": days with the same hours run together. */
export function usualText(r: Room) {
  const parts: string[] = [];
  let i = 0;
  while (i < DAYS.length) {
    const t = times(r.week[DAYS[i][0]]);
    if (!t) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < DAYS.length && times(r.week[DAYS[j + 1][0]]) === t) j++;
    parts.push(`${j > i ? `${DAYS[i][2]}–${DAYS[j][2]}` : DAYS[i][2]} ${t}`);
    i = j + 1;
  }
  return parts.length ? parts.join('; ') : 'No usual hours';
}

/** Only services switched on at this branch, once each, grouped as on the Services page. */
export function offeredServices(all: ServiceSetting[] | null) {
  const seen = new Set<string>();
  const groups = new Map<string, ServiceSetting[]>();
  for (const s of all ?? []) {
    const key = s.name.trim().toLowerCase();
    if (!s.offered || seen.has(key) || /test/i.test(s.name)) continue;
    seen.add(key);
    groups.set(s.category, [...(groups.get(s.category) ?? []), s]);
  }
  return [...groups.entries()].map(([category, items]) => ({ category, items }));
}

export const servicesText = (r: Room) => (r.services === 'all' ? 'All services' : r.services.length === 1 ? '1 service' : `${r.services.length} services`);
export const takesService = (r: Room, serviceId: string) => r.services === 'all' || r.services.includes(serviceId);

/** Room hours must sit inside the opening hours of that day. */
export function outsideOpening(w: WorkingDay, oh: { open: boolean; times: { start: string; end: string }[] } | undefined) {
  if (!w.open || !oh?.open || !oh.times.length) return null;
  const opens = oh.times[0].start;
  const closes = oh.times[oh.times.length - 1].end;
  if (w.times.some((t) => t.start < opens)) return `The pharmacy opens at ${opens}.`;
  if (w.times.some((t) => t.end > closes)) return `The pharmacy closes at ${closes}.`;
  return null;
}

export type RoomOn = { open: boolean; times: { start: string; end: string }[]; why: string | null; parts: RoomClosure[]; changed: boolean; services: Room['services'] };

/** A room on one date: opening hours first, then its dates, then a change for that date, then its usual week. */
export function roomOn(r: Room, day: string, rota: RotaSetup | null, oh: OpeningHours | null): RoomOn {
  const opening = hoursOn(day, oh);
  const shut = (why: string, changed = false): RoomOn => ({ open: false, times: [], why, parts: [], changed, services: r.services });
  if (!opening.open) return shut(opening.why ?? 'Closed');
  if (!r.inUse) return shut('Not in use');
  if (r.from && day < r.from) return shut('Not open yet');
  if (r.until && day > r.until) return shut('No longer open');
  const change: RoomDay | undefined = rota?.roomDays?.[day]?.[r.id];
  if (change?.closed) return shut('Closed this day', true);
  const usual = r.week[weekdayOf(day)];
  const t = change?.times?.length ? change.times : usual?.open ? usual.times : [];
  if (!t.length) return shut('Not open this day');
  return { open: true, times: t, why: null, parts: change?.parts ?? [], changed: !!change, services: change?.services ?? r.services };
}

export const weekOf = (day: string) => Array.from({ length: 7 }, (_, i) => isoDay(addDays(new Date(`${mondayOf(day)}T00:00:00`), i)));

/** Has this week any change for this room (or any room)? */
export const weekChanged = (rota: RotaSetup | null, week: string[], roomId?: string) =>
  week.some((d) => {
    const x = rota?.roomDays?.[d];
    return !!x && (roomId ? !!x[roomId] : Object.keys(x).length > 0);
  });

const hhmm = (iso: string) => iso.slice(11, 16);
const end = (a: Appointment) => {
  const m = Number(a.start.slice(11, 13)) * 60 + Number(a.start.slice(14, 16)) + a.lengthMins;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const live = (a: Appointment) => a.status !== 'cancelled' && a.status !== 'completed' && a.status !== 'did-not-attend';

/** Bookings in a room from now on. */
export const futureBookings = (roomId: string, rows: Appointment[], now: string) => rows.filter((a) => a.room?.id === roomId && a.start >= now && live(a)).sort((a, b) => a.start.localeCompare(b.start));
export const everBooked = (roomId: string, rows: Appointment[]) => rows.some((a) => a.room?.id === roomId);

/** Is a booking fully inside these open times, and clear of these closed parts? */
const fits = (a: Appointment, open: { start: string; end: string }[], parts: { start: string; end: string }[] = []) =>
  open.some((t) => hhmm(a.start) >= t.start && end(a) <= t.end) && !parts.some((p) => hhmm(a.start) < p.end && end(a) > p.start);

/** Future bookings a new usual week would leave outside the room's hours (dates with their own change keep it). */
export function outsideNewWeek(r: Room, rows: Appointment[], now: string, rota: RotaSetup | null, oh: OpeningHours | null) {
  return futureBookings(r.id, rows, now).filter((a) => {
    const day = a.start.slice(0, 10);
    if (rota?.roomDays?.[day]?.[r.id]) return false;
    const on = roomOn(r, day, rota, oh);
    return !on.open || !fits(a, on.times, on.parts);
  });
}

/** Future bookings a change for one date would clash with. */
export function hitByDay(roomId: string, day: string, change: RoomDay, usual: { start: string; end: string }[], rows: Appointment[], now: string) {
  const open = change.closed ? [] : change.times?.length ? change.times : usual;
  const svc = change.services;
  return futureBookings(roomId, rows, now).filter((a) => a.start.startsWith(day) && (!fits(a, open, change.parts) || (!!svc && svc !== 'all' && !svc.includes(a.service.id))));
}

export const bookingLine = (a: Appointment) => `${hhmm(a.start)} to ${end(a)} · ${a.service.name} · ${a.patient.name}`;

/*
 * The services dropdown: each category starts with "All <category>", so a whole category can be
 * picked or cleared at once. Its value is "cat:<category>" and is ticked when every service in it is.
 */
type Groups = ReturnType<typeof offeredServices>;
const CAT = 'cat:';

export const serviceOptions = (groups: Groups) =>
  groups.map((g) => ({
    type: 'section' as const,
    title: g.category,
    options: [{ value: `${CAT}${g.category}`, label: `All ${/^[A-Z][a-z]/.test(g.category) && !/^Pharmacy First$/.test(g.category) ? g.category.charAt(0).toLowerCase() + g.category.slice(1) : g.category}` }, ...g.items.map((s) => ({ value: s.id, label: s.name }))],
  }));

/** Service ids plus the categories they fill, for the dropdown's value. */
export const withCategories = (ids: string[], groups: Groups) => [...ids, ...groups.filter((g) => g.items.every((s) => ids.includes(s.id))).map((g) => `${CAT}${g.category}`)];

/** The dropdown's new value back to service ids: a category picked adds all of it, cleared removes all of it. */
export function pickServices(prev: string[], next: string[], groups: Groups) {
  const before = withCategories(prev, groups);
  let ids = next.filter((v) => !v.startsWith(CAT));
  for (const g of groups) {
    const key = `${CAT}${g.category}`;
    const mine = g.items.map((s) => s.id);
    if (next.includes(key) && !before.includes(key)) ids = [...new Set([...ids, ...mine])];
    if (!next.includes(key) && before.includes(key) && mine.every((id) => ids.includes(id))) ids = ids.filter((id) => !mine.includes(id));
  }
  return ids;
}
