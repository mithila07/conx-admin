import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Icon } from '../ui/Icon';
import { hidePopover } from '../../lib/popover';
import './switcher.css';

export type SwitcherItem = { id: string; name: string; meta?: string };

type Props = {
  /** What is being switched: "Branch" for pharmacy managers, "Client" for Super Admin. */
  kind: string;
  items: SwitcherItem[];
  currentId: string;
  onChange: (id: string) => void;
  /** Super Admin searches across all clients. */
  searchable?: boolean;
  /** Optional first option, for example "All clients". */
  allOption?: SwitcherItem;
};

/**
 * Pharmacy manager: only the branches they've been added to.
 * Super Admin: all clients, with search.
 * One item only: a plain label, no dropdown.
 */
export function ContextSwitcher({ kind, items, currentId, onChange, searchable = false, allOption }: Props) {
  const popoverId = `switcher-${useId().replace(/:/g, '')}`;
  const listId = `${popoverId}-list`;
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLElementTagNameMap['s-popover']>(null);
  const searchRef = useRef<HTMLElementTagNameMap['s-search-field']>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const all = useMemo(() => (allOption ? [allOption, ...items] : items), [allOption, items]);
  const current = all.find((i) => i.id === currentId) ?? all[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((i) => i.name.toLowerCase().includes(q) || i.meta?.toLowerCase().includes(q));
  }, [all, query]);

  // On open: reset, then move focus inside (Polaris popover doesn't do this itself)
  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const onShow = () => {
      setQuery('');
      const idx = Math.max(0, all.findIndex((i) => i.id === currentId));
      setActiveIndex(idx);
      requestAnimationFrame(() => {
        if (searchable && searchRef.current) {
          searchRef.current.focus();
        } else {
          listRef.current?.querySelectorAll<HTMLElement>('[role="option"]')[idx]?.focus();
        }
      });
    };
    const onOpen = () => setOpen(true);
    const onHide = () => setOpen(false);
    el.addEventListener('show', onShow);
    el.addEventListener('show', onOpen);
    el.addEventListener('hide', onHide);
    return () => {
      el.removeEventListener('show', onShow);
      el.removeEventListener('show', onOpen);
      el.removeEventListener('hide', onHide);
    };
  }, [all, currentId, searchable]);

  const choose = (id: string) => {
    hidePopover(popoverId);
    if (id !== currentId) onChange(id);
    triggerRef.current?.focus();
  };

  const focusOption = (index: number) => {
    const options = listRef.current?.querySelectorAll<HTMLElement>('[role="option"]');
    if (!options || options.length === 0) return;
    const next = (index + options.length) % options.length;
    setActiveIndex(next);
    options[next].focus();
  };

  const onListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusOption(activeIndex + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (activeIndex === 0 && searchable) {
        searchRef.current?.focus();
      } else focusOption(activeIndex - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusOption(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusOption(filtered.length - 1);
    } else if (e.key === 'Escape') {
      hidePopover(popoverId);
      triggerRef.current?.focus();
    }
  };

  const onSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusOption(0);
    } else if (e.key === 'Enter' && filtered[0]) {
      e.preventDefault();
      choose(filtered[0].id);
    }
  };

  // One item only: no dropdown
  if (all.length <= 1) {
    return (
      <div className="cx-switcher cx-switcher--static" aria-label={`${kind}: ${current?.name}`}>
        <Icon name={kind === 'Client' ? 'building' : 'shopping-bag'} size={14} className="cx-switcher__icon" />
        <span className="cx-switcher__kind">{kind}</span>
        <span className="cx-switcher__name">{current?.name}</span>
      </div>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="cx-switcher"
        // Native invoker: opens the Polaris popover, which anchors to this button
        {...{ commandfor: popoverId, command: '--toggle' }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${kind}: ${current?.name}. Change ${kind.toLowerCase()}`}
      >
        <Icon name={kind === 'Client' ? 'building' : 'shopping-bag'} size={14} className="cx-switcher__icon" />
        <span className="cx-switcher__kind">{kind}</span>
        <span className="cx-switcher__name">{current?.name}</span>
        <Icon name="angle-small-down" size={14} className="cx-switcher__chevron" />
      </button>

      <s-popover id={popoverId} ref={popoverRef} minInlineSize="288px" maxBlockSize="416px">
        <div className="cx-switcher__panel">
          {searchable && (
            <div className="cx-switcher__search" onKeyDown={onSearchKeyDown}>
              <s-search-field
                ref={searchRef}
                label={`Search ${kind.toLowerCase()}s`}
                labelAccessibilityVisibility="exclusive"
                placeholder={`Search ${all.length - (allOption ? 1 : 0)} ${kind.toLowerCase()}s`}
                value={query}
                onInput={(e: Event) => setQuery((e.currentTarget as HTMLInputElement).value)}
              />
            </div>
          )}
          <p className="cx-switcher__caption" id={`${listId}-caption`}>
            {searchable && query
              ? `${filtered.length} of ${all.length - (allOption ? 1 : 0)} ${kind.toLowerCase()}s`
              : kind === 'Branch'
                ? "Branches you've been added to"
                : `Switch ${kind.toLowerCase()}`}
          </p>
          {filtered.length === 0 ? (
            <p className="cx-switcher__none">No {kind.toLowerCase()}s match “{query}”.</p>
          ) : (
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-labelledby={`${listId}-caption`}
              className="cx-switcher__list"
              onKeyDown={onListKeyDown}
            >
              {filtered.map((item, i) => {
                const selected = item.id === currentId;
                return (
                  <li
                    key={item.id}
                    role="option"
                    aria-selected={selected}
                    tabIndex={i === activeIndex ? 0 : -1}
                    className={`cx-switcher__option ${selected ? 'is-selected' : ''}`}
                    onClick={() => choose(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        choose(item.id);
                      }
                    }}
                    onFocus={() => setActiveIndex(i)}
                  >
                    <span className="cx-switcher__option-text">
                      <span className="cx-switcher__option-name">{item.name}</span>
                      {item.meta && <span className="cx-switcher__option-meta">{item.meta}</span>}
                    </span>
                    {selected && <Icon name="check" size={14} label="Current" className="cx-switcher__tick" />}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </s-popover>
    </>
  );
}
