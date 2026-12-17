import { Button } from '@astryxdesign/core/Button';
import { Link } from 'react-router-dom';
import { inSentence } from '../../lib/period';
import { motion, useReducedMotion } from 'motion/react';
import type { PatientSource, PmHome, PmProductState } from '../../types/contract';
import { Icon } from '../../components/ui/Icon';
import { Basis } from '../../components/ui/Money';
import { LoadingRegion, Skeleton } from '../../components/ui/States';
import { formatGbp } from '../../lib/format';
import { fade, springFast, springFill, STAGGER } from '../../lib/motion';

/* Patients, follow-ups and team goals on pharmacy manager Home (added 7 Dec 2026).
 * Home shows counts and £ only. Patient names live in the lists these cards link to. */

const SOURCE: Record<PatientSource, { label: string; icon: string }> = {
  pmr: { label: 'PMR system', icon: 'database' },
  'repeat-prescription': { label: 'Repeat prescription', icon: 'prescription' },
  'walk-in': { label: 'Walk-in', icon: 'walking' },
  'gp-referral': { label: 'GP referral', icon: 'user-md' },
  'nhs-111': { label: 'NHS 111', icon: 'phone-call' },
  'online-booking': { label: 'Online booking', icon: 'globe' },
};

const people = (n: number) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'patient' : 'patients'}`;

/* ---------------- Patients ---------------- */

export function Patients({ loading, patients, periodLabel }: { loading: boolean; patients?: PmHome['patients']; periodLabel: string }) {
  const reduce = useReducedMotion();
  const when = inSentence(periodLabel);
  const total = patients ? patients.newCount + patients.returningCount : 0;

  if (loading || !patients) {
    return (
      <section className="cx-card cx-patients">
        <LoadingRegion label="patients">
          <Skeleton width="70%" height={16} />
          <Skeleton height={56} />
          {[0, 1, 2, 3].map((k) => (
            <Skeleton key={k} height={28} />
          ))}
        </LoadingRegion>
      </section>
    );
  }

  if (total === 0) {
    return (
      <section className="cx-card cx-patients" aria-labelledby="cx-patients-title">
        <div className="cx-card__header">
          <div>
            <h2 className="cx-card__title" id="cx-patients-title">
              Patients
            </h2>
            <p className="cx-card__subtitle">New and returning patients, and where they came from, appear here after the first saved consultation.</p>
          </div>
        </div>
      </section>
    );
  }

  const newShare = (patients.newCount / total) * 100;
  const side = (avg: number) => (newShare - avg > 0.5 ? 'more' : newShare - avg < -0.5 ? 'fewer' : 'same');
  const g = side(patients.groupNewShare);
  const n = side(patients.nationalNewShare);
  const word = { more: 'More new patients than', fewer: 'Fewer new patients than', same: 'The same share of new patients as' };
  const verdict =
    g === n
      ? `${word[g]} your group and the national average`
      : `${word[g]} your group; ${word[n].toLowerCase()} the national average`;
  const diff = (now: number, before: number | null) =>
    before === null ? null : now === before ? `same as ${patients.compareLabel}` : `${Math.abs(now - before)} ${now > before ? 'more' : 'fewer'} than ${patients.compareLabel}`;
  const sources = [...patients.sources].sort((a, b) => b.patients - a.patients);
  const top = sources[0];
  const max = Math.max(1, top?.patients ?? 1);
  const split = [
    { key: 'new', label: 'New', icon: 'user-add', count: patients.newCount, before: patients.compareNewCount },
    { key: 'returning', label: 'Returning', icon: 'refresh', count: patients.returningCount, before: patients.compareReturningCount },
  ];

  return (
    <section className="cx-card cx-patients" aria-labelledby="cx-patients-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-patients-title">
            {patients.newCount} new and {patients.returningCount} returning {total === 1 ? 'patient' : 'patients'} {when}
          </h2>
          <p className="cx-card__subtitle">Patients with a saved consultation, {when}, and where they came from.</p>
        </div>
      </div>

      <ul className="cx-patients__split">
        {split.map((s) => (
          <li key={s.key} className={`cx-patients__kind is-${s.key}`}>
            <span className="cx-patients__dot" aria-hidden="true" />
            <span className="cx-patients__kind-label">{s.label}</span>
            <strong className="cx-num">{s.count}</strong>
            {diff(s.count, s.before) && <span className="cx-patients__diff">{diff(s.count, s.before)}</span>}
          </li>
        ))}
      </ul>
      <div className="cx-patients__bar" role="img" aria-label={`${Math.round(newShare)}% of patients were new, ${100 - Math.round(newShare)}% were returning.`}>
        <motion.span
          className="cx-patients__bar-new"
          initial={{ width: reduce ? `${newShare}%` : '0%' }}
          animate={{ width: `${newShare}%` }}
          transition={reduce ? fade : { ...springFill, delay: 0.2 }}
        />
      </div>
      <p className={`cx-patients__verdict ${g === 'more' && n === 'more' ? 'is-better' : ''}`}>
        <Icon name={g === 'more' && n === 'more' ? 'check' : 'minus-small'} size={12} />
        <Basis
          basis={`${Math.round(newShare)}% of patients here were new. Your group averages ${Math.round(patients.groupNewShare)}% and all ConX pharmacies average ${Math.round(patients.nationalNewShare)}%. Averages only.`}
          label={`${verdict}. How it was worked out`}
        >
          {verdict}
        </Basis>
      </p>

      <h3 className="cx-patients__sub">Where they came from</h3>
      <ul className="cx-patients__sources">
        {sources.map((s, k) => {
          const meta = SOURCE[s.source];
          return (
            <li key={s.source} className={`cx-source ${s.patients === 0 ? 'is-none' : ''}`}>
              <span className="cx-source__icon" aria-hidden="true">
                <Icon name={meta.icon} size={13} />
              </span>
              <span className="cx-source__name">{meta.label}</span>
              <span className="cx-source__count cx-num">{s.patients === 0 ? 'None yet' : people(s.patients)}</span>
              <span className="cx-source__track" aria-hidden="true">
                <motion.span
                  className="cx-source__fill"
                  initial={{ scaleX: reduce ? s.patients / max : 0 }}
                  animate={{ scaleX: s.patients / max }}
                  transition={reduce ? fade : { ...springFill, delay: 0.25 + k * STAGGER }}
                />
              </span>
              <Basis
                basis={`Saved consultations for patients who came through ${meta.label} × your prices, ${when}.`}
                className="cx-source__gbp"
                label={`${meta.label}: ${formatGbp(s.incomeGbp)}. How it was worked out`}
              >
                {formatGbp(s.incomeGbp)}
              </Basis>
            </li>
          );
        })}
      </ul>
      <Link to="/pm/patients" className="cx-link cx-patients__more">
        See all patients <Icon name="arrow-right" size={12} />
      </Link>
    </section>
  );
}

/* ---------------- Recall: patients due a follow-up ---------------- */

const RECALL_NOTE: Record<PmProductState, string> = {
  'in-use': 'Recall can text, WhatsApp and email these patients for you. Phone anyone who has not booked.',
  requested: 'You have asked for Recall, which texts and emails these patients for you. Until it is on, contact them from each list.',
  'not-in-use': 'Recall can text and email these patients for you.',
};

export function RecallDue({ loading, items, product }: { loading: boolean; items: PmHome['recall']; product?: PmProductState }) {
  const reduce = useReducedMotion();
  const sorted = [...items].sort((a, b) => b.valueGbp - a.valueGbp);
  const due = sorted.reduce((n, r) => n + r.due, 0);
  const total = sorted.reduce((n, r) => n + r.valueGbp, 0);

  return (
    <section className="cx-card cx-recall" aria-labelledby="cx-recall-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-recall-title">
            {loading || sorted.length === 0 ? 'Patients to contact' : `${people(due)} to contact, worth at least ${formatGbp(total)}`}
          </h2>
          <p className="cx-card__subtitle">Patients due a follow-up now. Biggest £ first; each opens the list of who to contact. A minimum, never a promise.</p>
        </div>
      </div>

      {loading ? (
        <LoadingRegion label="patients to contact">
          {[0, 1, 2, 3].map((k) => (
            <Skeleton key={k} height={44} />
          ))}
        </LoadingRegion>
      ) : sorted.length === 0 ? (
        <p className="cx-recall__none">
          <Icon name="check" size={14} /> No one is due a follow-up. Patients appear here when a review, recheck or repeat service falls due.
        </p>
      ) : (
        <ul className="cx-recall__list">
          {sorted.map((r, k) => (
            <motion.li
              key={r.id}
              className="cx-recall__row"
              initial={{ opacity: 0, y: reduce ? 0 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reduce ? fade : { ...springFill, delay: 0.1 + k * STAGGER }}
            >
              <span className="cx-recall__count cx-num" aria-hidden="true">
                {r.due.toLocaleString('en-GB')}
              </span>
              <span className="cx-recall__main">
                <span className="cx-recall__name">
                  <span className="cx-visually-hidden">{people(r.due)}: </span>
                  {r.service}
                </span>
                <span className="cx-recall__reason">{r.reason}</span>
              </span>
              <span className="cx-recall__value">
                <span className="cx-recall__floor">at least</span>
                <Basis basis={r.basis} className="cx-recall__gbp" label={`${r.service}: at least ${formatGbp(r.valueGbp)}. How it was worked out`}>
                  {formatGbp(r.valueGbp)}
                </Basis>
              </span>
              {product === 'in-use' && r.serviceId ? (
                <span className="cx-recall__actions">
                  <Link to={`/pm/recall/campaigns/new?service=${r.serviceId}`} className="cx-link cx-recall__action">
                    Invite <Icon name="paper-plane" size={12} />
                  </Link>
                  <Link to={r.href} className="cx-link cx-recall__who">
                    See who
                  </Link>
                </span>
              ) : (
                <Link to={r.href} className="cx-link cx-recall__action">
                  See who <Icon name="arrow-right" size={12} />
                </Link>
              )}
            </motion.li>
          ))}
        </ul>
      )}
      {!loading && sorted.length > 0 && product && (
        <p className="cx-recall__note">
          <Icon name="bell-ring" size={14} />
          <span>
            {RECALL_NOTE[product]}{' '}
            {product === 'not-in-use' && (
              <Link to="/pm/recall" className="cx-link">
                See what Recall would bring in
              </Link>
            )}
          </span>
        </p>
      )}
    </section>
  );
}

/* ---------------- Team goals ---------------- */

const initials = (name: string) =>
  name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');

export function TeamGoals({ loading, goals, periodLabel }: { loading: boolean; goals: PmHome['teamGoals']; periodLabel: string }) {
  const reduce = useReducedMotion();
  const met = goals.filter((g) => g.doneGbp >= g.targetGbp).length;

  return (
    <section className="cx-card cx-team" aria-labelledby="cx-team-title">
      <div className="cx-card__header">
        <div>
          <h2 className="cx-card__title" id="cx-team-title">
            {loading || goals.length === 0 ? 'Team goals' : `${met} of ${goals.length} team goals met ${inSentence(periodLabel)}`}
          </h2>
          <p className="cx-card__subtitle">One goal in pounds for each team member, with the reward you chose. Resets Monday.</p>
        </div>
        {!loading && goals.length > 0 && <Button label="Set team goals" variant="secondary" href="/pm/team/goals" />}
      </div>

      {loading ? (
        <LoadingRegion label="team goals">
          {[0, 1, 2].map((k) => (
            <Skeleton key={k} height={48} />
          ))}
        </LoadingRegion>
      ) : goals.length === 0 ? (
        <div className="cx-team__empty">
          <p>Give each team member one goal in pounds for the week and choose a reward. Their progress shows here.</p>
          <Button label="Set team goals" variant="secondary" href="/pm/team/goals" />
        </div>
      ) : (
        <ul className="cx-team__list">
          {goals.map((g, k) => {
            const pct = Math.min(1, g.targetGbp ? g.doneGbp / g.targetGbp : 0);
            const done = g.doneGbp >= g.targetGbp;
            return (
              <li key={g.id} className={`cx-member ${done ? 'is-done' : ''}`}>
                <span className="cx-member__avatar" aria-hidden="true">
                  {initials(g.user)}
                </span>
                <span className="cx-member__who">
                  <span className="cx-member__name">{g.user}</span>
                  <span className="cx-member__role">{g.role}</span>
                </span>
                <span className="cx-member__goal">
                  <span className="cx-member__label">{g.label}</span>
                  <span className="cx-goal__track" role="progressbar" aria-label={`${g.user}: ${g.label}`} aria-valuemin={0} aria-valuemax={g.targetGbp} aria-valuenow={g.doneGbp}>
                    <motion.span
                      className="cx-goal__fill"
                      initial={{ scaleX: reduce ? pct : 0 }}
                      animate={{ scaleX: pct }}
                      transition={reduce ? { duration: 0 } : { ...springFill, delay: 0.2 + k * STAGGER * 2 }}
                    />
                  </span>
                </span>
                <Basis basis={g.basis} className="cx-member__gbp" label={`${g.user}: ${formatGbp(g.doneGbp)} of ${formatGbp(g.targetGbp)}. How it was worked out`}>
                  {formatGbp(g.doneGbp)} of {formatGbp(g.targetGbp)}
                </Basis>
                {done ? (
                  <motion.span
                    className="cx-member__reward is-earned"
                    initial={{ opacity: 0, scale: reduce ? 1 : 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={reduce ? fade : { ...springFast, delay: 0.5 }}
                  >
                    <Icon name="check" size={12} /> Reward earned: {g.reward}
                  </motion.span>
                ) : (
                  <span className="cx-member__reward">
                    <Icon name="gift" size={12} /> Reward: {g.reward}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
