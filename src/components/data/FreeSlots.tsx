import { Button } from '@astryxdesign/core/Button';
import { motion, useReducedMotion } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import type { FreeSlots as FreeSlotsData, LoadState } from '../../types/contract';
import { formatGbp } from '../../lib/format';
import { fillInvite, freeSlotsValue } from '../../lib/freeSlots';
import { AUTO_AT, readyFor } from '../../lib/recall';
import { openInvite } from '../../lib/inviteSheet';
import { fade, springFill } from '../../lib/motion';
import { Basis } from '../ui/Money';
import { ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import './freeslots.css';

const dayName = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const dayNum = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const at = (iso: string) => new Date(`${iso}T12:00:00`);

type Props = {
  data?: FreeSlotsData;
  state?: LoadState | 'error';
  /** Recall add-on in use: the fill button opens an invite; otherwise it goes to Patients › Due back. */
  recallOn: boolean;
  /** Recall fills quiet times on its own, so there is nothing to press. */
  autoFill?: boolean;
  onRetry?: () => void;
};

/**
 * Home: appointments not booked yet in the next 7 days (home-free-slots.md §3). Headline, seven day
 * bars, the quietest window with who could fill it, and how the £ was worked out. Nothing else.
 */
export function FreeSlots({ data, state = 'ready', recallOn, autoFill = false, onRetry }: Props) {
  const reduce = useReducedMotion();
  const navigate = useNavigate();

  if (state === 'error') {
    return (
      <section className="cx-card cx-free" id="free-slots">
        <ErrorView what="available appointments" onRetry={onRetry} />
      </section>
    );
  }
  if (state === 'loading' || !data) {
    return (
      <section className="cx-card cx-free" id="free-slots">
        <LoadingRegion label="Available appointments">
          <Skeleton width="45%" height={22} />
          <div className="cx-free__days">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} height={120} />
            ))}
          </div>
        </LoadingRegion>
      </section>
    );
  }

  if (!data.rotaSet) {
    return (
      <section className="cx-card cx-free" id="free-slots" aria-labelledby="cx-free-title">
        <h2 className="cx-card__title" id="cx-free-title">
          Add your rota to see available appointments
        </h2>
        <Button variant="secondary" size="sm" label="Open rota" onClick={() => navigate('/pm/appointments?view=rota')} />
      </section>
    );
  }

  const { free, about } = freeSlotsValue(data);
  const few = free < 5;
  // The 2 quietest open days: the most free slots
  const quiet = new Set(
    [...data.days]
      .filter((d) => !d.closed && d.free > 0)
      .sort((a, b) => b.free - a.free)
      .slice(0, 2)
      .map((d) => d.date),
  );
  const basis = `About: available appointments × what a booked appointment earned you on average over the last 4 weeks (£${data.avgPerSlotGbp.toFixed(2)}). Not every appointment will fill. Use it to see where the gaps are.`;

  return (
    <section className="cx-card cx-free" id="free-slots" aria-labelledby="cx-free-title">
      <div className="cx-free__head">
        <h2 className="cx-card__title" id="cx-free-title">
          {few ? (
            <>Nearly fully booked: only {free} {free === 1 ? 'appointment' : 'appointments'} left in the next 7 days</>
          ) : (
            <>
              {free} available appointments: about{' '}
              <Basis basis={basis} label={`About ${formatGbp(about)} you could miss. How it was worked out`}>
                {formatGbp(about)}
              </Basis>{' '}
              you'll miss if nobody books them
            </>
          )}
        </h2>
        <p className="cx-card__subtitle">
          Next 7 days · {data.free48h} will go unused in the next 48 hours unless someone books
        </p>
      </div>

      <ol className="cx-free__days" aria-label="Available appointments by day, starting today">
        {data.days.map((d, i) => {
          const name = i === 0 ? 'Today' : dayName.format(at(d.date));
          const date = dayNum.format(at(d.date));
          const total = d.booked + d.free;
          const inner = (
            <>
              <span className="cx-free__name">
                {name} <span className="cx-num">{date}</span>
              </span>
              {d.closed ? (
                <>
                  <span className="cx-free__big is-closed">Closed</span>
                  <span className="cx-free__sub">{d.closed !== 'Closed' ? d.closed : ' '}</span>
                </>
              ) : (
                <>
                  <span className="cx-free__big cx-num">{d.free === 0 ? 'Full' : d.free}</span>
                  <span className="cx-free__sub">{d.free === 0 ? `${d.booked} booked` : `available of ${total}`}</span>
                  <span className="cx-free__track" aria-hidden="true">
                    <motion.span
                      className="cx-free__booked"
                      initial={{ width: reduce ? `${(d.booked / Math.max(1, total)) * 100}%` : 0 }}
                      animate={{ width: `${(d.booked / Math.max(1, total)) * 100}%` }}
                      transition={reduce ? fade : { ...springFill, delay: 0.15 + i * 0.04 }}
                    />
                  </span>
                </>
              )}
              {d.noNames && <span className="cx-free__tag">No names yet</span>}
            </>
          );
          const cls = `cx-free__day${d.closed ? ' is-closed' : ''}${quiet.has(d.date) ? ' is-quiet' : ''}`;
          return (
            <li key={d.date} className={cls}>
              {d.closed ? (
                <div className="cx-free__daybody" aria-label={`${name} ${date}: ${d.closed}`}>
                  {inner}
                </div>
              ) : (
                <Link
                  to={`/pm/appointments?view=calendar&cal=day&date=${d.date}&free=1`}
                  className="cx-free__daybody"
                  aria-label={`${name} ${date}: ${d.free} available of ${total}${quiet.has(d.date) ? ', one of the quietest days' : ''}${d.noNames ? ', no names on the rota yet' : ''}. Open in the calendar`}
                >
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ol>

      {!few && data.quietest && (
        <div className="cx-free__fill">
          <p>
            <strong>{data.quietest.label} is wide open.</strong> <span className="cx-num">{data.quietest.free}</span> available appointments ·{' '}
            {data.fill ? (
              <>
                <span className="cx-num">{data.fill.due}</span> patients are {readyFor(data.fill.kind, data.fill.service)} and haven't booked
              </>
            ) : (
              'Nobody to invite right now'
            )}
          </p>
          {data.fill ? (
            recallOn && autoFill ? (
              <span>Recall will invite them at the next {AUTO_AT} send</span>
            ) : recallOn ? (
              <Button variant="secondary" size="sm" label="SMS them these times" onClick={() => openInvite(fillInvite(data)!)} />
            ) : (
              <Button variant="secondary" size="sm" label="See who to invite" onClick={() => navigate('/pm/patients?view=due-back')} />
            )
          ) : (
            <Button variant="secondary" size="sm" label="Open these times to walk-ins" onClick={() => navigate(`/pm/appointments?view=calendar&cal=day&date=${data.quietest!.dates[0]}&free=1`)} />
          )}
        </div>
      )}
    </section>
  );
}
