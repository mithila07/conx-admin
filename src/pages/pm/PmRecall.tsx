import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '../../components/ui/Icon';
import { Basis } from '../../components/ui/Money';
import { LoadingRegion, Skeleton } from '../../components/ui/States';
import { recallActive } from '../../lib/addons';
import { formatCount, formatGbp, formatMoney, plural } from '../../lib/format';
import { openInvite } from '../../lib/inviteSheet';
import { goingOut, inToday, liveFor, thisWeek, totalMoney, waiting } from '../../lib/recall';
import type { Recall } from './recall/shared';

/* Recall on pharmacy manager Home (recall-v2-design.md 3). The numbers are worked out by the same
 * rules as the Recall pages, so they always agree. Home names no patient. */

/** What Recall brought in this week, the next send, and anything waiting for an OK. */
export function RecallThisWeek({ r }: { r: Recall }) {
  const navigate = useNavigate();
  if (!recallActive() || r.state === 'error' || r.state === 'empty') return null;
  const d = r.data;
  const m = totalMoney(d?.campaigns ?? [], thisWeek(r.now));
  const next = d ? goingOut(d).find((p) => p.automatic) : undefined;
  const asks = waiting(d).length;
  return (
    <section className="cx-card cx-rwk" aria-labelledby="cx-rwk-title">
      <div className="cx-rwk__head">
        <h2 className="cx-card__title" id="cx-rwk-title">Recall this week</h2>
        <Link to="/pm/recall" className="cx-link">See Recall <Icon name="arrow-right" size={12} /></Link>
      </div>
      {!d ? (
        <LoadingRegion label="Recall this week">
          <Skeleton width="50%" height={28} />
          <Skeleton width="70%" height={14} />
        </LoadingRegion>
      ) : (
        <>
          <p className="cx-rwk__money cx-num">
            <Basis basis="Patients who came in from an invite × each service’s price, Monday to today." label={`Brought in ${formatGbp(m.earnedGbp)}. How it was worked out`}>
              {formatGbp(m.earnedGbp)}
            </Basis>
            <span>brought in · cost {formatMoney(m.spentGbp)}</span>
          </p>
          <p className="cx-num">{formatCount(m.booked)} booked from {plural(m.sent, 'invite')}</p>
          {next && (
            <p className="cx-rwk__next cx-num">
              Next automatic send: {new Date(next.at).toLocaleDateString('en-GB', { weekday: 'short' })} {new Date(next.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · {next.campaign.name} · {plural(next.patients, 'patient')}
            </p>
          )}
          {asks > 0 && <Button label={`${plural(asks, 'invite')} waiting for your OK`} variant="secondary" size="sm" onClick={() => navigate('/pm/recall/invites?show=approval')} />}
        </>
      )}
    </section>
  );
}

/** Patients in today who can't get texts or emails: the moment to ask is at the counter. */
export function ContactsToFix({ r }: { r: Recall }) {
  const navigate = useNavigate();
  const n = inToday(r.data);
  if (!recallActive() || !n) return null;
  return (
    <section className="cx-card cx-fixc" aria-labelledby="cx-fixc-title">
      <div>
        <h2 className="cx-card__title" id="cx-fixc-title"><span className="cx-num">{n}</span> {n === 1 ? 'patient' : 'patients'} in today can’t get texts</h2>
        <p className="cx-card__subtitle">Missing a mobile, an email or a yes to offers. Ask them at the counter.</p>
      </div>
      <Button label="Fix today’s list" variant="secondary" size="sm" onClick={() => navigate('/pm/recall/contacts?show=today')} />
    </section>
  );
}

/** The three services with the most money that can be booked and nothing going out yet. */
export function PatientsToInvite({ r, loading, isEmpty }: { r: Recall; loading: boolean; isEmpty: boolean }) {
  const navigate = useNavigate();
  const on = recallActive();
  const rows = isEmpty ? [] : r.rows.filter((o) => o.offered && o.bookableGbp > 0 && !(on && liveFor(r.data?.campaigns ?? [], o.serviceId))).slice(0, 3);
  return (
    <section className="cx-card cx-recall" aria-labelledby="cx-recall-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-recall-title">Patients to invite</h2>
          <p className="cx-card__subtitle">Due now, with free slots to book. Most money first.</p>
        </div>
      </div>
      {loading ? (
        <LoadingRegion label="patients to invite">
          {[0, 1, 2].map((k) => <Skeleton key={k} height={52} />)}
        </LoadingRegion>
      ) : rows.length === 0 ? (
        <p className="cx-recall__none"><Icon name="check" size={14} /> No one is due right now. Patients appear here when a service is due again.</p>
      ) : (
        <ul className="cx-recall__list">
          {rows.map((o) => (
            <li key={o.serviceId} className="cx-recall__row">
              <span className="cx-recall__main">
                <span className="cx-recall__name">{o.name}</span>
                <span className="cx-recall__reason cx-num">{plural(o.canInvite, 'patient')} to invite · {plural(o.freeSlots.week, 'free slot')} this week</span>
              </span>
              {on ? (
                <Button label="Invite" aria-label={`Invite patients due ${o.name}`} variant="secondary" size="sm" onClick={() => openInvite({ service: o.serviceId })} />
              ) : (
                <Button label="See who" aria-label={`See who is due ${o.name}`} variant="secondary" size="sm" onClick={() => navigate('/pm/patients?view=due-back')} />
              )}
            </li>
          ))}
        </ul>
      )}
      <Link to="/pm/recall/due" className="cx-link cx-recall__all">{on ? 'See who’s due' : 'See what Recall does'} <Icon name="arrow-right" size={12} /></Link>
    </section>
  );
}
