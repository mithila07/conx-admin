import { useEffect, useRef, useState, type ReactNode } from 'react';
import './pageheader.css';

type Props = {
  title: string;
  /** One line on what the page is for. */
  subtitle: string;
  /** The page's single PeriodControl. */
  period?: ReactNode;
  /** Nothing by default. Export sits with the table it exports (ExportCsv). */
  actions?: ReactNode;
};

/** Only the period sticks: it stays under the top bar while the title and actions scroll away. */
function StickyPeriod({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Cut one pixel below where it sticks: once stuck, its top pixel is out of view
    const top = Math.round(parseFloat(getComputedStyle(el).top)) || 0;
    const seen = new IntersectionObserver(([e]) => setStuck(e.intersectionRatio < 1 && e.boundingClientRect.top <= top + 1), { threshold: 1, rootMargin: `-${top + 1}px 0px 0px 0px` });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <div ref={ref} className={`cx-page-period${stuck ? ' is-stuck' : ''}`}>
      {children}
    </div>
  );
}

export function PageHeader({ title, subtitle, period, actions = null }: Props) {
  return (
    <>
      <div className="cx-page-header">
        <div className="cx-page-header__text">
          <h1 className="cx-page-header__title">{title}</h1>
          <p className="cx-page-header__subtitle">{subtitle}</p>
        </div>
        {actions && <div className="cx-page-header__controls">{actions}</div>}
      </div>
      {period && <StickyPeriod>{period}</StickyPeriod>}
    </>
  );
}
