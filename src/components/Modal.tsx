import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  /** Called for Escape, the close button and the system back gesture. */
  onClose: () => void;
  children: ReactNode;
  role?: 'dialog' | 'alertdialog';
}

/**
 * A native modal <dialog>: the browser makes the rest of the page inert and keeps
 * focus inside. Clicking the backdrop deliberately does nothing, so a stray tap
 * cannot throw away what was typed.
 */
export function Modal({ title, onClose, children, role = 'dialog' }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      dialog.close();
      // Return focus to whatever opened the dialog, or the page if it is gone.
      const target = opener?.isConnected && opener !== document.body ? opener : document.querySelector('main');
      target?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      role={role}
      aria-labelledby={titleId}
      className="sheet rise"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Some browsers close regardless of preventDefault; keep React in step.
      // The open check ignores the stale event from a development-mode remount.
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-7">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-xl font-semibold tracking-tight">
            {title}
          </h2>
          <button type="button" className="icon-btn -mr-2" onClick={onClose} aria-label="Close">
            <X size={20} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
