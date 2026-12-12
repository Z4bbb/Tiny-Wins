import { useRef, useState, type ReactNode } from 'react';
import { errorMessage } from './actions';
import { Modal } from './Modal';

interface Props {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

/** For destructive actions. Focus starts on Cancel. */
export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel }: Props) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  async function confirm() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (cause) {
      setError(errorMessage(cause, 'That didn’t work. Nothing was changed; please try again.'));
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal title={title} role="alertdialog" onClose={onCancel}>
      <div className="text-soft space-y-3 leading-relaxed">{children}</div>
      {error && (
        <p role="alert" className="bg-danger-tint text-danger rounded-soft mt-4 px-3.5 py-2.5 text-sm">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-quiet" onClick={onCancel} data-autofocus>
          Cancel
        </button>
        <button type="button" className="btn-danger" onClick={confirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
