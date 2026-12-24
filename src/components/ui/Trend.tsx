import type { Trend as TrendData } from '../../lib/format';
import { Icon } from './Icon';

const ICON = { up: 'arrow-trend-up', down: 'arrow-trend-down', flat: 'minus-small' } as const;

/** Arrow, word and size, then what it's compared with: "↗ Growing +31% vs last week". The word carries it without the colour. */
export function Trend({ t, vs, className }: { t: TrendData; vs?: string; className: string }) {
  return (
    <span className={`${className} cx-num is-${t.tone}`}>
      <Icon name={ICON[t.direction]} size={12} />
      <span>
        <strong>{t.word}</strong> {t.text}
        {vs ? ` vs ${vs}` : ''}
      </span>
    </span>
  );
}
