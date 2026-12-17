import type { ReactNode } from 'react';
import type { OpeningHours } from '../../types/contract';
import { REASON, fmtWeekday, hoursOn, type Shift } from '../../lib/appointments';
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
};

export function RotaGrid({ rows, days, shifts, away, oh, booked }: Props) {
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
                  <span className="cx-num">{h.open ? `Open ${h.start} to ${h.end}` : (h.why ?? 'Closed')}</span>
                  {!h.open && <SettingsLink to="opening-hours">Opening hours</SettingsLink>}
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
                  <strong>{r.name}</strong>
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
                return (
                  <td key={h.day} className="cx-rota__cell">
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
                    {mine.length > 0 && <span className="cx-rota__count cx-num">{n === 1 ? '1 booking' : `${n} bookings`}</span>}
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
