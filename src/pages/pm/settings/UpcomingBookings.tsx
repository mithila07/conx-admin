import { Link } from 'react-router-dom';
import type { Appointment } from '../../../types/contract';
import { fmtDateTime } from '../../../lib/patients';
import { kindLabel } from '../../../lib/services';

const SHOWN = 5;

/**
 * The bookings a change would affect, listed before it's confirmed (services-design.md: stopping a
 * service with upcoming bookings lists them first). They stay in the calendar either way.
 */
export function UpcomingBookings({ serviceId, bookings }: { serviceId: string; bookings: Appointment[] }) {
  if (bookings.length === 0) return null;
  const more = bookings.length - SHOWN;
  return (
    <div className="cx-upb">
      <ul className="cx-upb__list">
        {bookings.slice(0, SHOWN).map((a) => (
          <li key={a.id} className="cx-upb__row">
            <span className="cx-num cx-upb__when">{fmtDateTime(a.start)}</span>
            <span className="cx-upb__who">{a.patient.name}</span>
            <span className="cx-upb__meta">
              {kindLabel(a.type)}
              {a.clinician ? ` · ${a.clinician.name}` : ''}
            </span>
          </li>
        ))}
      </ul>
      <Link to={`/pm/appointments?view=list&service=${encodeURIComponent(serviceId)}`} className="cx-link cx-upb__all">
        {more > 0 ? `See all ${bookings.length} in Appointments` : 'See them in Appointments'}
      </Link>
    </div>
  );
}
