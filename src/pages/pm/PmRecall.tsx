import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '../../components/ui/Icon';
import { Basis } from '../../components/ui/Money';
import { LoadingRegion, Skeleton } from '../../components/ui/States';
import { recallActive } from '../../lib/addons';
import { formatCount, formatGbp, formatMoney, plural } from '../../lib/format';
import { startCampaign } from '../../lib/campaignNav';
import { goingOut, inToday, liveFor, readinessWord, readyFor, totalMoney, waiting } from '../../lib/recall';
import { inSentence, periodWords } from '../../lib/period';
import { PDS_LAST_CHECKED } from '../../lib/pds';
import { fmtDateTime } from '../../lib/patients';
import type { Period } from '../../types/contract';
import type { Recall } from './recall/shared';

/* Campaigns on pharmacy manager Home. The numbers are worked out by the same
 * rules as the Campaigns pages, so they always agree. Home names no patient. */

/** What campaigns brought in for the page's period, the next send, and anything waiting for approval. */
export function RecallThisWeek({ r, period }: { r: Recall; period: Period }) {
  const navigate = useNavigate();
  if (!recallActive() || r.state === 'error' || r.state === 'empty') return null;
  const d = r.data;
  const m = totalMoney(d?.campaigns ?? [], period);
  const { thisLabel } = periodWords(period);
  const when = inSentence(thisLabel);
  const next = d ? goingOut(d).find((p) => p.automatic) : undefined;
  const asks = waiting(d);
  const held = asks.reduce((n, c) => n + (c.approval?.patients ?? 0), 0);
  const steps = [
    { label: 'sent', n: m.sent },
    { label: 'booked', n: m.booked },
    { label: 'attended', n: m.attended },
  ];
  return (
    <section className="cx-card cx-rwk" aria-labelledby="cx-rwk-title">
      <div className="cx-rwk__head">
        <div>
          <h2 className="cx-card__title" id="cx-rwk-title">
            {d && m.earnedGbp > 0 ? (
              <>
                Campaigns brought in{' '}
                <Basis basis={`Patients who attended after a campaign message × each service’s price, ${when}.`} label={`${formatGbp(m.earnedGbp)}. How it was worked out`}>{formatGbp(m.earnedGbp)}</Basis>{' '}
                {when}
              </>
            ) : (
              `Campaigns ${when}`
            )}
          </h2>
          {d && <p className="cx-card__subtitle cx-num">{thisLabel}, for {formatMoney(m.spentGbp)} in messages</p>}
        </div>
        <Link to="/pm/campaigns" className="cx-link">See campaigns <Icon name="arrow-right" size={12} /></Link>
      </div>
      {!d ? (
        <LoadingRegion label="Campaigns this week">
          <Skeleton width="50%" height={28} />
          <Skeleton width="70%" height={14} />
        </LoadingRegion>
      ) : (
        <>
          <ol className="cx-rwk__steps" aria-label={`From message to visit, ${when}`}>
            {steps.map((s) => (
              <li key={s.label}>
                <strong className="cx-num">{formatCount(s.n)}</strong>
                <span>{s.label}</span>
                <span className="cx-rwk__bar" aria-hidden="true"><span style={{ width: `${m.sent ? Math.max((s.n / m.sent) * 100, s.n ? 3 : 0) : 0}%` }} /></span>
              </li>
            ))}
          </ol>
          {asks.length > 0 && (
            <div className="cx-rwk__ask">
              <p>
                <strong className="cx-num">{plural(held, 'patient')} won’t hear from you until you approve</strong>
                <span className="cx-num">{asks.length === 1 ? '1 campaign is' : `${asks.length} campaigns are`} waiting for approval. Nothing goes out until then.</span>
              </p>
              <Button label={asks.length === 1 ? 'Review and send' : 'Review them'} variant="primary" size="sm" onClick={() => navigate('/pm/campaigns/all?show=approval')} />
            </div>
          )}
          {next && (
            <p className="cx-rwk__next cx-num">
              <Icon name="clock" size={12} /> Next automatic send: {new Date(next.at).toLocaleDateString('en-GB', { weekday: 'short' })} {new Date(next.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}, {next.campaign.name}, {plural(next.patients, 'patient')}
            </p>
          )}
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
      <span className="cx-fixc__icon" aria-hidden="true"><Icon name="triangle-warning" size={18} /></span>
      <div className="cx-fixc__text">
        <h2 className="cx-card__title" id="cx-fixc-title"><span className="cx-num">{n}</span> {n === 1 ? 'patient' : 'patients'} in today can’t get your messages</h2>
        <p className="cx-card__subtitle">They’re missing a mobile, an email or a yes to offers. Ask at the counter before they leave.</p>
        <p className="cx-fixc__checked cx-num">Patient details last checked with NHS {fmtDateTime(PDS_LAST_CHECKED)}</p>
      </div>
      <Button label="Fix today’s list" variant="primary" onClick={() => navigate('/pm/patients/contacts?show=today')} />
    </section>
  );
}

/** The three services with the most money that can be booked and nothing going out yet. */
export function PatientsToInvite({ r, loading, isEmpty }: { r: Recall; loading: boolean; isEmpty: boolean }) {
  const navigate = useNavigate();
  const on = recallActive();
  const rows = isEmpty ? [] : r.rows.filter((o) => o.offered && o.bookableGbp > 0 && !(on && liveFor(r.data?.campaigns ?? [], o.serviceId))).slice(0, 3);
  const people = rows.reduce((n, o) => n + o.canInvite, 0);
  // What this week's available appointments are worth if patients take them. Never "lost": it isn't gone yet
  const atStake = (o: (typeof rows)[number]) => Math.min(o.canInvite, o.freeSlots.week) * o.price;
  const most = Math.max(...rows.map(atStake), 1);
  return (
    <section className="cx-card cx-recall" aria-labelledby="cx-recall-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-recall-title">
            {!loading && rows.length > 0 ? <><span className="cx-num">{formatCount(people)}</span> eligible patients, and no campaign is going out</> : 'Eligible patients'}
          </h2>
          <p className="cx-card__subtitle">What you could miss this week if nobody books these appointments.</p>
        </div>
      </div>
      {loading ? (
        <LoadingRegion label="eligible patients">
          {[0, 1, 2].map((k) => <Skeleton key={k} height={52} />)}
        </LoadingRegion>
      ) : rows.length === 0 ? (
        <p className="cx-recall__none"><Icon name="check" size={14} /> No one is eligible right now. Patients appear here when they meet a service’s criteria.</p>
      ) : (
        <ul className="cx-recall__list">
          {rows.map((o, i) => (
            <li key={o.serviceId} className={`cx-recall__row ${i === 0 ? 'is-top' : ''}`}>
              <span className="cx-recall__main">
                <span className="cx-recall__name">{o.name}</span>
                <span className="cx-recall__reason cx-num">{readinessWord(o.canInvite)}, {plural(o.freeSlots.week, 'available appointment')}</span>
                {atStake(o) > 0 && <span className="cx-recall__bar" aria-hidden="true"><span style={{ width: `${(atStake(o) / most) * 100}%` }} /></span>}
              </span>
              {atStake(o) > 0 && (
                <span className="cx-recall__value">
                  <span className="cx-recall__floor">up to</span>
                  <Basis
                    className="cx-recall__gbp cx-num"
                    basis={`${Math.min(o.canInvite, o.freeSlots.week)} available appointments this week × your price of ${formatMoney(o.price)}, if every one is booked. Not every patient will book.`}
                    label={`Up to ${formatGbp(atStake(o))} you could miss. How it was worked out`}
                  >
                    {formatGbp(atStake(o))}
                  </Basis>
                </span>
              )}
              {on ? (
                <Button label="New campaign" aria-label={`New campaign to patients ${readyFor(o.name)}`} variant={i === 0 ? 'primary' : 'secondary'} size="sm" onClick={() => startCampaign({ service: o.serviceId })} />
              ) : (
                <Button label="See who" aria-label={`See who is ${readyFor(o.name)}`} variant="secondary" size="sm" onClick={() => navigate('/pm/patients?view=due-back')} />
              )}
            </li>
          ))}
        </ul>
      )}
      <Link to="/pm/campaigns/audiences" className="cx-link cx-recall__all">{on ? 'See all audiences' : 'See what Campaigns does'} <Icon name="arrow-right" size={12} /></Link>
    </section>
  );
}
