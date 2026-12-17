import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from './Icon';
import './settingslink.css';

const RETURN = 'conx.settings.return';

/**
 * A link to the setting that controls what's on screen: the settings icon, the setting's name,
 * and where it helps a short reason before it ("Set per service ·"). Never "click here".
 * It remembers this page, its filters and how far down it was, so Exit settings comes back here.
 */
export function SettingsLink({ to, children, reason, className = '' }: { /** Path under /pm/settings, such as "refund-rules" or "services/weight#price". */ to: string; children: ReactNode; reason?: ReactNode; className?: string }) {
  const { pathname, search } = useLocation();
  return (
    <span className={`cx-setlink ${className}`}>
      {reason && <span className="cx-setlink__reason">{reason} · </span>}
      <Link
        to={`/pm/settings/${to}`}
        className="cx-link cx-setlink__link"
        onClick={() => sessionStorage.setItem(RETURN, JSON.stringify({ path: pathname + search, y: window.scrollY }))}
      >
        <Icon name="settings" size={12} />
        {children}
      </Link>
    </span>
  );
}

/** On a page reached by Exit settings: back to the same scroll position, once the page has drawn. */
export function restoreSettingsReturn(path: string) {
  const raw = sessionStorage.getItem(RETURN);
  if (!raw) return;
  try {
    const { path: was, y } = JSON.parse(raw) as { path: string; y: number };
    if (was !== path) return;
    sessionStorage.removeItem(RETURN);
    requestAnimationFrame(() => window.scrollTo({ top: y }));
  } catch {
    sessionStorage.removeItem(RETURN);
  }
}
