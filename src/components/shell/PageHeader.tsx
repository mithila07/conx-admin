import type { ReactNode } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '../ui/Icon';
import './pageheader.css';

type Props = {
  title: string;
  /** Not shown (pharmacy counter pass: no intro lines). Kept so callers needn't change. */
  subtitle?: string;
  /** The page's single PeriodControl. */
  period?: ReactNode;
  /** Defaults to one Export menu. Pass null to hide. */
  actions?: ReactNode | null;
};

export function ExportMenu() {
  return (
    <DropdownMenu
      button={{ label: 'More', variant: 'ghost', isIconOnly: true, icon: <Icon name="menu-dots" size={16} /> }}
      items={[{ label: 'Download as CSV' }, { label: 'Download as PDF' }]}
    />
  );
}

export function PageHeader({ title, period, actions }: Props) {
  return (
    <div className="cx-page-header">
      <div className="cx-page-header__text">
        <h1 className="cx-page-header__title">{title}</h1>
      </div>
      <div className="cx-page-header__controls">
        {period}
        {actions === undefined ? <ExportMenu /> : actions}
      </div>
    </div>
  );
}
