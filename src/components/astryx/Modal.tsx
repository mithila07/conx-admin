import type { ReactNode } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import './modal.css';

/*
 * The one modal shape: a title, the body, then the buttons on the right.
 * Astryx Dialog underneath (native <dialog>, focus moves to the title, Escape closes,
 * focus goes back to what opened it).
 */
type Props = {
  isOpen: boolean;
  /** Called when the dialog closes, whether from the close button, Escape or a footer button. */
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Buttons, secondary first then primary. */
  footer?: ReactNode;
  width?: number;
  /** Hide the close button, for a step that must finish (a save in progress). */
  isLocked?: boolean;
  children: ReactNode;
};

export function Modal({ isOpen, onClose, title, subtitle, footer, width = 560, isLocked = false, children }: Props) {
  const change = (open: boolean) => {
    if (!open && !isLocked) onClose();
  };
  return (
    <Dialog isOpen={isOpen} width={width} onOpenChange={change} padding={0}>
      <DialogHeader className="cx-modal__header" title={title} subtitle={subtitle} onOpenChange={isLocked ? undefined : change} />
      <div className="cx-modal__body">{children}</div>
      {footer && <div className="cx-modal__footer">{footer}</div>}
    </Dialog>
  );
}
