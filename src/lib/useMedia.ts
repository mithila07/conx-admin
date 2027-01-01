import { useEffect, useState } from 'react';

/** True while the media query matches. */
export function useMedia(query: string) {
  const [on, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const f = () => setOn(m.matches);
    f();
    m.addEventListener('change', f);
    return () => {
      m.removeEventListener('change', f);
    };
  }, [query]);
  return on;
}
