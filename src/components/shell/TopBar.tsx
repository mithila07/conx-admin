import type { ReactNode } from 'react';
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
        <s-button variant="tertiary" icon="question-circle" accessibilityLabel="Help and support" commandFor="cx-help-menu" />
        <s-menu id="cx-help-menu" accessibilityLabel="Help">
          <s-button icon="question-circle">Help and FAQ</s-button>
          <s-button icon="chat">Report an issue</s-button>
          <s-button icon="lightbulb">Request a feature</s-button>
        </s-menu>

        <button type="button" className="cx-topbar__account" {...{ commandfor: 'cx-account-menu' }} aria-haspopup="menu">
          <s-avatar initials={user.initials} size="small" alt="" />
          <span className="cx-topbar__account-text">
            <span className="cx-topbar__account-name">{user.name}</span>
            <span className="cx-topbar__account-role">{user.role}</span>
          </span>
          <Icon name="angle-small-down" size={14} className="cx-topbar__chevron" />
        </button>
        <s-menu id="cx-account-menu" accessibilityLabel="Account">
          <s-button icon="profile">Your profile</s-button>
          <s-button icon="exit">Sign out</s-button>
        </s-menu>
      </div>
    </header>
  );
}
