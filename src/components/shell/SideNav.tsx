import { motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { spring } from '../../lib/motion';
import type { NavConfig, NavItem } from './nav';
import logoUrl from '../../assets/conx-logo-white.svg';
import markUrl from '../../assets/conx-mark-white.svg';
import './sidenav.css';

type Props = {
  nav: NavConfig;
  activeId: string;
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
  /** Distinguishes marker animations when two navs are mounted (desktop and drawer). */
  instance?: string;
};

export function SideNav({ nav, activeId, collapsed, onToggleCollapsed, onNavigate, instance = 'desktop' }: Props) {
  const reduce = useReducedMotion();

  const renderItem = (item: NavItem) => {
    const active = item.id === activeId;
    return (
      <li key={item.id}>
        <Link
          to={item.href}
          className={`cx-nav__item ${active ? 'is-active' : ''}`}
          aria-current={active ? 'page' : undefined}
          aria-label={collapsed ? (item.badge ? `${item.label}, ${item.badge.label}` : item.label) : undefined}
          title={collapsed ? item.label : undefined}
          onClick={onNavigate}
        >
          {active && (
            <motion.span
              layoutId={`nav-marker-${instance}`}
              className="cx-nav__selected"
              transition={reduce ? { duration: 0 } : spring}
              aria-hidden="true"
            >
              <span className="cx-nav__marker" />
            </motion.span>
          )}
          <Icon name={item.icon} size={16} className="cx-nav__icon" />
          <span className="cx-nav__label">{item.label}</span>
          {item.badge && (
            <span
              className={`cx-nav__badge cx-num ${item.badge.tone === 'critical' ? 'is-critical' : ''}`}
              aria-label={item.badge.label}
              title={item.badge.label}
            >
              {item.badge.count}
            </span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <nav className={`cx-nav ${collapsed ? 'is-collapsed' : ''}`} aria-label="Main menu">
      <div className="cx-nav__brand">
        <img src={collapsed ? markUrl : logoUrl} alt="ConX" className="cx-nav__logo" />
      </div>

      <div className="cx-nav__scroll">
        {nav.groups.map((group) => (
          <div key={group.id} className="cx-nav__group">
            {group.label &&
              (collapsed ? (
                <hr className="cx-nav__divider" aria-hidden="true" />
              ) : (
                <p className="cx-nav__group-label" id={`nav-group-${instance}-${group.id}`}>
                  {group.label}
                </p>
              ))}
            <ul
              className="cx-nav__list"
              aria-labelledby={group.label && !collapsed ? `nav-group-${instance}-${group.id}` : undefined}
            >
              {group.items.map(renderItem)}
            </ul>
          </div>
        ))}
      </div>

      <div className="cx-nav__footer">
        <ul className="cx-nav__list">{nav.footer.map(renderItem)}</ul>
        {onToggleCollapsed && (
          <button
            type="button"
            className="cx-nav__item cx-nav__collapse"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand menu' : undefined}
          >
            <Icon name={collapsed ? 'angle-double-small-right' : 'angle-double-small-left'} size={16} className="cx-nav__icon" />
            <span className="cx-nav__label">Collapse menu</span>
          </button>
        )}
      </div>
    </nav>
  );
}
