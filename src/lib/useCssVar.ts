import { useLayoutEffect, useState } from 'react';

/**
 * Reads token values for libraries that need real colour strings (Recharts writes SVG attributes).
 * Values still come from tokens.css; nothing is hard-coded in components.
 */
export function useCssVars<T extends string>(names: readonly T[]): Record<T, string> {
  const read = () => {
    const cs = getComputedStyle(document.documentElement);
    return Object.fromEntries(names.map((n) => [n, cs.getPropertyValue(n).trim()])) as Record<T, string>;
  };
  const [values, setValues] = useState<Record<T, string>>(read);

  useLayoutEffect(() => {
    setValues(read());
    // Re-read when the workspace switches the token layer
    const obs = new MutationObserver(() => setValues(read()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-workspace'] });
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names.join('|')]);

  return values;
}
