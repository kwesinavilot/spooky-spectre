import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from '@specter/ui';

/**
 * Confirm dialog for a destructive action (design steering §6C, §11). A real <dialog> shown as a modal,
 * so focus stays inside and Esc closes it. Cancel has the default focus. Focus returns to the trigger.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    } else if (!open && d.open) {
      d.close();
      (opener.current as HTMLElement | null)?.focus?.();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="w-[min(420px,calc(100vw-32px))] rounded-card border border-line bg-surface p-4 text-fg shadow-[0_18px_40px_rgba(0,0,0,.45)] backdrop:bg-black/60"
    >
      <h2 id="confirm-title" className="text-h3 font-semibold">
        {title}
      </h2>
      {body ? <div className="mt-2 text-small text-muted">{body}</div> : null}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {/* showModal() focuses the autofocus element: Cancel is the default (design steering §6C). */}
        <Button variant="quiet" onClick={onCancel} autoFocus>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
