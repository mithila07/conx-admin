import type { ReactNode } from 'react';
import { Avatar } from '@astryxdesign/core/Avatar';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '../ui/Icon';
import './topbar.css';

export type ShellUser = { name: string; role: string; initials: string };

type Props = {
  /** The ContextSwitcher for this workspace. */
  switcher: ReactNode;
  user: ShellUser;
  onOpenMenu?: () => void;
};

export function TopBar({ switcher, user, onOpenMenu }: Props) {
  return (
    <header className="cx-topbar">
      {onOpenMenu && (
        <button type="button" className="cx-topbar__menu" onClick={onOpenMenu} aria-label="Open menu">
          <Icon name="burger-menu" size={18} />
        </button>
      )}

      <div className="cx-topbar__actions">
        <div className="cx-topbar__switcher">{switcher}</div>
        <DropdownMenu
          button={{ label: 'Help and support', variant: 'ghost', isIconOnly: true, icon: <Icon name="interrogation" size={16} /> }}
          items={[
            { label: 'Help and FAQ', icon: <Icon name="interrogation" size={14} /> },
            { label: 'Report an issue', icon: <Icon name="comment" size={14} /> },
            { label: 'Request a feature', icon: <Icon name="bulb" size={14} /> },
          ]}
        />

        <DropdownMenu
          renderTrigger={(trigger) => (
            <button type="button" className="cx-topbar__account" {...trigger} aria-label={`Account: ${user.name}, ${user.role}`}>
              <span aria-hidden="true">
                <Avatar name={user.name} size="sm" alt="" />
              </span>
              <span className="cx-topbar__account-text">
                <span className="cx-topbar__account-name">{user.name}</span>
                <span className="cx-topbar__account-role">{user.role}</span>
              </span>
              <Icon name="angle-small-down" size={14} className="cx-topbar__chevron" />
            </button>
          )}
          items={[
            { label: 'Your profile', icon: <Icon name="user" size={14} /> },
            { label: 'Sign out', icon: <Icon name="exit" size={14} /> },
          ]}
        />
      </div>
    </header>
  );
}
