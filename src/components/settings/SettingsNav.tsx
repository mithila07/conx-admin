import { useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SETTING_GROUPS, searchSettings } from '../../lib/settings';
import { SearchInput } from '../astryx/SearchInput';
import { Icon } from '../ui/Icon';
import { useMock } from '../../lib/useMock';
import { billingNeedsAction, billingReview } from '../../lib/billing';
import type { PlanAndBilling, SettingFile } from '../../types/contract';
import logoUrl from '../../assets/conx-logo.svg';

/**
 * The list's headings. Team alerts and Plan and billing are one setting each, so they share a
 * heading: every setting sits under one, and no heading repeats the setting's own name.
 */
const SECTIONS = [
  ...SETTING_GROUPS.filter((g) => g.id !== 'alerts' && g.id !== 'plan').map((g) => ({ id: g.id, label: g.label, groups: [g.id] })),
  { id: 'more', label: 'Alerts and plan', groups: ['alerts', 'plan'] },
];

type Props = {
  /** The setting on screen. */
  current: string | null;
  base?: string;
  /** For the review screen: start with a search typed in. */
  initialQuery?: string;
  /**
   * shell: in the main sidebar's place, with its dark look and the logo.
   * page: the index page below 1200 wide, as grouped cards with a line on each setting.
   */
  variant?: 'shell' | 'page';
};

/**
 * The left pane of Settings: a search box and the settings in groups. Search matches titles,
 * keywords and the old menu names. Up and down arrows move through the list; Enter in the
 * search box opens the first match.
 */
export function SettingsNav({ current, base = '/pm/settings', initialQuery = '', variant = 'page' }: Props) {
  const [q, setQ] = useState(initialQuery);
  const navigate = useNavigate();
  const list = useRef<HTMLDivElement>(null);
  // Opened from a page's "Appointment settings" or "Order settings": only the settings that shape it
  const [params] = useSearchParams();
  const only = params.get('only')?.split(',') ?? null;
  const forWhat = params.get('for');
  const keep = only ? `?${new URLSearchParams({ only: only.join(','), ...(forWhat ? { for: forWhat } : {}) })}` : '';
  const hits = searchSettings(q).filter((h) => !only || only.includes(h.def.id));
  // A red dot on Plan and billing when it needs the manager
  const bill = useMock<SettingFile<PlanAndBilling>>('settings/plan-and-billing');
  const billDot = billingNeedsAction(bill.data ? billingReview(bill.data.value, params.get('billing')) : null);

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const links = [...(list.current?.querySelectorAll<HTMLElement>('a') ?? [])];
    const i = links.indexOf(document.activeElement as HTMLElement);
    const to = links[e.key === 'ArrowDown' ? i + 1 : i - 1];
    if (to) {
      e.preventDefault();
      to.focus();
    }
  };

  return (
    <nav className={`cx-setnav is-${variant}`} aria-label="Settings">
      {variant === 'shell' && (
        <div className="cx-nav__brand">
          <img src={logoUrl} alt="ConX" className="cx-nav__logo" />
        </div>
      )}
      <div className="cx-setnav__search">
        <SearchInput
          label="Search settings"
          placeholder="Search settings"
          value={q}
          onChange={setQ}
          onEnter={() => {
            if (q.trim() && hits[0]) navigate(`${base}/${hits[0].def.id}${keep}`);
          }}
        />
      </div>

      {only && (
        <p className="cx-setnav__only">
          <span>Settings for {forWhat ?? 'this page'}</span>
          <Link to={current ? `${base}/${current}` : base} className="cx-link">
            Show all settings
          </Link>
        </p>
      )}
      <div className="cx-setnav__list" ref={list} onKeyDown={onKey}>
        {hits.length === 0 ? (
          <p className="cx-setnav__none" role="status">
            No settings match. Try “prices”, “users” or “hours”.
          </p>
        ) : (
          SECTIONS.map((g) => {
            const items = hits.filter((h) => g.groups.includes(h.def.group));
            if (items.length === 0) return null;
            return (
              <div key={g.id} className="cx-setnav__group" role="group" aria-label={g.label}>
                <p className="cx-setnav__label">{g.label}</p>
                <ul>
                  {items.map(({ def, oldName }) => {
                    const on = def.id === current;
                    return (
                      <li key={def.id}>
                        <Link to={`${base}/${def.id}${keep}`} className={`cx-setnav__item ${on ? 'is-on' : ''}`} aria-current={on ? 'page' : undefined}>
                          <Icon name={def.icon} size={15} />
                          <span className="cx-setnav__text">
                            <span>
                              {def.title}
                              {def.id === 'plan-and-billing' && billDot && (
                                <span className="cx-setnav__dot">
                                  <span className="cx-visually-hidden">, needs attention</span>
                                </span>
                              )}
                            </span>
                            {oldName && <span className="cx-setnav__was">Was “{oldName}”</span>}
                            {/* Shown on the index page below 1200 wide */}
                            <span className="cx-setnav__desc">{def.summary}</span>
                          </span>
                          <Icon name="angle-small-right" size={14} className="cx-setnav__chev" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })
        )}
      </div>
      {q.trim() && hits.length > 0 && (
        <p className="cx-visually-hidden" role="status">
          {hits.length} {hits.length === 1 ? 'setting matches' : 'settings match'}
        </p>
      )}
    </nav>
  );
}
