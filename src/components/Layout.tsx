import type { Profile } from "../domain/v2/types";
import { Avatar } from "./Avatar";
import { ArrowLeftIcon } from "./icons";

function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex items-center gap-3 text-left max-desk:min-h-11"
      aria-label="Ir para o início"
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm shadow-indigo-200 transition-transform group-hover:-rotate-3">
        ×
      </span>
      <span className="text-lg font-bold tracking-tight text-slate-900">Tabuada Clara</span>
    </button>
  );
}

export function Header({
  onHome,
  profile,
  onProgress,
}: {
  onHome: () => void;
  profile?: Profile | null;
  onProgress?: () => void;
}) {
  return (
    <header className="border-b border-slate-200/80 bg-white/90">
      <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between gap-3 px-4 sm:h-20 sm:px-6">
        <Brand onClick={onHome} />
        {profile && onProgress ? (
          <button
            onClick={onProgress}
            aria-label={`Abrir Meu progresso (${profile.nickname})`}
            className="flex min-h-11 items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-indigo-50 sm:gap-3 sm:pr-4"
          >
            <Avatar nickname={profile.nickname} color={profile.color} size="small" />
            <span className="hidden text-left sm:block">
              <span className="block text-xs font-semibold text-slate-500">Meu progresso</span>
              <span className="block max-w-36 truncate text-sm font-bold text-slate-800">
                {profile.nickname}
              </span>
            </span>
          </button>
        ) : (
          <span className="hidden rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 min-[420px]:block sm:px-4 sm:py-2 sm:text-sm">
            Aprenda no seu ritmo
          </span>
        )}
      </div>
    </header>
  );
}

export function BackButton({
  onClick,
  label = "Voltar ao início",
}: {
  onClick: () => void;
  /** v3: "Voltar" quando a tela anterior não é o início (escolha do desafio, Prática). */
  label?: string;
}) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-sm font-semibold text-slate-600 transition-colors hover:text-indigo-700 max-desk:min-h-11"
    >
      <ArrowLeftIcon />
      {label}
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
      <h1 className="text-3xl font-bold tracking-[-0.035em] text-slate-950 sm:text-4xl">{title}</h1>
      <p className="mt-3 text-base leading-7 text-slate-500">{description}</p>
    </div>
  );
}
