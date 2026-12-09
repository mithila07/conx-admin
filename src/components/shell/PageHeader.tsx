import type { ReactNode } from 'react';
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

export function PageHeader({ title, subtitle, period, actions }: Props) {
  return (
    <div className="cx-page-header">
      <div className="cx-page-header__text">
        <h1 className="cx-page-header__title">{title}</h1>
        <p className="cx-page-header__subtitle">{subtitle}</p>
      </div>
      <div className="cx-page-header__controls">
        {period}
        {actions === undefined ? <ExportMenu /> : actions}
      </div>
    </div>
  );
}
