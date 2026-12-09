import { Button } from '@astryxdesign/core/Button';
import type { CSSProperties, ReactNode } from 'react';
import { Icon } from './Icon';
import './states.css';

export function Skeleton({ width = '100%', height = 12, style }: { width?: number | string; height?: number; style?: CSSProperties }) {
  return <span className="cx-skeleton" style={{ width, height, ...style }} aria-hidden="true" />;
}

/** Announces loading once for screen readers, while skeleton shapes hold the layout. */
export function LoadingRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" className="cx-loading">
      <span className="cx-visually-hidden">Loading {label}</span>
      {children}
    </div>
  );
}

/** Empty states say what will appear and when. Never just "No data". */
export function EmptyView({
  icon = 'clipboard-list',
  title,
  body,
  action,
  compact = false,
}: {
  icon?: string;
  title: string;
  body: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`cx-empty ${compact ? 'cx-empty--compact' : ''}`}>
      <span className="cx-empty__icon">
        <Icon name={icon} size={compact ? 16 : 20} />
      </span>
      <div>
        <p className="cx-empty__title">{title}</p>
        <p className="cx-empty__body">{body}</p>
        {action && <div className="cx-empty__action">{action}</div>}
      </div>
    </div>
  );
}

export function ErrorView({ what, onRetry, compact = false }: { what: string; onRetry?: () => void; compact?: boolean }) {
  return (
    <div className={`cx-error ${compact ? 'cx-empty--compact' : ''}`} role="alert">
      <span className="cx-error__icon">
        <Icon name="triangle-warning" size={compact ? 16 : 20} />
      </span>
      <div>
        <p className="cx-empty__title">{what} didn't load</p>
        <p className="cx-empty__body">Your other numbers are unaffected. Try again, or check back in a few minutes.</p>
        {onRetry && (
          <div className="cx-empty__action">
            <Button label="Try again" variant="secondary" onClick={onRetry} icon={<Icon name="refresh" size={14} />} />
          </div>
        )}
      </div>
    </div>
  );
}

/** A decision or fact still to confirm. Stays visible on screen, as the brief requires. */
export function Replace({ children }: { children?: ReactNode }) {
  return <span className="cx-replace">[REPLACE{children ? `: ${children}` : ''}]</span>;
}

/** Footer note: every number on a mock page is sample data. */
export function SampleDataNote({ children }: { children?: ReactNode }) {
  return (
    <p className="cx-sample-note">
      <Icon name="info" size={12} />{' '}
      {children ?? 'Sample data for design review. All names and figures are made up.'}
    </p>
  );
}
