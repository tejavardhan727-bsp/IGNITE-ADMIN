import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalShellProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function ModalShell({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-xl',
}: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1A1715]/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 dark:bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[92vh] w-full ${maxWidthClass} flex-col rounded-t-2xl border border-[rgba(26,23,21,0.1)] bg-white text-[#1A1715] sm:rounded-2xl dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17] dark:text-[#F5F1EB]`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#6B5E53]/25 sm:hidden" />

        <div className="flex items-start justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] px-5 py-4 sm:px-6 dark:border-[rgba(245,241,235,0.1)]">
          <div className="min-w-0">
            <h2 id="modal-title" className="font-display text-base font-semibold tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#6B5E53] transition-colors hover:bg-[#F3EFEA] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:bg-[#191614] dark:hover:text-[#F5F1EB]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5 pb-safe sm:px-6">{children}</div>
      </div>
    </div>
  );
}

export const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[rgba(26,23,21,0.14)] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1A1715] placeholder:text-[#6B5E53]/65 focus:border-[#7C5A43] focus:outline-none dark:border-[rgba(245,241,235,0.14)] dark:bg-[#12100E] dark:text-[#F5F1EB] dark:placeholder:text-[#A89B8E]/60 dark:focus:border-[#C49A7B]';

export const LABEL_CLASS =
  'mb-1.5 block text-xs font-medium text-[#6B5E53] dark:text-[#A89B8E]';
