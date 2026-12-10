import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export type ToastVariant = 'info' | 'success' | 'error';

interface ToastProps {
  message: string | null;
  variant?: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}

export default function Toast({
  message,
  variant = 'info',
  actionLabel,
  onAction,
  onDismiss,
}: ToastProps) {
  if (!message) return null;

  const isError = variant === 'error';

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 max-w-[92vw] animate-theater-modal">
      <div
        role={isError ? 'alert' : 'status'}
        aria-live="polite"
        className={`apple-glass flex items-center gap-2.5 rounded-[36px] px-5 py-2.5 text-[13px] border whitespace-nowrap ${
          isError
            ? 'border-[#b64400] text-[#ffffff]'
            : 'border-[#86868b]/30 text-[#f5f5f7]'
        }`}
      >
        {variant === 'success' && <CheckCircle2 size={15} className="shrink-0 text-[#2997ff]" />}
        {variant === 'error' && <AlertCircle size={15} className="shrink-0 text-[#b64400]" />}
        {variant === 'info' && <Info size={15} className="shrink-0 text-[#2997ff]" />}

        <span>{message}</span>

        {actionLabel && onAction && (
          <button
            type="button"
            onClick={() => {
              onAction();
              onDismiss();
            }}
            className="text-[#2997ff] hover:underline cursor-pointer ml-1"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
