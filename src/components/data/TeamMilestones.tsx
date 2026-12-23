import { useState } from 'react';
import type { StaffMilestoneKind, StaffMilestones } from '../../types/contract';
import { BADGES } from './badges';
import { Icon } from '../ui/Icon';

const KINDS: { id: StaffMilestoneKind; label: string }[] = [
  { id: 'first', label: 'First steps' },
  { id: 'service', label: 'Services' },
  { id: 'count', label: 'Steady work' },
  { id: 'quality', label: 'Quality' },
];

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

/**
 * Each team member's own milestones, for the manager: first steps for their role, the services
 * they have delivered, steady work counts and quality months. Counts and steps only: no money per
 * person (that is Team goals) and nothing about speed. One row each, opening to all their badges.
 */
export function TeamMilestones({ staff }: { staff: StaffMilestones[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="cx-shelf__group cx-team">
      <div className="cx-shelf__group-title">
        <h3 id="cx-shelf-team">Your team</h3>
      </div>
      <ul className="cx-team__list" aria-labelledby="cx-shelf-team">
        {staff.map((p) => {
          const earned = p.items.filter((m) => m.earnedOn);
          const latest = [...earned].sort((a, b) => (b.earnedOn! > a.earnedOn! ? 1 : -1))[0];
          // Next: the first step not yet done, then the nearest count, then anything else
          const next = p.items.find((m) => !m.earnedOn && m.kind === 'first') ?? p.items.find((m) => !m.earnedOn && m.progress && /^\d+ of \d+/.test(m.progress)) ?? p.items.find((m) => !m.earnedOn);
          const isOpen = open === p.userId;
          const panel = `cx-team-${p.userId}`;
          return (
            <li key={p.userId} className="cx-team__person">
              <div className="cx-team__row">
                <span className="cx-team__avatar" aria-hidden="true">
                  {initials(p.name)}
                </span>
                <span className="cx-team__who">
                  <span className="cx-team__name">{p.name}</span>
                  <span className="cx-team__role">{p.role}</span>
                </span>
                <span className="cx-team__count cx-num">
                  <strong>{earned.length}</strong> of {p.items.length}
                </span>
                <span className="cx-team__latest">
                  {latest ? (
                    <>
                      <img src={BADGES[latest.icon]} alt="" width={28} height={28} />
                      <span>
                        <span className="cx-team__label">{latest.label}</span>
                        <span className="cx-team__meta cx-num">Latest, {dateFmt.format(new Date(latest.earnedOn!))}</span>
                      </span>
                    </>
                  ) : (
                    <span className="cx-team__meta">Nothing earned yet</span>
                  )}
                </span>
                <span className="cx-team__next">
                  {next ? (
                    <>
                      <span className="cx-team__meta">Next</span>
                      <span className="cx-team__label">
                        {next.label}
                        {next.progress && <span className="cx-team__meta cx-num"> · {next.progress}</span>}
                      </span>
                    </>
                  ) : (
                    <span className="cx-team__label">All earned</span>
                  )}
                </span>
                <button type="button" className="cx-link cx-team__toggle" aria-expanded={isOpen} aria-controls={panel} onClick={() => setOpen(isOpen ? null : p.userId)}>
                  {isOpen ? 'Hide' : `See all ${p.items.length}`}
                  <span className="cx-visually-hidden"> for {p.name}</span>
                  <Icon name={isOpen ? 'angle-small-up' : 'angle-small-down'} size={14} />
                </button>
              </div>
              {isOpen && (
                <div id={panel} className="cx-team__all">
                  {KINDS.filter((k) => p.items.some((m) => m.kind === k.id)).map((k) => (
                    <div key={k.id} className="cx-team__kind">
                      <p className="cx-team__kindtitle">{k.label}</p>
                      <ul>
                        {p.items
                          .filter((m) => m.kind === k.id)
                          .map((m) => (
                            <li key={m.id} className={m.earnedOn ? 'is-earned' : 'is-locked'}>
                              <span className="cx-team__mini" aria-hidden="true">
                                <img src={BADGES[m.icon]} alt="" width={32} height={32} />
                                {!m.earnedOn && (
                                  <span className="cx-team__lock">
                                    <Icon name="lock" size={9} />
                                  </span>
                                )}
                              </span>
                              <span>
                                <span className="cx-team__label">{m.label}</span>
                                <span className="cx-team__meta cx-num">{m.earnedOn ? dateFmt.format(new Date(m.earnedOn)) : (m.progress ?? 'Not earned yet')}</span>
                              </span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
