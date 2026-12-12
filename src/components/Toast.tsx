import { useEffect } from "react";
import { CheckIcon, CloseIcon } from "./icons";

export const TOAST_DURATION_MS = 4000;

/** Aviso temporário de sucesso: some sozinho em cerca de 4 s e pode ser fechado. */
export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl bg-slate-900 py-3 pl-4 pr-2 text-sm font-bold text-white shadow-xl"
    >
      <span className="text-emerald-300">
        <CheckIcon />
      </span>
      <span className="flex-1">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar aviso"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
      >
        <CloseIcon />
      </button>
    </div>
  );
}
