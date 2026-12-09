import { useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SETTING_GROUPS, searchSettings } from '../../lib/settings';
import { SearchInput } from '../astryx/SearchInput';
import { Icon } from '../ui/Icon';

type Props = {
  /** The setting on screen. */
  current: string | null;
  base?: string;
  /** For the review screen: start with a search typed in. */
  initialQuery?: string;
};

/**
 * The left pane of Settings: a search box and the settings in groups. Search matches titles,
 * keywords and the old menu names. Up and down arrows move through the list; Enter in the
 * search box opens the first match.
 */
export function SettingsNav({ current, base = '/pm/settings', initialQuery = '' }: Props) {
  const [q, setQ] = useState(initialQuery);
  const navigate = useNavigate();
  const list = useRef<HTMLDivElement>(null);
  const hits = searchSettings(q);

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
    <nav className="cx-setnav" aria-label="Settings">
      <div className="cx-setnav__search">
        <SearchInput
          label="Search settings"
          placeholder="Search settings"
          value={q}
          onChange={setQ}
          onEnter={() => {
            if (q.trim() && hits[0]) navigate(`${base}/${hits[0].def.id}`);
          }}
        />
      </div>

      <div className="cx-setnav__list" ref={list} onKeyDown={onKey}>
        {hits.length === 0 ? (
          <p className="cx-setnav__none" role="status">
            No settings match. Try “prices”, “users” or “hours”.
          </p>
        ) : (
          SETTING_GROUPS.map((g) => {
            const items = hits.filter((h) => h.def.group === g.id);
            if (items.length === 0) return null;
            // A group with one setting of the same name needs no heading
            const single = items.length === 1 && items[0].def.title === g.label && !q.trim();
            return (
              <div key={g.id} className="cx-setnav__group" role="group" aria-label={g.label}>
                {!single && <p className="cx-setnav__label">{g.label}</p>}
                <ul>
                  {items.map(({ def, oldName }) => {
                    const on = def.id === current;
                    return (
                      <li key={def.id}>
                        <Link to={`${base}/${def.id}`} className={`cx-setnav__item ${on ? 'is-on' : ''}`} aria-current={on ? 'page' : undefined}>
                          <Icon name={def.icon} size={15} />
                          <span className="cx-setnav__text">
                            <span>{def.title}</span>
                            {oldName && <span className="cx-setnav__was">Was “{oldName}”</span>}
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
