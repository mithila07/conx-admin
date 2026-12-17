import { Icon } from './Icon';

type Tone = 'pass' | 'fail' | 'warn';
const GLYPH: Record<Tone, string> = { pass: 'check', fail: 'cross-small', warn: 'exclamation' };

/**
 * A tick, cross or warning in a tinted circle, for check lists. It sits centred on the first line
 * of the text beside it, whatever the text size. The label is for screen readers.
 */
export function StatusMark({ tone, label }: { tone: Tone; label: string }) {
  return (
    <span className={`cx-mark is-${tone}`} role="img" aria-label={label}>
      <Icon name={GLYPH[tone]} size={tone === 'fail' ? 14 : 11} />
    </span>
  );
}
