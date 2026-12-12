import type { ReactNode } from "react";
import { AlertIcon, CloseIcon } from "./icons";

/** Faixa fixa no topo para avisos que não podem ser ignorados (RF44, RF45). Pode ser dispensada. */
export function TopBanner({
  children,
  onDismiss,
}: {
  children: ReactNode;
  onDismiss: () => void;
}) {
  return (
    <div role="alert" className="border-b border-amber-200 bg-amber-50 text-amber-950">
      <div className="mx-auto flex max-w-[1240px] items-start gap-3 px-4 py-3 text-sm leading-6 sm:px-6">
        <span className="mt-1 shrink-0 text-amber-600">
          <AlertIcon />
        </span>
        <div className="flex-1">{children}</div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dispensar aviso"
          className="-my-1 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-amber-800 hover:bg-amber-100"
        >
          <CloseIcon />
        </button>
      </div>
    </div>
  );
}

/** RNF15: aviso claro, antes de começar e nos resultados, de que o progresso não será salvo. */
export function UnsavedProgressWarning({ className = "" }: { className?: string }) {
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900 ${className}`}
    >
      <span className="mt-1 shrink-0 text-amber-600">
        <AlertIcon />
      </span>
      <p>
        <strong className="font-bold">Seu progresso não está sendo salvo.</strong> O navegador não
        permite guardar dados neste momento, então tudo será perdido ao fechar ou atualizar a página.
      </p>
    </div>
  );
}
