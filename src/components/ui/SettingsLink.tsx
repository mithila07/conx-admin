import type { ReactNode } from 'react';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Link, useLocation } from 'react-router-dom';
import { RETURN, rememberSettingsReturn } from '../../lib/settingsReturn';
import { Icon } from './Icon';
import './settingslink.css';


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
        onClick={() => rememberSettingsReturn(pathname + search)}
      >
        <Icon name="settings" size={12} />
        {children}
      </Link>
    </span>
  );
}

/**
 * The same link as an icon only, with the setting's name in its tooltip. Use it wherever a card, section or toolbar
 * also has an action or a link of its own, so the two never read as a pair of buttons.
 * `corner` puts it in the top right corner of the element it sits directly in.
 */
export function SettingsCog({ to, name, reason, corner = false }: { /** As for SettingsLink. */ to: string; /** The setting's name, such as "Refund rules". */ name: string; /** One short sentence added to the tooltip. */ reason?: string; corner?: boolean }) {
  const { pathname, search } = useLocation();
  return (
    <span className={`cx-setcog ${corner ? 'is-corner' : ''}`}>
      <IconButton
        label={`${name} settings`}
        tooltip={`Settings: ${name}${reason ? `. ${reason}` : ''}`}
        icon={<Icon name="settings" />}
        variant="ghost"
        size="sm"
        href={`/pm/settings/${to}`}
        onClick={() => rememberSettingsReturn(pathname + search)}
      />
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
