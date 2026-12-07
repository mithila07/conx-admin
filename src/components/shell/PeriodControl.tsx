import { useId } from 'react';
import type { Compare, Period } from '../../types/contract';
import { COMPARE_LABELS, PRESET_LABELS, formatRange, presetRange } from '../../lib/period';
import { hidePopover } from '../../lib/popover';
import { Icon } from '../ui/Icon';
import './period.css';

export type PeriodValue = { period: Period; compare: Compare };

type Props = {
  value: PeriodValue;
  onChange: (value: PeriodValue) => void;
  /** Only periods the data supports. Weekly data can't support Today. */
  presets?: Exclude<Period['preset'], 'custom'>[];
  /** Pharmacy manager: group average. Super Admin: previous period. */
  compareOptions?: Compare[];
  allowCustom?: boolean;
};

/** One period control per page. Presets, an optional custom range, and Compare with. */
export function PeriodControl({
  value,
  onChange,
  presets = ['this-week', 'last-30', 'this-month'],
  compareOptions = ['group-average', 'previous-period', 'none'],
  allowCustom = true,
}: Props) {
  const uid = useId().replace(/:/g, '');
  const rangePopoverId = `range-${uid}`;
  const { period, compare } = value;
  const isCustom = period.preset === 'custom';

  const onPresetChange = (e: Event) => {
    const preset = (e.currentTarget as HTMLSelectElement).value as Period['preset'];
    if (preset === 'custom') {
      // Keep the current dates as the starting custom range, then open the picker
      onChange({ compare, period: { ...period, preset: 'custom' } });
      requestAnimationFrame(() => document.getElementById(`${rangePopoverId}-trigger`)?.click());
      return;
    }
    onChange({ compare, period: presetRange(preset) });
  };

  const onRangeChange = (e: Event) => {
    const raw = (e.currentTarget as HTMLInputElement).value; // "2026-11-01--2026-11-30"
    const [from, to] = raw.split('--');
    if (from && to) {
      onChange({ compare, period: { preset: 'custom', from, to } });
      hidePopover(rangePopoverId);
    }
  };

  return (
    <div className="cx-period" role="group" aria-label="Period">
      <div className="cx-period__field">
        <s-select label="Period" labelAccessibilityVisibility="exclusive" value={period.preset} onChange={onPresetChange}>
          {presets.map((p) => (
            <s-option key={p} value={p}>
              {PRESET_LABELS[p]}
            </s-option>
          ))}
          {allowCustom && <s-option value="custom">{PRESET_LABELS.custom}</s-option>}
        </s-select>
      </div>

      {isCustom ? (
        <>
          <button
            id={`${rangePopoverId}-trigger`}
            type="button"
            className="cx-period__range"
            {...{ commandfor: rangePopoverId, command: '--toggle' }}
            aria-label={`Dates: ${formatRange(period)}. Change dates`}
          >
            <Icon name="calendar" size={14} />
            <span className="cx-num">{formatRange(period)}</span>
          </button>
          <s-popover id={rangePopoverId}>
            <div className="cx-period__picker">
              <s-date-picker type="range" value={`${period.from}--${period.to}`} onChange={onRangeChange} />
            </div>
          </s-popover>
        </>
      ) : (
        <span className="cx-period__dates cx-num">{formatRange(period)}</span>
      )}

      {compareOptions.length > 0 && (
        <div className="cx-period__field cx-period__compare">
          <span className="cx-period__compare-label" aria-hidden="true">
            Compare with
          </span>
          <s-select
            label="Compare with"
            labelAccessibilityVisibility="exclusive"
            value={compare}
            onChange={(e: Event) => onChange({ period, compare: (e.currentTarget as HTMLSelectElement).value as Compare })}
          >
            {compareOptions.map((c) => (
              <s-option key={c} value={c}>
                {COMPARE_LABELS[c]}
              </s-option>
            ))}
          </s-select>
        </div>
      )}
    </div>
  );
}
