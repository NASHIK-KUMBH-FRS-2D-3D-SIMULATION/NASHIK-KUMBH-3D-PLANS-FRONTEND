import { Brand } from './Brand.jsx';
import { Button } from './Button.jsx';

/**
 * Accessible modal dialog shell.
 * @param {{
 *   open: boolean,
 *   title: string,
 *   onClose: () => void,
 *   actions?: import('react').ReactNode,
 *   children?: import('react').ReactNode,
 *   ariaLabel?: string,
 * }} props
 */
export function Modal({ open, title, onClose, actions, children, ariaLabel }) {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mbox">
        <div className="mhead">
          <Brand variant="compact" />
          <h2>{title}</h2>
          <span className="sp" />
          {actions}
          <Button icon="x" title="Close" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="mbody">{children}</div>
      </div>
    </div>
  );
}
