import { useState } from 'react';
import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Popover } from '@astryxdesign/core/Popover';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import { SearchInput } from '../astryx/SearchInput';
import { Icon } from '../ui/Icon';

type Option = { value: string; label: string };
export type FilterDef =
  | { id: string; label: string; kind: 'multi'; options: Option[]; value: string[]; searchable?: boolean }
  | { id: string; label: string; kind: 'single'; options: Option[]; value: string }
  | { id: string; label: string; kind: 'range'; min: number; max: number; value: [string, string] }
  | { id: string; label: string; kind: 'text'; value: string; placeholder: string; help: string };
export type FilterValue = string | string[] | [string, string];

type Props = {
  search: string;
  onSearch: (q: string) => void;
  searchPlaceholder: string;
  /** Read by screen readers. */
  searchLabel?: string;
  filters: FilterDef[];
  onChange: (id: string, value: FilterValue) => void;
  onClear: () => void;
  /** "12 patients", shown at the end of the bar. */
  resultLabel?: string;
};

const num = (s: string) => (s === '' ? null : Number(s));
const str = (n: number | null) => (n === null || !Number.isFinite(n) ? '' : String(n));
const labelOf = (f: { options: Option[] }, v: string) => f.options.find((o) => o.value === v)?.label ?? v;

function isOn(f: FilterDef) {
  return f.kind === 'multi' ? f.value.length > 0 : f.kind === 'range' ? !!(f.value[0] || f.value[1]) : !!f.value;
}

function summary(f: FilterDef): string {
  if (f.kind === 'multi') return f.value.length === 1 ? labelOf(f, f.value[0]) : String(f.value.length);
  if (f.kind === 'single') return labelOf(f, f.value);
  if (f.kind === 'range') return f.value[0] && f.value[1] ? `${f.value[0]} to ${f.value[1]}` : f.value[0] ? `${f.value[0]} and over` : `up to ${f.value[1]}`;
  return f.value.toUpperCase();
}

/**
 * Search, then one visible button per filter. Each opens a small panel with one control.
 * What's applied shows as removable chips, so nothing is filtered out of sight.
 */
export function FilterBar({ search, onSearch, searchPlaceholder, searchLabel = 'Search patients', filters, onChange, onClear, resultLabel }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const applied = filters.filter(isOn);
  // Three filters show; the rest wait behind "More filters", unless one of them is in use
  const extra = filters.slice(3);
  const shown = more ? filters : [...filters.slice(0, 3), ...extra.filter(isOn)];

  const chips = applied.flatMap((f) =>
    f.kind === 'multi'
      ? f.value.map((v) => ({ key: `${f.id}-${v}`, text: `${f.label}: ${labelOf(f, v)}`, remove: () => onChange(f.id, f.value.filter((x) => x !== v)) }))
      : [{ key: f.id, text: `${f.label}: ${summary(f)}`, remove: () => onChange(f.id, f.kind === 'range' ? ['', ''] : '') }],
  );

  return (
    <div className="cx-fbar">
      <div className="cx-fbar__search">
        <SearchInput label={searchLabel} placeholder={searchPlaceholder} value={search} onChange={onSearch} />
      </div>
      <div className="cx-fbar__row" role="group" aria-label="Filters">
        {shown.map((f) => {
          const on = isOn(f);
          return (
            <span key={f.id} className="cx-fbar__item">
              <Popover
                label={f.label}
                placement="below"
                alignment="start"
                isOpen={open === f.id}
                onOpenChange={(o) => setOpen(o ? f.id : null)}
                content={
                  <div className="cx-filter__panel">
                    <FilterControl f={f} onChange={(v) => onChange(f.id, v)} close={() => setOpen(null)} />
                    {on && (
                      <button type="button" className="cx-link cx-filter__clear" onClick={() => onChange(f.id, f.kind === 'multi' ? [] : f.kind === 'range' ? ['', ''] : '')}>
                        Clear
                      </button>
                    )}
                  </div>
                }
              >
                {(trigger) => (
                  <button
                    type="button"
                    className={`cx-filter ${on ? 'is-on' : ''}`}
                    {...trigger}
                    aria-label={on ? `${f.label}: ${summary(f)}. Change filter` : `Filter by ${f.label.toLowerCase()}`}
                  >
                    {f.label}
                    {on && <span className="cx-filter__value">{summary(f)}</span>}
                    <Icon name="angle-small-down" size={14} />
                  </button>
                )}
              </Popover>
            </span>
          );
        })}
        {extra.length > 0 && (
          <button type="button" className="cx-filter" aria-expanded={more} onClick={() => setMore((m) => !m)}>
            {more ? 'Fewer filters' : 'More filters'}
            <Icon name={more ? 'angle-small-up' : 'angle-small-down'} size={14} />
          </button>
        )}
        {applied.length > 0 && (
          <button type="button" className="cx-link cx-fbar__clear" onClick={onClear}>
            Clear all
          </button>
        )}
        {resultLabel && (
          <span className="cx-fbar__count cx-num" role="status">
            {resultLabel}
          </span>
        )}
      </div>
      {chips.length > 0 && (
        <div className="cx-fbar__chips" aria-label="Filters applied">
          {chips.map((c) => (
            <Token key={c.key} label={c.text} onRemove={c.remove} />
          ))}
        </div>
      )}
    </div>
  );
}

function FilterControl({ f, onChange, close }: { f: FilterDef; onChange: (v: FilterValue) => void; close: () => void }) {
  const [q, setQ] = useState('');

  if (f.kind === 'multi' || f.kind === 'single') {
    const multi = f.kind === 'multi';
    const selected = multi ? f.value : f.value ? [f.value] : [];
    const shown = f.options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));
    return (
      <>
        {multi && f.searchable && (
          <SearchInput label={`Find a ${f.label.toLowerCase()}`} placeholder={`Find a ${f.label.toLowerCase()}`} value={q} onChange={setQ} />
        )}
        {shown.length === 0 ? (
          <p className="cx-filter__none">Nothing matches “{q}”.</p>
        ) : multi ? (
          <CheckboxList label={f.label} isLabelHidden value={selected} onChange={(v) => onChange(v)} density="compact">
            {shown.map((o) => (
              <CheckboxListItem key={o.value} value={o.value} label={o.label} />
            ))}
          </CheckboxList>
        ) : (
          <RadioList
            label={f.label}
            isLabelHidden
            value={selected[0] ?? ''}
            onChange={(v) => {
              onChange(v);
              close();
            }}
          >
            {shown.map((o) => (
              <RadioListItem key={o.value} value={o.value} label={o.label} />
            ))}
          </RadioList>
        )}
      </>
    );
  }

  if (f.kind === 'range') {
    return (
      <div className="cx-filter__range">
        <NumberInput label="From" min={f.min} max={f.max} value={num(f.value[0])} onChange={(n) => onChange([str(n), f.value[1]])} hasClear />
        <NumberInput label="To" min={f.min} max={f.max} value={num(f.value[1])} onChange={(n) => onChange([f.value[0], str(n)])} hasClear />
      </div>
    );
  }

  return <TextInput label={f.label} placeholder={f.placeholder} description={f.help} value={f.value} onChange={(v) => onChange(v)} />;
}
