import type { ReactNode } from 'react';
import { Icon } from './Icon';
import './choicecards.css';

/** One big choice: an icon, a label, a line of help. off replaces the help and disables it; tag sits after the label. */
export type Choice = { id: string; label: string; help: string; icon: string; off?: string | null; tag?: ReactNode };

/** Two or three big choices as cards with an icon and a radio: one look for every "which kind" question in the builder. Arrow keys move between them. */
export function ChoiceCards({ label, value, onChange, options, columns = 2 }: { label: string; value: string; onChange: (id: string) => void; options: Choice[]; columns?: 2 | 3 }) {
  const open = options.filter((o) => !o.off);
  return (
    <div className={`cx-choice is-${columns}`} role="radiogroup" aria-label={label}>
      {options.map((m) => {
        const on = value === m.id;
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-disabled={!!m.off}
            tabIndex={on ? 0 : -1}
            className={`cx-choice__card ${on ? 'is-on' : ''}`}
            onClick={() => !m.off && onChange(m.id)}
            onKeyDown={(e) => {
              if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || open.length < 2) return;
              e.preventDefault();
              const i = open.findIndex((o) => o.id === value);
              const next = open[(i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + open.length) % open.length];
              onChange(next.id);
              const group = e.currentTarget.parentElement;
              requestAnimationFrame(() => {
                group?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
              });
            }}
          >
            <span className="cx-choice__icon">
              <Icon name={m.icon} size={16} />
            </span>
            <span className="cx-choice__text">
              <span className="cx-choice__label">
                {m.label}
                {m.tag}
              </span>
              <span className="cx-choice__help">{m.off ?? m.help}</span>
            </span>
            <span className="cx-choice__dot" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
