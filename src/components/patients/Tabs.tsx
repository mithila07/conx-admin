import { useRef, type KeyboardEvent } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '../ui/Icon';

export type TabItem = { id: string; label: string; count?: number; /** Shows the count as a warning when above 0. */ warn?: boolean };

type Props = { label: string; items: TabItem[]; current: string; onChange: (id: string) => void; /** The panel the tabs control. */ controls?: string };

/** A row of tabs with optional counts. Left and right arrows move between tabs, Home and End jump to the ends. */
export function Tabs({ label, items, current, onChange, controls }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    const i = items.findIndex((t) => t.id === current);
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const to = items[(next + items.length) % items.length];
    onChange(to.id);
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(`[data-tab="${to.id}"]`)?.focus());
  };
  return (
    <div className="cx-tabs" role="tablist" aria-label={label} ref={ref} onKeyDown={onKey}>
      {items.map((t) => {
        const on = t.id === current;
        const warn = t.warn && (t.count ?? 0) > 0;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            data-tab={t.id}
            aria-selected={on}
            aria-controls={controls}
            tabIndex={on ? 0 : -1}
            className={`cx-tab ${on ? 'is-on' : ''}`}
            onClick={() => onChange(t.id)}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={`cx-tab__count cx-num ${warn ? 'is-warn' : ''}`}>
                {warn && <Icon name="triangle-warning" size={10} />}
                {t.count}
                {warn && <span className="cx-visually-hidden"> to review</span>}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Saved views above a list: the same tabs, always with counts. At most five show; the rest sit
 * under "More" (pharmacy counter pass 7). A view chosen from More takes the fifth place.
 */
export function SavedViews(props: Props) {
  const MAX = 5;
  if (props.items.length <= MAX) return <Tabs {...props} />;
  const at = props.items.findIndex((t) => t.id === props.current);
  const visible = at < MAX - 1 ? props.items.slice(0, MAX - 1) : [...props.items.slice(0, MAX - 2), props.items[at]];
  const rest = props.items.filter((t) => !visible.includes(t));
  return (
    <div className="cx-tabs__wrap">
      <Tabs {...props} items={visible} />
      <DropdownMenu
        hasChevron
        button={{ label: 'More', variant: 'ghost', size: 'sm' }}
        items={rest.map((t) => ({ label: t.count !== undefined ? `${t.label} (${t.count})` : t.label, onClick: () => props.onChange(t.id) }))}
      />
    </div>
  );
}
