import { List, ListItem } from '@astryxdesign/core/List';
import { Pagination } from '@astryxdesign/core/Pagination';
import { useEffect, useMemo, useState } from 'react';
import type { LoadState, SettingsUser } from '../../types/contract';
import { TODAY, weekdayDay } from '../../lib/settings';
import { forcedState } from '../../lib/useMock';
import { LOGS, logsFor, roleNames, type LogKind, type LogRow } from '../../lib/users';
import { Modal } from '../astryx/Modal';
import { SearchInput } from '../astryx/SearchInput';
import { Icon } from '../ui/Icon';
import { EmptyView, ErrorView, LoadingRegion, Skeleton } from '../ui/States';
import './userlogs.css';

const PAGE_SIZE = 15;

/** Entries under the day they happened, so the date is said once. */
function byDay(rows: LogRow[]) {
  const days: { day: string; rows: LogRow[] }[] = [];
  for (const r of rows) {
    const day = r.at.slice(0, 10);
    const open = days[days.length - 1];
    if (open?.day === day) open.rows.push(r);
    else days.push({ day, rows: [r] });
  }
  return days;
}

const dayName = (day: string) => (day === TODAY ? `Today, ${weekdayDay(day)}` : weekdayDay(day));

/**
 * What one user has done and been sent. The five logs are listed on the left; the chosen one is on
 * the right, newest first, grouped by day. The window keeps its size; only the entries scroll.
 */
export function UserLogs({ user, onClose }: { user: SettingsUser; onClose: () => void }) {
  const [kind, setKind] = useState<LogKind>('login');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState<LoadState>('loading');
  const [attempt, setAttempt] = useState(0);

  // Stands in for the request each log makes
  useEffect(() => {
    const forced = forcedState();
    setState('loading');
    if (forced === 'loading') return;
    const t = setTimeout(() => setState(forced ?? 'ready'), 250);
    return () => {
      clearTimeout(t);
    };
  }, [kind, attempt]);

  const log = LOGS.find((l) => l.id === kind)!;
  const all = useMemo(() => (state === 'empty' ? [] : logsFor(user, kind)), [user, kind, state]);
  const find = q.trim().toLowerCase();
  const rows = find ? all.filter((r) => `${weekdayDay(r.at)} ${r.at.slice(11)} ${r.what} ${r.detail}`.toLowerCase().includes(find)) : all;
  const none = kind === 'sms' && !user.sms ? 'SMS OTP is off for this user. Their OTPs go to their email.' : log.none;
  const ready = state === 'ready' && all.length > 0;

  return (
    <Modal isOpen onClose={onClose} title="Logs and activities" subtitle={user.healthyaSupport ? `${user.name}, Healthya support` : `${user.name}, ${roleNames(user)}`} width={920}>
      <div className="cx-userlog">
        <nav className="cx-userlog__nav" aria-label="Logs">
          <List density="compact">
            {LOGS.map((l) => (
              <ListItem
                key={l.id}
                label={l.label}
                startContent={<Icon name={l.icon} size={14} />}
                isSelected={l.id === kind}
                onClick={() => {
                  setKind(l.id);
                  setQ('');
                  setPage(1);
                }}
              />
            ))}
          </List>
        </nav>

        <section className="cx-userlog__main" aria-label={log.label}>
          <header className="cx-userlog__head">
            <div>
              <h3>{log.label}</h3>
              <p>{log.about}</p>
            </div>
            {ready && (
              <SearchInput
                label={`Search ${log.label}`}
                placeholder="Search this log"
                width={240}
                value={q}
                onChange={(v) => {
                  setQ(v);
                  setPage(1);
                }}
              />
            )}
          </header>

          {/* The key puts a new log, page or search back at its top */}
          <div className="cx-userlog__scroll" key={`${kind}|${page}|${find}`} tabIndex={0} role="region" aria-label={`${log.label}, entries`}>
            {state === 'loading' ? (
              <LoadingRegion label={log.label}>
                <div className="cx-userlog__loading">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
                    <Skeleton key={k} height={20} />
                  ))}
                </div>
              </LoadingRegion>
            ) : state === 'error' ? (
              <ErrorView what={log.label} onRetry={() => setAttempt((n) => n + 1)} compact />
            ) : all.length === 0 ? (
              <EmptyView compact icon={log.icon} title="Nothing here yet" body={none} />
            ) : rows.length === 0 ? (
              <EmptyView compact icon="search" title="No matches" body="Try a date, like 8 Dec 2026, or a different word." />
            ) : (
              byDay(rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)).map((d) => (
                <section key={d.day} className="cx-userlog__day">
                  <h4 className="cx-num">{dayName(d.day)}</h4>
                  <ul>
                    {d.rows.map((r) => (
                      <li key={r.id}>
                        <time className="cx-num" dateTime={r.at}>
                          {r.at.slice(11)}
                        </time>
                        <span className="cx-userlog__what">{r.what}</span>
                        <span className={`cx-userlog__detail cx-num ${r.failed ? 'is-failed' : ''}`}>
                          {r.failed !== undefined && <Icon name={r.failed ? 'triangle-warning' : 'check'} size={12} />}
                          {r.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>

          {ready && rows.length > 0 && (
            <footer className="cx-userlog__foot">
              <span className="cx-num">
                {rows.length > PAGE_SIZE ? `${(page - 1) * PAGE_SIZE + 1} to ${Math.min(page * PAGE_SIZE, rows.length)} of ${rows.length}` : `${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}`}
              </span>
              {rows.length > PAGE_SIZE && <Pagination label={`Pages of ${log.label}`} page={page} totalItems={rows.length} pageSize={PAGE_SIZE} onChange={setPage} />}
            </footer>
          )}
        </section>
      </div>
    </Modal>
  );
}
