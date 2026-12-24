import { useState } from 'react';
import type { Compare, Period } from '../types/contract';
import { recalledPeriod, rememberPeriod } from './period';

/** A page's period. The one chosen last on any pharmacy manager page is kept for the session. */
export function usePagePeriod(presets: Period['preset'][] = ['this-week', 'last-30', 'this-month']) {
  const [value, setValue] = useState<{ period: Period; compare: Compare }>(() => ({ period: recalledPeriod(presets), compare: 'previous-period' }));
  const set = (v: { period: Period; compare: Compare }) => {
    rememberPeriod(v.period);
    setValue(v);
  };
  return [value, set] as const;
}
