import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from '../ui/Icon';

type Props = {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons, right aligned. */
  footer: ReactNode;
  saving?: boolean;
  /** Shown above the buttons when a save fails. */
  error?: string | null;
  /** Review screen only: render in place, without the overlay. */
  inline?: boolean;
};

/**
 * A panel from the right for short tasks, so the list stays in view behind it.
 * Built on the native dialog: focus stays inside, Escape closes, focus returns to the opener.
 * Astryx has no side sheet, so this one is custom.
 */
export function SideSheet({ open, title, subtitle, onClose, children, footer, saving = false, error, inline = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d || inline) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open, inline]);

  const body = (
    <>
      <header className="cx-sheet__head">
        <div>
          <h2 id={id} className="cx-sheet__title">
            {title}
          </h2>
          {subtitle && <p className="cx-sheet__subtitle">{subtitle}</p>}
        </div>
        <button type="button" className="cx-sheet__close" onClick={onClose} aria-label="Close" disabled={saving}>
          <Icon name="cross-small" size={18} />
        </button>
      </header>
      <div className="cx-sheet__body" aria-busy={saving}>
        {children}
      </div>
      <footer className="cx-sheet__foot">
        {error && (
          <p className="cx-sheet__error" role="alert">
            <Icon name="triangle-warning" size={14} /> {error}
          </p>
        )}
        <div className="cx-sheet__actions">{footer}</div>
      </footer>
    </>
  );

  if (inline) {
    return (
      <div className="cx-sheet is-inline" role="group" aria-labelledby={id}>
        {body}
      </div>
    );
  }

  return (
    <dialog
      ref={ref}
      className="cx-sheet"
      aria-labelledby={id}
      onClose={onClose}
      onCancel={(e) => saving && e.preventDefault()}
      onClick={(e) => e.target === ref.current && !saving && onClose()}
    >
      {open && body}
    </dialog>
  );
}
