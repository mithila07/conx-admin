import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ActionItem, LoadState, Team, Tone } from '../../types/contract';
import { spring, fade } from '../../lib/motion';
import { formatGbp } from '../../lib/format';
import { Icon } from '../ui/Icon';
import { ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import { StatusBadge } from './StatusBadge';
import './needsaction.css';

type Props = {
  title: string;
  subtitle?: ReactNode;
  items: (ActionItem & { basis?: string })[];
  state?: LoadState;
  /** Pharmacy manager money lists: show each row's £ and how it was worked out. */
  showValue?: boolean;
  /** Section id, so other cards can link here. */
  id?: string;
  onRetry?: () => void;
  /** 'value': biggest first (pharmacy manager). 'severity': critical first, oldest first within it (Super Admin). */
  rankBy?: 'value' | 'severity';
  /** Super Admin: filter by Healthya team. */
  teamFilter?: boolean;
  /** How many rows before "Show all". */
  limit?: number;
  /** What the all-clear says will appear here, and when. */
  allClearNote?: string;
};

const SEVERITY_ORDER: Record<Tone, number> = { critical: 0, warning: 1, info: 2, neutral: 3, success: 4 };
const SEVERITY_ICON: Record<Tone, string> = {
  critical: 'exclamation',
  warning: 'triangle-warning',
  info: 'info',
  neutral: 'circle-small',
  success: 'check',
};
const SEVERITY_WORD: Record<Tone, string> = {
  critical: 'Urgent',
  warning: 'Soon',
  info: 'For info',
  neutral: '',
  success: '',
};
const TEAM_LABEL: Record<Team, string> = { support: 'Support', clinical: 'Clinical', finance: 'Finance' };
const TEAM_TONE: Record<Team, Tone> = { support: 'info', clinical: 'neutral', finance: 'neutral' };

function rank<T extends ActionItem>(items: T[], by: 'value' | 'severity') {
  return [...items].sort((a, b) =>
    by === 'value'
      ? (b.valueGbp ?? 0) - (a.valueGbp ?? 0) || SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
      : SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || (b.ageDays ?? 0) - (a.ageDays ?? 0),
  );
}

/** Ranked work for today, biggest first. Each item opens the filtered list that fixes it. */
export function NeedsActionList({
  title,
  subtitle,
  items,
  state = 'ready',
  onRetry,
  rankBy = 'value',
  teamFilter = false,
  limit = 5,
  allClearNote = 'New items appear here as soon as they need you.',
  showValue = false,
  id,
}: Props) {
  const reduce = useReducedMotion();
  const [team, setTeam] = useState<Team | 'all'>('all');
  const [expanded, setExpanded] = useState(false);

  const ranked = useMemo(() => rank(items, rankBy), [items, rankBy]);
  const filtered = team === 'all' ? ranked : ranked.filter((i) => i.team === team);
  const visible = expanded ? filtered : filtered.slice(0, limit);
  const teamCount = (t: Team) => ranked.filter((i) => i.team === t).length;

  const header = (
    <div className="cx-card__header">
      <div>
        <h2 className="cx-card__title">{title}</h2>
        {subtitle && <p className="cx-card__subtitle">{subtitle}</p>}
      </div>
      {state === 'ready' && items.length > 0 && (
        <span className="cx-needs__count">
          <span className="cx-num">{filtered.length}</span> to do
        </span>
      )}
    </div>
  );

  if (state === 'loading') {
    return (
      <section className="cx-card cx-needs">
        {header}
        <LoadingRegion label={title}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="cx-needs__skeleton">
              <Skeleton width={28} height={28} style={{ borderRadius: 8 }} />
              <div style={{ display: 'grid', gap: 6, flex: 1 }}>
                <Skeleton width={`${70 - i * 12}%`} height={12} />
                <Skeleton width="30%" height={10} />
              </div>
            </div>
          ))}
        </LoadingRegion>
      </section>
    );
  }

  if (state === 'error') {
    return (
      <section className="cx-card cx-needs">
        {header}
        <ErrorView what={title} onRetry={onRetry} compact />
      </section>
    );
  }

  const allClear = state === 'empty' || items.length === 0;

  return (
    <section className="cx-card cx-needs" aria-label={title} id={id}>
      {header}

      {teamFilter && !allClear && (
        <div className="cx-needs__filter">
          <SegmentedControl label="Filter by team" value={team} onChange={(t) => setTeam(t as typeof team)}>
            <SegmentedControlItem value="all" label={`All ${ranked.length}`} />
            {(['support', 'clinical', 'finance'] as Team[]).map((t) => (
              <SegmentedControlItem key={t} value={t} label={`${TEAM_LABEL[t]} ${teamCount(t)}`} />
            ))}
          </SegmentedControl>
        </div>
      )}

      {allClear ? (
        <div className="cx-needs__clear">
          <span className="cx-needs__clear-icon">
            <Icon name="check" size={18} />
          </span>
          <div>
            <p className="cx-needs__clear-title">All clear</p>
            <p className="cx-needs__clear-body">Nothing needs action right now. {allClearNote}</p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <p className="cx-needs__none">Nothing for {TEAM_LABEL[team as Team]} right now.</p>
      ) : (
        <ol className="cx-needs__list">
          <AnimatePresence initial={false}>
            {visible.map((item, i) => (
              <motion.li
                key={item.id}
                layout={reduce ? false : 'position'}
                initial={{ opacity: 0, y: reduce ? 0 : 6 }}
                animate={{ opacity: 1, y: 0, transition: reduce ? fade : { ...spring, delay: i * 0.03 } }}
                exit={{ opacity: 0, transition: fade }}
                transition={spring}
              >
                <Link to={item.href} className={`cx-needs__row is-${item.severity}`} title={showValue ? item.basis : undefined}>
                  <span className="cx-needs__sev" aria-hidden="true">
                    <Icon name={SEVERITY_ICON[item.severity]} size={14} />
                  </span>
                  <span className="cx-needs__main">
                    <span className="cx-needs__title">{item.title}</span>
                    {!showValue && (
                    <span className="cx-needs__meta">
                      {SEVERITY_WORD[item.severity] && (
                        <span className={`cx-needs__sev-word is-${item.severity}`}>{SEVERITY_WORD[item.severity]}</span>
                      )}
                      {item.ageDays !== undefined && (
                        <span className="cx-num">
                          Oldest {item.ageDays} {item.ageDays === 1 ? 'day' : 'days'}
                        </span>
                      )}
                    </span>
                    )}
                  </span>
                  {showValue && item.valueGbp !== undefined && (
                    <span className="cx-needs__gbp cx-num">{formatGbp(Math.round(item.valueGbp))}</span>
                  )}
                  {item.team && <StatusBadge tone={TEAM_TONE[item.team]} label={TEAM_LABEL[item.team]} />}
                  {item.action ? (
                    <span className="cx-needs__action">{item.action}</span>
                  ) : (
                    <Icon name="angle-small-right" size={16} className="cx-needs__go" />
                  )}
                </Link>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}

      {!allClear && filtered.length > limit && (
        <button type="button" className="cx-link cx-needs__more" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded}>
          {expanded ? 'Show fewer' : `Show all ${filtered.length}`}
          <Icon name={expanded ? 'angle-small-up' : 'angle-small-down'} size={14} />
        </button>
      )}
    </section>
  );
}
