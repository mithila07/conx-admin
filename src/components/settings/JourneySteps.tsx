import { useEffect, useRef, useState } from 'react';
import { Reorder, useDragControls, useReducedMotion } from 'motion/react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { JourneyStep, JourneyStepKind } from '../../types/contract';
import { STEP_NAMES } from '../../lib/services';
import { fade, spring } from '../../lib/motion';
import { Icon } from '../ui/Icon';


type Props = {
  steps: JourneyStep[];
  onChange: (steps: JourneyStep[]) => void;
  disabled?: boolean;
  /** Field errors by step kind, such as an empty label. */
  errors?: Partial<Record<JourneyStepKind, string>>;
};

type RowProps = {
  step: JourneyStep;
  index: number;
  count: number;
  disabled: boolean;
  error?: string;
  onLabel: (label: string) => void;
  onMove: (by: -1 | 1) => void;
  reduced: boolean;
};

function Row({ step, index, count, disabled, error, onLabel, onMove, reduced }: RowProps) {
  const controls = useDragControls();
  const name = STEP_NAMES[step.kind];
  return (
    <Reorder.Item
      as="li"
      value={step.kind}
      dragListener={false}
      dragControls={controls}
      layout="position"
      transition={reduced ? fade : spring}
      className="cx-journey__step"
      whileDrag={{ scale: 1.01, boxShadow: 'var(--conx-shadow-popover)', zIndex: 2 }}
    >
      {/* Pointer only. The Move up and Move down buttons do the same from the keyboard. */}
      <span
        className={`cx-journey__handle ${disabled ? 'is-off' : ''}`}
        aria-hidden="true"
        onPointerDown={(e) => {
          if (disabled) return;
          e.preventDefault();
          controls.start(e);
        }}
      >
        <Icon name="grip-dots-vertical" size={14} />
      </span>
      <span className="cx-journey__num cx-num" aria-hidden="true">
        {index + 1}
      </span>
      <div className="cx-journey__fields" data-invalid={error ? true : undefined}>
        <p className="cx-journey__kind">
          <span className="cx-visually-hidden">Step {index + 1}: </span>
          {name}
        </p>
        <TextInput
          label="Label patients see"
          value={step.label}
          isDisabled={disabled}
         
          status={error ? { type: 'error', message: error } : undefined}
          onChange={(v: string) => onLabel(v.slice(0, 40))}
        />
      </div>
      <div className="cx-journey__move">
        <Button label={`Move ${name} up`} isIconOnly variant="ghost" size="sm" icon={<Icon name="angle-small-up" size={14} />} isDisabled={disabled || index === 0} onClick={() => onMove(-1)} />
        <Button label={`Move ${name} down`} isIconOnly variant="ghost" size="sm" icon={<Icon name="angle-small-down" size={14} />} isDisabled={disabled || index === count - 1} onClick={() => onMove(1)} />
      </div>
    </Reorder.Item>
  );
}

/**
 * The steps a patient goes through to book, in order. Drag by the handle, or use Move up and
 * Move down. Book appointment is always last and can't be moved. Rows follow the pointer 1:1
 * and settle on a critically damped spring; with reduced motion they cross-fade instead.
 */
export function JourneySteps({ steps, onChange, disabled = false, errors = {} }: Props) {
  const reduced = !!useReducedMotion();
  const [said, setSaid] = useState('');
  const box = useRef<HTMLDivElement>(null);
  // After a move from the keyboard, keep focus on the moved step. If its button has just become
  // disabled (it reached the top or bottom), move focus to the step's other button.
  const refocus = useRef<{ kind: JourneyStepKind; dir: 'up' | 'down' } | null>(null);
  useEffect(() => {
    const want = refocus.current;
    if (!want) return;
    refocus.current = null;
    const name = STEP_NAMES[want.kind];
    const get = (d: string) => box.current?.querySelector<HTMLButtonElement>(`button[aria-label="Move ${name} ${d}"]`);
    const same = get(want.dir);
    (same && !same.disabled && same.getAttribute('aria-disabled') !== 'true' ? same : get(want.dir === 'up' ? 'down' : 'up'))?.focus();
  });
  const movable = steps.filter((s) => s.kind !== 'book');
  const book = steps.find((s) => s.kind === 'book');

  const reorder = (kinds: JourneyStepKind[]) => onChange([...kinds.map((k) => movable.find((s) => s.kind === k)!), ...(book ? [book] : [])]);
  const move = (i: number, by: -1 | 1) => {
    const kinds = movable.map((s) => s.kind);
    const j = i + by;
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    refocus.current = { kind: kinds[j], dir: by < 0 ? 'up' : 'down' };
    reorder(kinds);
    setSaid(`${STEP_NAMES[kinds[j]]} is now step ${j + 1} of ${steps.length}.`);
  };

  return (
    <div className="cx-journey" ref={box}>
      <Reorder.Group as="ol" axis="y" values={movable.map((s) => s.kind)} onReorder={reorder} className="cx-journey__list">
        {movable.map((s, i) => (
          <Row
            key={s.kind}
            step={s}
            index={i}
            count={movable.length}
            disabled={disabled}
            error={errors[s.kind]}
            reduced={reduced}
            onMove={(by) => move(i, by)}
            onLabel={(label) => onChange(steps.map((x) => (x.kind === s.kind ? { ...x, label } : x)))}
          />
        ))}
      </Reorder.Group>
      {book && (
        <div className="cx-journey__step is-fixed">
          <span className="cx-journey__handle is-off" aria-hidden="true">
            <Icon name="lock" size={13} />
          </span>
          <span className="cx-journey__num cx-num" aria-hidden="true">
            {steps.length}
          </span>
          <div className="cx-journey__fields" data-invalid={errors.book ? true : undefined}>
            <p className="cx-journey__kind">
              <span className="cx-visually-hidden">Step {steps.length}: </span>
              {STEP_NAMES.book} <span className="cx-set__muted">· always last</span>
            </p>
            <TextInput
              label="Label patients see"
              value={book.label}
              isDisabled={disabled}
             
              status={errors.book ? { type: 'error', message: errors.book } : undefined}
              onChange={(v: string) => onChange(steps.map((x) => (x.kind === 'book' ? { ...x, label: v.slice(0, 40) } : x)))}
            />
          </div>
          <span className="cx-journey__move" aria-hidden="true" />
        </div>
      )}
      <p className="cx-visually-hidden cx-journey__said" role="status">
        {said}
      </p>
    </div>
  );
}
