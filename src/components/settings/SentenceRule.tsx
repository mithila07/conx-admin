import { Fragment } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { num } from '../../lib/settings';
import { Icon } from '../ui/Icon';

export type RuleField = {
  /** What the number is, for screen readers: "Hours before the appointment". */
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
};

type Props = {
  /** The sentence, in order: plain words and the fields that sit inside them. */
  parts: (string | RuleField)[];
  error?: string | null;
  onRemove?: () => void;
  removeLabel?: string;
  disabled?: boolean;
};

/** A rule written as a sentence, with the numbers that can change as fields inside it. */
export function SentenceRule({ parts, error, onRemove, removeLabel = 'Remove this rule', disabled = false }: Props) {
  return (
    <div className={`cx-rule ${error ? 'has-error' : ''}`}>
      <div className="cx-rule__line">
        {parts.map((p, i) =>
          typeof p === 'string' ? (
            <span key={i} className="cx-rule__words">
              {p}
            </span>
          ) : (
            <Fragment key={i}>
              <span className="cx-rule__field">
                <NumberInput
                  label={p.label}
                  isLabelHidden
                  value={Number.isNaN(p.value) ? null : p.value}
                  min={p.min ?? 0}
                  max={p.max}
                  units={p.suffix}
                  isDisabled={disabled}
                  onChange={(v) => p.onChange(num(v))}
                  width={p.suffix ? 112 : 88}
                />
              </span>
            </Fragment>
          ),
        )}
        {onRemove && !disabled && <Button label={removeLabel} isIconOnly variant="ghost" icon={<Icon name="trash" size={14} />} onClick={onRemove} />}
      </div>
      {error && (
        <p className="cx-rule__error" role="alert">
          <Icon name="triangle-warning" size={12} /> {error}
        </p>
      )}
    </div>
  );
}
