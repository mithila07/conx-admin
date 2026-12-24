import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '../ui/Icon';
import './pageheader.css';

type Props = {
  title: string;
  /** One line on what the page is for. */
  subtitle: string;
  /** The page's single PeriodControl. */
  period?: ReactNode;
  /** Defaults to one Export menu. Pass null to hide. */
  actions?: ReactNode | null;
};

export function ExportMenu() {
  return (
    <DropdownMenu
      hasChevron
      button={{ label: 'Export', variant: 'secondary', icon: <Icon name="download" size={14} /> }}
      items={[{ label: 'Download as CSV' }, { label: 'Download as PDF' }]}
    />
  );
}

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

export function PageHeader({ title, subtitle, period, actions }: Props) {
  return (
    <>
      <div className="cx-page-header">
        <div className="cx-page-header__text">
          <h1 className="cx-page-header__title">{title}</h1>
          <p className="cx-page-header__subtitle">{subtitle}</p>
        </div>
        {actions !== null && <div className="cx-page-header__controls">{actions === undefined ? <ExportMenu /> : actions}</div>}
      </div>
      {period && <StickyPeriod>{period}</StickyPeriod>}
    </>
  );
}
