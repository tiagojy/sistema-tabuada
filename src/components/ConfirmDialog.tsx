
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/35 p-4 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-50 text-xl font-bold text-amber-600">
          !
        </div>
        <h2 id="confirm-title" className="mt-5 text-2xl font-bold tracking-tight text-slate-950">
          {title}
        </h2>
        <p className="mt-2 leading-7 text-slate-500">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:mt-7 sm:flex-row sm:justify-end">
          <button
            autoFocus
            onClick={onCancel}
            className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-50 sm:py-3"
          >
            Continuar praticando
          </button>
          <button
            onClick={onConfirm}
            className="rounded-xl bg-red-600 px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-red-700 sm:py-3"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
