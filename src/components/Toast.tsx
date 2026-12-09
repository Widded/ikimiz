import { useEffect } from "react";

export type ToastMessage = {
  id: number;
  message: string;
};

type Props = {
  toast: ToastMessage | null;
  onClose: () => void;
};

export function Toast({ toast, onClose }: Props) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, 4500);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast__icon" aria-hidden="true">
        💌
      </span>
      <p className="toast__text">{toast.message}</p>
      <button type="button" className="toast__close" onClick={onClose} aria-label="Kapat">
        ×
      </button>
    </div>
  );
}
