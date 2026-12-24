import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { HoverCard } from '@astryxdesign/core/HoverCard';
import type { Appointment, OpeningHours, UnavailabilityReason } from '../../types/contract';
import { KIND, REASON, STATUS, conxBookingUrl, fmtWeekday, hm, hoursOn, minutesOf, type Shift } from '../../lib/appointments';
import { formatMoney } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { SettingsLink } from '../ui/SettingsLink';
import './calendar.css';

/*
 * CalendarGrid (appointments-design.md, section 3): day or week, columns by clinician or room as
 * the rota mode says. Every shaded area says why: Closed (opening hours), No one on the rota
 * (shifts), or the reason someone is away. Free slots are links to booking in ConX.
 */

export type Column = { id: string; name: string; kind: 'person' | 'room' | 'unassigned' };
export type Away = { id: string; personId: string; start: string; end: string; reason: UnavailabilityReason; note: string | null; /** Rooms: what the room is closed for, such as Cleaning. */ label?: string };
type Range = [number, number];

/** Minutes on screen per pixel row: one minute is this many pixels. */
const PX = 2.4;

type Props = {
  mode: 'day' | 'week';
  days: string[];
  /** Day view: one column each. Week view: the lanes inside each day. */
  columns: Column[];
  oh: OpeningHours | null;
  shifts: Shift[];
  away: Away[];
  rows: Appointment[];
  /** Free slots, worked out by the page so the tile and the grid agree. */
  free: { personId: string; start: Date }[];
  slot: number;
  now: Date;
  highlightFree: boolean;
  /** Where a booking opens: the detail, at its own address. */
  hrefFor: (a: Appointment) => { pathname: string; search: string };
  /** What the card over a booking says, on hover, focus or tap. */
  summary: (a: Appointment) => ReactNode;
  /** Day view: choose a clinician's name to add to their rota that week. */
  onPerson: (id: string) => void;
  onRota: () => void;
  onDay: (day: string) => void;
};

const short = (name: string) => {
  const [first, ...rest] = name.split(' ');
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
};
const initials = (name: string) =>
  name
    .split(' ')
    .map((p) => p[0])
    .join('');
const mins = (iso: string) => minutesOf(iso.slice(11, 16));

/** The parts of [from, to] that none of the ranges cover. */
function gaps(from: number, to: number, covered: Range[]): Range[] {
  const out: Range[] = [];
  let at = from;
  for (const [a, b] of [...covered].sort((x, y) => x[0] - y[0])) {
    if (b <= at) continue;
    if (a > at) out.push([at, Math.min(a, to)]);
    at = Math.max(at, b);
    if (at >= to) break;
  }
  if (at < to) out.push([at, to]);
  return out.filter(([a, b]) => b > a);
}

/** Outside the day's opening times, including the gap between two of them. */
const closedParts = (h: ReturnType<typeof hoursOn>, from: number, to: number) => gaps(from, to, h.times.map((t) => [minutesOf(t.start), minutesOf(t.end)] as Range));

/** Side-by-side lanes for bookings that overlap in one column. */
function lanes(list: Appointment[]) {
  const sorted = [...list].sort((x, y) => (x.start < y.start ? -1 : 1));
  const out = new Map<string, { lane: number; of: number }>();
  let cluster: Appointment[] = [];
  let clusterEnd = -1;
  let ends: number[] = [];
  const close = () => {
    const of = ends.length;
    cluster.forEach((a) => out.set(a.id, { lane: out.get(a.id)!.lane, of }));
    cluster = [];
    ends = [];
  };
  for (const a of sorted) {
    const s = mins(a.start);
    const e = s + a.lengthMins;
    if (s >= clusterEnd && cluster.length) close();
    let lane = ends.findIndex((x) => x <= s);
    if (lane === -1) {
      lane = ends.length;
      ends.push(e);
    } else ends[lane] = e;
    out.set(a.id, { lane, of: 0 });
    cluster.push(a);
    clusterEnd = Math.max(clusterEnd, e);
  }
  if (cluster.length) close();
  return out;
}

export function CalendarGrid(p: Props) {
  const hours = p.days.map((d) => ({ day: d, ...hoursOn(d, p.oh) }));
  const open = hours.filter((h) => h.open);
  const from = open.length ? Math.min(...open.map((h) => minutesOf(h.start))) : 9 * 60;
  const to = open.length ? Math.max(...open.map((h) => minutesOf(h.end))) : 18 * 60;
  const height = (to - from) * PX;
  const y = (m: number) => (m - from) * PX;
  const marks: number[] = [];
  for (let m = Math.ceil(from / 60) * 60; m <= to; m += 60) marks.push(m);
  const ticks: number[] = [];
  for (let m = from; m < to; m += p.slot) ticks.push(m);
  const nowLine = p.days.includes(isoLocal(p.now)) ? mins(isoLocalTime(p.now)) : null;
  const live = p.rows.filter((a) => a.status !== 'cancelled');

  const headers =
    p.mode === 'day'
      ? p.columns.map((c) => ({ key: c.id, title: c.name, sub: c.kind === 'unassigned' ? 'No clinician yet' : c.kind === 'person' ? 'Add a shift' : undefined, room: c.kind === 'room', action: 'Add a shift this week', onClick: c.kind === 'person' ? () => p.onPerson(c.id) : undefined }))
      : hours.map((h) => {
          const n = live.filter((a) => a.start.startsWith(h.day)).length;
          const f = p.free.filter((s) => isoLocal(s.start) === h.day).length;
          return { key: h.day, title: fmtWeekday(new Date(`${h.day}T00:00:00`)), sub: h.open ? `${n} booked · ${f} free` : (h.why ?? 'Closed'), room: false, action: 'Open the day', onClick: () => p.onDay(h.day) };
        });

  return (
    <div className="cx-cal" style={{ '--cx-cal-cols': headers.length } as React.CSSProperties}>
      <div className="cx-cal__head">
        <span className="cx-cal__corner" />
        {headers.map((h) =>
          h.onClick ? (
            <button key={h.key} type="button" className={`cx-cal__colhead is-button ${h.key === isoLocal(p.now) ? 'is-today' : ''}`} onClick={h.onClick} aria-label={p.mode === 'day' ? `${h.title}. ${h.action}` : `${h.title}, ${h.sub}. ${h.action}`}>
              <span className="cx-cal__colname">{h.title}</span>
              <span className="cx-cal__colsub cx-num">{h.sub}</span>
            </button>
          ) : (
            <div key={h.key} className="cx-cal__colhead">
              <span className="cx-cal__colname">{h.title}</span>
              {h.sub && <span className="cx-cal__colsub">{h.sub}</span>}
              {h.room && (
                <SettingsLink to="rota-setup" className="cx-cal__colsub">
                  Room hours <Icon name="arrow-right" size={11} />
                </SettingsLink>
              )}
            </div>
          ),
        )}
      </div>
      {p.mode === 'week' && (
        <div className="cx-cal__lanekey">
          <span>Initials on a booking show the clinician:</span>
          {p.columns.map((c) => (
            <span key={c.id} className="cx-num">
              <strong>{c.kind === 'unassigned' ? '?' : initials(c.name)}</strong> {c.name}
            </span>
          ))}
        </div>
      )}

      <div className="cx-cal__body">
        <div className="cx-cal__gutter" style={{ height }}>
          {marks.map((m) => (
            <span key={m} className="cx-cal__hour cx-num" style={{ top: y(m) }}>
              {hm(m)}
            </span>
          ))}
        </div>

        {p.mode === 'day'
          ? p.columns.map((c) => <DayColumn key={c.id} c={c} day={p.days[0]} h={hours[0]} {...{ from, to, y, height, ticks, nowLine, live }} p={p} />)
          : hours.map((h) => <WeekColumn key={h.day} h={h} {...{ from, to, y, height, ticks, nowLine, live }} p={p} />)}
      </div>
    </div>
  );
}

type ColProps = {
  from: number;
  to: number;
  y: (m: number) => number;
  height: number;
  ticks: number[];
  nowLine: number | null;
  live: Appointment[];
  p: Props;
};

/** Outside opening hours: shaded, says Closed, and links to Opening hours. */
function Closed({ a, b, y, why }: { a: number; b: number; y: (m: number) => number; why: string }) {
  if (b <= a) return null;
  const tall = (b - a) * PX >= 44;
  return (
    <div className="cx-cal__closed" style={{ top: y(a), height: (b - a) * PX }}>
      {tall && (
        <span className="cx-cal__why">
          {why}
          <SettingsLink to="opening-hours" className="cx-cal__whylink">
            Opening hours <Icon name="arrow-right" size={11} />
          </SettingsLink>
        </span>
      )}
    </div>
  );
}

function NoRota({ a, b, y, label, onRota }: { a: number; b: number; y: (m: number) => number; label: string; onRota: () => void }) {
  const tall = (b - a) * PX >= 44;
  return (
    <div className="cx-cal__norota" style={{ top: y(a), height: (b - a) * PX }}>
      {tall && (
        <span className="cx-cal__why">
          {label}
          <button type="button" className="cx-link cx-cal__whylink" onClick={onRota}>
            Rota
          </button>
        </span>
      )}
    </div>
  );
}

function Lines({ ticks, y, height }: { ticks: number[]; y: (m: number) => number; height: number }) {
  return (
    <>
      {ticks.map((m) => (
        <span key={m} className={`cx-cal__line ${m % 60 === 0 ? 'is-hour' : ''}`} style={{ top: y(m) }} />
      ))}
      <span className="cx-cal__line is-hour" style={{ top: height - 1 }} />
    </>
  );
}

function DayColumn({ c, day, h, from, to, y, height, ticks, nowLine, live, p }: ColProps & { c: Column; day: string; h: ReturnType<typeof hoursOn> & { day: string } }) {
  const mine = live.filter((a) => a.start.startsWith(day) && (c.kind === 'unassigned' ? !a.clinician : c.kind === 'room' ? a.room?.id === c.id : a.clinician?.id === c.id));
  const placed = lanes(mine);
  const shifts = p.shifts.filter((s) => s.personId === c.id && s.date === day).map((s) => [minutesOf(s.start), minutesOf(s.end)] as Range);
  const shut = closedParts(h, from, to);
  const away = p.away.filter((b) => b.personId === c.id && b.start.startsWith(day));
  const free = p.free.filter((s) => s.personId === c.id && isoLocal(s.start) === day);

  return (
    <div className={`cx-cal__col ${c.kind === 'unassigned' ? 'is-unassigned' : ''}`} style={{ height }} role="group" aria-label={`${c.name}, ${fmtWeekday(new Date(`${day}T00:00:00`))}`}>
      <Lines ticks={ticks} y={y} height={height} />
      {!h.open ? (
        <Closed a={from} b={to} y={y} why={h.why ?? 'Closed'} />
      ) : (
        <>
          {shut.map(([a, b]) => (
            <Closed key={a} a={a} b={b} y={y} why="Closed" />
          ))}
          {c.kind !== 'unassigned' && gaps(from, to, [...shifts, ...shut]).map(([a, b]) => <NoRota key={a} a={a} b={b} y={y} label={c.kind === 'room' ? 'Room not open' : 'Not on the rota'} onRota={p.onRota} />)}
        </>
      )}
      {away.map((b) => (
        <div key={b.id} className="cx-cal__away" style={{ top: y(mins(b.start)), height: (mins(b.end) - mins(b.start)) * PX }} title={`${b.label ?? REASON[b.reason]}${b.note ? `: ${b.note}` : ''}, ${b.start.slice(11, 16)} to ${b.end.slice(11, 16)}`}>
          <span>{b.label ?? REASON[b.reason]}</span>
        </div>
      ))}
      {free.map((s) => {
        const m = s.start.getHours() * 60 + s.start.getMinutes();
        return (
          <a
            key={m}
            className={`cx-cal__free ${p.highlightFree ? 'is-on' : ''}`}
            style={{ top: y(m) + 1, height: p.slot * PX - 2 }}
            href={conxBookingUrl({ start: `${day}T${hm(m)}`, clinicianId: c.id })}
            target="_blank"
            rel="noreferrer"
            aria-label={`Free at ${hm(m)} with ${c.name}. Book in ConX, opens in a new tab`}
          >
            <span>Free · Book</span>
            <Icon name="arrow-up-right-from-square" size={10} />
          </a>
        );
      })}
      {mine.map((a) => (
        <Booking key={a.id} a={a} y={y} lane={placed.get(a.id)!} href={p.hrefFor(a)} summary={p.summary} />
      ))}
      {nowLine !== null && nowLine >= from && nowLine <= to && <span className="cx-cal__now" style={{ top: y(nowLine) }} aria-hidden />}
    </div>
  );
}

function WeekColumn({ h, from, to, y, height, ticks, nowLine, live, p }: ColProps & { h: ReturnType<typeof hoursOn> & { day: string } }) {
  const day = h.day;
  const shut = closedParts(h, from, to);
  const onShift = p.shifts.filter((s) => s.date === day).map((s) => [minutesOf(s.start), minutesOf(s.end)] as Range);
  const mine = live.filter((a) => a.start.startsWith(day));
  const placed = lanes(mine);
  const tag = (a: Appointment) => {
    const c = p.columns.find((x) => (x.kind === 'unassigned' ? !a.clinician : x.kind === 'room' ? a.room?.id === x.id : a.clinician?.id === x.id));
    return !c || c.kind === 'unassigned' ? '?' : initials(c.name);
  };

  return (
    <div className={`cx-cal__col is-week ${day === isoLocal(p.now) ? 'is-today' : ''}`} style={{ height }} role="group" aria-label={fmtWeekday(new Date(`${day}T00:00:00`))}>
      <Lines ticks={ticks} y={y} height={height} />
      {!h.open ? (
        <Closed a={from} b={to} y={y} why={h.why ?? 'Closed'} />
      ) : (
        <>
          {shut.map(([a, b]) => (
            <Closed key={a} a={a} b={b} y={y} why="Closed" />
          ))}
          {gaps(from, to, [...onShift, ...shut]).map(([a, b]) => (
            <NoRota key={a} a={a} b={b} y={y} label="No one on the rota" onRota={p.onRota} />
          ))}
        </>
      )}
      {p.away
        .filter((b) => b.start.startsWith(day))
        .map((b) => {
          const i = p.columns.findIndex((c) => c.id === b.personId);
          if (i === -1) return null;
          return <div key={b.id} className="cx-cal__away is-thin" style={{ top: y(mins(b.start)), height: (mins(b.end) - mins(b.start)) * PX, left: `${i * 4}px`, width: '3px', right: 'auto' }} title={`${p.columns[i].name}: ${REASON[b.reason]}, ${b.start.slice(11, 16)} to ${b.end.slice(11, 16)}`} />;
        })}
      {mine.map((a) => (
        <Booking key={a.id} a={a} y={y} lane={placed.get(a.id)!} href={p.hrefFor(a)} summary={p.summary} compact tag={tag(a)} />
      ))}
      {nowLine !== null && day === isoLocal(p.now) && nowLine >= from && nowLine <= to && <span className="cx-cal__now" style={{ top: y(nowLine) }} aria-hidden />}
    </div>
  );
}

function Booking({ a, y, lane, href, summary, compact = false, tag }: { summary: Props['summary']; a: Appointment; y: (m: number) => number; lane: { lane: number; of: number }; href: { pathname: string; search: string }; compact?: boolean; tag?: string }) {
  const top = y(mins(a.start));
  const h = a.lengthMins * PX - 2;
  const due = a.payment.balanceGbp > 0 && a.payment.method !== 'nhs' && a.status !== 'did-not-attend';
  const who = a.clinician?.name ?? 'no clinician yet';
  const label = `${a.start.slice(11, 16)}, ${a.patient.name}, ${a.service.name}, ${KIND[a.type].label.toLowerCase()}, ${STATUS[a.status].label.toLowerCase()}, ${who}${due ? `, ${formatMoney(a.payment.balanceGbp)} to pay` : ''}`;
  return (
    <HoverCard content={summary(a)} label={`${a.patient.name}, ${a.start.slice(11, 16)}`} placement="end" alignment="start" delay={300} focusTrigger="always" touchTrigger="tap">
    <Link
      to={href}
      className={`cx-cal__booking is-${a.status} ${compact ? 'is-compact' : ''} ${h < 30 ? 'is-short' : ''}`}
      style={{ top: top + 1, height: h, left: `calc(${(lane.lane / lane.of) * 100}% + 2px)`, width: `calc(${100 / lane.of}% - 4px)` }}
      aria-label={label}
    >
      {compact ? (
        <span className="cx-cal__bline cx-num">
          <span className="cx-cal__btime">{a.start.slice(11, 16)}</span>
          <strong>{short(a.patient.name)}</strong>
          <span className="cx-cal__btag">{tag}</span>
          {due && <span className="cx-cal__due">£</span>}
        </span>
      ) : (
        <>
          <span className="cx-cal__bline">
            <Icon name={KIND[a.type].icon} size={11} />
            <strong>{short(a.patient.name)}</strong>
            <span className="cx-cal__bsvc">{a.service.name}</span>
            {due && (
              <span className="cx-cal__due" aria-hidden>
                £
              </span>
            )}
          </span>
          {h >= 30 && (
            <span className="cx-cal__bsub cx-num">
              {a.start.slice(11, 16)} · {a.lengthMins} min · {STATUS[a.status].label}
            </span>
          )}
        </>
      )}
    </Link>
    </HoverCard>
  );
}

/* Local dates: the mock's times have no zone, so they are read as local. */
const pad = (n: number) => String(n).padStart(2, '0');
function isoLocal(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function isoLocalTime(d: Date) {
  return `${isoLocal(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
