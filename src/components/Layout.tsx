import { ArrowLeftIcon } from "./icons";

function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex items-center gap-3 text-left"
      aria-label="Ir para o início"
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm shadow-indigo-200 transition-transform group-hover:-rotate-3">
        ×
      </span>
      <span className="text-lg font-bold tracking-tight text-slate-900">Tabuada Clara</span>
    </button>
  );
}

export function Header({ onHome }: { onHome: () => void }) {
  return (
    <header className="border-b border-slate-200/80 bg-white/90">
      <div className="mx-auto flex h-20 w-full max-w-[1240px] items-center justify-between px-6">
        <Brand onClick={onHome} />
        <span className="rounded-full bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
          Aprenda no seu ritmo
        </span>
      </div>
    </header>
  );
}

export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-sm font-semibold text-slate-600 transition-colors hover:text-indigo-700"
    >
      <ArrowLeftIcon />
      Voltar ao início
    </button>
  );
}

export function PageTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
        {eyebrow}
      </p>
      <h1 className="text-4xl font-bold tracking-[-0.035em] text-slate-950">{title}</h1>
      <p className="mt-3 text-base leading-7 text-slate-500">{description}</p>
    </div>
  );
}
