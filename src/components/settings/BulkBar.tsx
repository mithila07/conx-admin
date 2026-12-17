import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { fade, spring } from '../../lib/motion';

type Action = { label: string; onClick: () => void; isDisabled?: boolean };

type Props = {
  /** How many rows are ticked. The bar shows only while this is above 0. */
  count: number;
  /** "service", "services". */
  noun: [string, string];
  /** The main actions, as buttons. */
  actions: Action[];
  /** Less common actions, under More. */
  more?: Action[];
  onClear: () => void;
};

/**
 * Actions for the ticked rows of a list. It lies over the list's header row, beside the
 * select-all tick, so the rows never move when it appears. It fades in from where it sits
 * and leaves the same way (critically damped spring; a plain fade with reduced motion).
 */
export function BulkBar({ count, noun, actions, more = [], onClear }: Props) {
  const reduced = useReducedMotion();
  const from = reduced ? { opacity: 0 } : { opacity: 0, x: -8 };
  return (
    <AnimatePresence initial={false}>
      {count > 0 && (
        <motion.div
          key="bulk"
          className="cx-bulkbar"
          role="region"
          aria-label="Actions for the ticked rows"
          initial={from}
          animate={{ opacity: 1, x: 0 }}
          exit={from}
          transition={reduced ? fade : spring}
        >
          <p className="cx-bulkbar__count cx-num" role="status">
            {count} {count === 1 ? noun[0] : noun[1]} ticked
          </p>
          <div className="cx-bulkbar__actions">
            {actions.map((a) => (
              <Button key={a.label} label={a.label} variant="secondary" size="sm" isDisabled={a.isDisabled} onClick={a.onClick} />
            ))}
            {more.length > 0 && <MoreMenu label="More actions for the ticked rows" variant="secondary" size="sm" items={more.map((a) => ({ label: a.label, onClick: a.onClick, isDisabled: a.isDisabled }))} />}
            <Button label="Clear" variant="ghost" size="sm" onClick={onClear} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
