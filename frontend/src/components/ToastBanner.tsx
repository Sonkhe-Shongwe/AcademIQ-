import { useEffect, useState } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info';
}

const TOAST_EVENT = 'academiq:toast';

export function notifyToast(text: string, tone: 'success' | 'info' = 'success') {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { text, tone } }));
}

export function ToastRegion() {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    let seq = 0;
    let timer: number | undefined;
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent).detail as { text: string; tone?: 'success' | 'info' } | undefined;
      if (!detail?.text) return;
      const next: ToastMessage = { id: ++seq, text: detail.text, tone: detail.tone ?? 'success' };
      setToast(next);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setToast((cur) => (cur?.id === next.id ? null : cur)), 3200);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      window.clearTimeout(timer);
    };
  }, []);

  if (!toast) return null;

  return (
    <div className="v2-toast" role="status" aria-live="polite" data-tone={toast.tone}>
      {toast.tone === 'success' ? (
        <CheckCircle2 size={16} aria-hidden="true" style={{ color: 'var(--success)' }} />
      ) : (
        <Info size={16} aria-hidden="true" style={{ color: 'var(--royal)' }} />
      )}
      <span>{toast.text}</span>
      <button
        type="button"
        className="icon-button"
        aria-label="Dismiss notification"
        onClick={() => setToast(null)}
        style={{ width: 26, height: 26, minHeight: 26, border: 0, background: 'transparent' }}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
