import { useState, type ReactNode } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import type { OpeningHours } from '../../types/contract';
import { REASON, fmtWeekday, hoursOn, hoursText, type Shift } from '../../lib/appointments';
import { SettingsLink } from '../ui/SettingsLink';
import type { Away } from './CalendarGrid';
import './calendar.css';

/*
 * RotaGrid (appointments-design.md, section 3): team members (or rooms) down the side, days
 * across, shifts as blocks with their times. Closed days are shaded and say why.
 */

export type RotaRow = { id: string; name: string; role: string; badge?: ReactNode };

type Props = {
  rows: RotaRow[];
  days: string[];
  shifts: Shift[];
  away: Away[];
  oh: OpeningHours | null;
  /** Bookings per person per day, so a shift shows how full it is. */
  booked: (personId: string, day: string) => number;
  /** Choose a name to add to their rota this week. */
  onPerson?: (personId: string) => void;
  /** Pharmacy led: clinicians needed that day, how many are on, and whether a change for that date set the number. */
  need?: (day: string) => { need: number; on: number; changed: boolean } | null;
  /** Click a day to change it for that day only (a popover). Locked days (past, closed) stay read only. */
  edit?: {
    locked: (day: string) => boolean;
    changed: (personId: string, day: string) => boolean;
    render: (personId: string, day: string, close: () => void) => ReactNode;
    label: (name: string, day: string) => string;
  };
};

export function RotaGrid({ rows, days, shifts, away, oh, booked, need, edit, onPerson }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const hours = days.map((d) => ({ day: d, ...hoursOn(d, oh) }));
  return (
    <div className="cx-rota" role="region" aria-label="Rota for the week" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Team member</th>
            {hours.map((h) => (
              <th key={h.day} scope="col">
                <span className="cx-rota__dayhead">
                  {fmtWeekday(new Date(`${h.day}T00:00:00`))}
                  <span className="cx-num">{h.open ? `Open ${hoursText(h)}` : (h.why ?? 'Closed')}</span>
                  {!h.open && <SettingsLink to="opening-hours">Opening hours</SettingsLink>}
                  {h.open &&
                    need &&
                    (() => {
                      const n = need(h.day);
                      if (!n) return <span className="cx-rota__need is-short">No clinicians set</span>;
                      return (
                        <span className={`cx-rota__need ${n.on < n.need ? 'is-short' : ''}`}>
                          {n.on < n.need ? `Needs ${n.need}, ${n.on} added` : `${n.need} needed`}
                          {n.changed ? ' · changed' : ''}
                        </span>
                      );
                    })()}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">
                <span className="cx-rota__person">
                  {onPerson ? (
                    <button type="button" className="cx-link cx-rota__name" aria-label={`${r.name}. Add a shift this week`} onClick={() => onPerson(r.id)}>
                      {r.name}
                    </button>
                  ) : (
                    <strong>{r.name}</strong>
                  )}
                  <span className="cx-rota__role">{r.role}</span>
                  {r.badge}
                </span>
              </th>
              {hours.map((h) => {
                const mine = shifts.filter((s) => s.personId === r.id && s.date === h.day).sort((x, y) => (x.start < y.start ? -1 : 1));
                if (!h.open)
                  return (
                    <td key={h.day} className="cx-rota__cell is-closed">
                      <span className="cx-rota__closed">Closed</span>
                    </td>
                  );
                const off = away.filter((b) => b.personId === r.id && b.start.startsWith(h.day));
                const n = booked(r.id, h.day);
                const changed = !!edit?.changed(r.id, h.day);
                const face = (
                  <>
                    {mine.length === 0 ? (
                      <span className="cx-rota__off" title="Not on the rota" aria-label="Not on the rota" />
                    ) : (
                      mine.map((s, i) => (
                        <span key={i} className="cx-rota__shift cx-num">
                          <strong>
                            {s.start} to {s.end}
                          </strong>
                          {off.map((b) => (
                            <span key={b.id} className="cx-rota__away">
                              {REASON[b.reason]} {b.start.slice(11, 16)} to {b.end.slice(11, 16)}
                            </span>
                          ))}
                        </span>
                      ))
                    )}
                    {changed && <span className="cx-roomweek__tag">Only this day</span>}
                    {mine.length > 0 && <span className="cx-rota__count cx-num">{n === 1 ? '1 booking' : `${n} bookings`}</span>}
                  </>
                );
                const key = `${r.id}|${h.day}`;
                if (!edit || edit.locked(h.day))
                  return (
                    <td key={h.day} className="cx-rota__cell">
                      {face}
                    </td>
                  );
                return (
                  <td key={h.day} className="cx-rota__cell">
                    <Popover
                      isOpen={open === key}
                      onOpenChange={(o) => setOpen(o ? key : null)}
                      role="dialog"
                      label={edit.label(r.name, h.day)}
                      width={380}
                      content={open === key ? edit.render(r.id, h.day, () => setOpen(null)) : null}
                    >
                      <button type="button" className={`cx-roomweek__cell cx-rota__editcell ${changed ? 'is-changed' : ''}`} aria-label={`${edit.label(r.name, h.day)}. Change this day`}>
                        {face}
                      </button>
                    </Popover>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
