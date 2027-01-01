import { Collapsible } from '@astryxdesign/core/Collapsible';
import { SideNavCollapseButton } from '@astryxdesign/core/SideNav';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { spring } from '../../lib/motion';
import type { NavConfig, NavGroup, NavItem } from './nav';
import logoUrl from '../../assets/conx-logo-white.svg';
import markUrl from '../../assets/conx-mark-white.svg';
import './sidenav.css';

const FOLDED = 'conx.sidebar.folded';
/** Heights from sidenav.css: an item with its gap, a heading, the space between sections. */
const ITEM = 38;
const HEADING = 30;
const GAP = 12;
const heightOf = (groups: NavGroup[]) => groups.reduce((h, g) => h + g.items.length * ITEM + (g.label ? HEADING : 0) + GAP, -GAP);

/** Which sections this person has opened or folded, kept in their browser. */
function useFolded() {
  const [choice, setChoice] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(FOLDED) ?? '{}');
    } catch {
      return {};
    }
  });
  const choose = (id: string, folded: boolean) => {
    const next = { ...choice, [id]: folded };
    localStorage.setItem(FOLDED, JSON.stringify(next));
    setChoice(next);
  };
  return [choice, choose] as const;
}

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
  const toggleRef = useRef<HTMLButtonElement>(null);
  const reduce = useReducedMotion();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(Infinity);
  const [choice, choose] = useFolded();
  const tight = heightOf(nav.groups) > room;
  const activeGroup = nav.groups.find((g) => g.items.some((i) => i.id === activeId))?.id;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const seen = new ResizeObserver(() => setRoom(el.clientHeight));
    seen.observe(el);
    return () => {
      seen.disconnect();
    };
  }, []);

  // The page you're on is always in view in the menu
  useEffect(() => {
    scrollRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
  }, [activeId, room, collapsed]);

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
        {onToggleCollapsed && (
          <>
            <SideNavCollapseButton collapsible={{ isCollapsed: collapsed, onCollapsedChange: onToggleCollapsed }} label="Main menu" ref={toggleRef} className="cx-nav__toggle" />
            <Tooltip anchorRef={toggleRef} placement="end" content={collapsed ? 'Expand menu' : 'Collapse menu'} />
          </>
        )}
      </div>

      <div className="cx-nav__scroll" ref={scrollRef}>
        {nav.groups.map((group) => {
          const list = (
            <ul className="cx-nav__list" aria-label={group.label}>
              {group.items.map(renderItem)}
            </ul>
          );
          if (!group.label || collapsed)
            return (
              <div key={group.id} className="cx-nav__group">
                {group.label && <hr className="cx-nav__divider" aria-hidden="true" />}
                {list}
              </div>
            );
          // The section you're in stays open; the rest open and fold from their heading
          const here = group.id === activeGroup;
          const open = here || !(choice[group.id] ?? (!!group.foldFirst && tight));
          const badges = group.items.flatMap((i) => i.badge ?? []);
          const waiting = badges.reduce((n, b) => n + b.count, 0);
          return (
            <Collapsible
              key={group.id}
              className={`cx-nav__group cx-nav__fold ${here ? 'is-here' : ''}`}
              isOpen={open}
              isDisabled={here}
              onOpenChange={(o) => choose(group.id, !o)}
              trigger={
                <span className="cx-nav__group-label">
                  {group.label}
                  {!open && waiting > 0 && (
                    <span className={`cx-nav__badge cx-num ${badges.some((b) => b.tone === 'critical') ? 'is-critical' : ''}`} title={badges.map((b) => b.label).join(', ')}>
                      {waiting}
                      <span className="cx-visually-hidden"> waiting</span>
                    </span>
                  )}
                </span>
              }
            >
              {list}
            </Collapsible>
          );
        })}
      </div>

      <div className="cx-nav__footer">
        <ul className="cx-nav__list">{nav.footer.map(renderItem)}</ul>
      </div>
    </nav>
  );
}
