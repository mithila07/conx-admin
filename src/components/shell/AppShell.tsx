import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SideNav } from './SideNav';
import { TopBar, type ShellUser } from './TopBar';
import type { NavConfig } from './nav';
import { fade } from '../../lib/motion';
import './appshell.css';

type Props = {
  /** Sets data-workspace on <html>, which switches the token layer. */
  workspace: 'admin' | 'clinical';
  nav: NavConfig;
  activeId: string;
  switcher: ReactNode;
  user: ShellUser;
  children: ReactNode;
  /** For the component check screen: start collapsed. */
  defaultCollapsed?: boolean;
};

const STORAGE_KEY = 'conx.sidebar.collapsed';

export function AppShell({ workspace, nav, activeId, switcher, user, children, defaultCollapsed }: Props) {
  const reduce = useReducedMotion();
  const [collapsed, setCollapsed] = useState<boolean>(
    () => defaultCollapsed ?? localStorage.getItem(STORAGE_KEY) === '1',
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    document.documentElement.dataset.workspace = workspace;
  }, [workspace]);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem(STORAGE_KEY, c ? '0' : '1');
      return !c;
    });
  };

  // Drawer: Escape closes, focus moves into it on open
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false);
    window.addEventListener('keydown', onKey);
    requestAnimationFrame(() => drawerRef.current?.querySelector<HTMLElement>('a, button')?.focus());
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  return (
    <div className={`cx-shell ${collapsed ? 'is-collapsed' : ''}`}>
      <a className="cx-skip" href="#main">
        Skip to content
      </a>

      <aside className="cx-shell__sidebar">
        <SideNav nav={nav} activeId={activeId} collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </aside>

      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              className="cx-shell__scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={fade}
              onClick={() => setDrawerOpen(false)}
            />
            <motion.div
              ref={drawerRef}
              className="cx-shell__drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              initial={reduce ? { opacity: 0 } : { x: '-100%' }}
              animate={reduce ? { opacity: 1 } : { x: 0 }}
              exit={reduce ? { opacity: 0 } : { x: '-100%' }}
              transition={reduce ? fade : { type: 'spring', bounce: 0, duration: 0.3 }}
            >
              <SideNav
                nav={nav}
                activeId={activeId}
                collapsed={false}
                onNavigate={() => setDrawerOpen(false)}
                instance="drawer"
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className="cx-shell__main">
        <TopBar
          switcher={switcher}
          user={user}
          onOpenMenu={() => setDrawerOpen(true)}
        />
        <main id="main" className="cx-shell__content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
