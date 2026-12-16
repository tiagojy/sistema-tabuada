import type { ReactNode } from "react";
import { CheckIcon } from "./icons";

/** Botão de escolha única (ordem, quantidade, formato...). Compacto no celular, altura fixa no computador. */
export function ChoiceButton({
  selected,
  children,
  onClick,
}: {
  selected: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={`flex h-12 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold transition-all max-desk:h-auto max-desk:min-h-12 max-desk:flex-wrap max-desk:gap-x-1.5 max-desk:gap-y-0 max-desk:px-3 max-desk:py-1.5 max-desk:text-center ${selected ? "border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"}`}
    >
      {selected && <CheckIcon />}
      {children}
    </button>
  );
}
