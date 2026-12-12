import type { ReactNode } from "react";
import { Avatar } from "../components/Avatar";
import { BookIcon, ChallengeIcon, ChartIcon, PencilIcon } from "../components/icons";
import type { Profile } from "../domain/v2/types";
import type { Page } from "../types";

function ActionCard({
  icon,
  title,
  description,
  detail,
  onClick,
  accent,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  detail: string;
  onClick: () => void;
  accent: "indigo" | "sky" | "violet";
}) {
  const styles =
    accent === "indigo"
      ? "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600"
      : accent === "sky"
        ? "bg-sky-50 text-sky-600 group-hover:bg-sky-600"
        : "bg-violet-50 text-violet-600 group-hover:bg-violet-600";

  return (
    <button
      onClick={onClick}
      className="group relative flex min-h-52 flex-col rounded-3xl border border-slate-200 bg-white p-6 text-left md:min-h-64 md:p-8 shadow-[0_10px_40px_rgba(30,41,59,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_18px_50px_rgba(79,70,229,0.12)]"
    >
      <span
        className={`grid h-14 w-14 place-items-center rounded-2xl transition-colors group-hover:text-white ${styles}`}
      >
        {icon}
      </span>
      <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 md:mt-7">{title}</h2>
      <p className="mt-2 max-w-md text-base leading-7 text-slate-500">{description}</p>
      <span className="mt-auto flex w-full items-center justify-between pt-7 text-sm font-bold text-indigo-600">
        {detail}
        <span className="text-xl transition-transform group-hover:translate-x-1" aria-hidden="true">
          →
        </span>
      </span>
    </button>
  );
}

export function HomePage({
  navigate,
  profile,
}: {
  navigate: (page: Page) => void;
  profile: Profile | null;
}) {
  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-16 desk:pb-20 desk:pt-24">
      <section className="mx-auto max-w-3xl text-center">
        <span className="inline-flex max-w-full rounded-full bg-indigo-50 px-4 py-2 text-center text-xs font-semibold text-indigo-700 sm:text-sm">
          Matemática simples, aprendizado claro
        </span>
        <h1 className="mt-6 text-4xl font-bold leading-[1.08] tracking-[-0.05em] text-slate-950 min-[400px]:text-5xl sm:mt-7 desk:text-6xl desk:leading-[1.05] desk:tracking-[-0.055em]">
          Multiplicar ficou <span className="text-indigo-600">mais fácil.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-500 sm:mt-6 sm:text-lg sm:leading-8">
          Estude as tabuadas de 1 a 10, pratique do seu jeito e supere seus próprios recordes.
        </p>
      </section>

      <section className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5 desk:mt-16 desk:gap-6" aria-label="Escolha como aprender">
        <ActionCard
          icon={<BookIcon />}
          title="Estudar"
          description="Consulte todas as tabuadas ou concentre-se em um número específico."
          detail="Ver tabuadas"
          onClick={() => navigate("study")}
          accent="indigo"
        />
        <ActionCard
          icon={<PencilIcon />}
          title="Praticar"
          description="Escolha as tabuadas, a ordem e quantas questões você quer responder."
          detail="Configurar prática"
          onClick={() => navigate("practice")}
          accent="sky"
        />
        <ActionCard
          icon={<ChallengeIcon />}
          title="Desafio"
          description="Teste sua agilidade com questões rápidas contra o relógio e acompanhe seus recordes."
          detail="Começar desafio"
          onClick={() => navigate("challenge")}
          accent="violet"
        />
      </section>

      {/* RF07: atalho para "Meu progresso" */}
      <div className="mt-6 flex justify-center">
        <button
          onClick={() => navigate("progress")}
          className="inline-flex min-h-12 items-center gap-3 rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-bold text-slate-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
        >
          {profile ? (
            <>
              <Avatar nickname={profile.nickname} color={profile.color} size="small" />
              Meu progresso
            </>
          ) : (
            <>
              <ChartIcon />
              Meu progresso
            </>
          )}
        </button>
      </div>
    </main>
  );
}
