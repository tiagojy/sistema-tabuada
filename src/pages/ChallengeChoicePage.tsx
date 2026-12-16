import type { ReactNode } from "react";
import { BoltIcon, StopwatchIcon } from "../components/icons";
import { BackButton } from "../components/Layout";

function ChoiceCard({
  icon,
  title,
  description,
  detail,
  color,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  detail: string;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex min-h-52 flex-col rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-[0_10px_40px_rgba(30,41,59,0.05)] transition-all hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_18px_50px_rgba(79,70,229,0.12)] md:min-h-64 md:p-8"
    >
      <span className={`grid h-14 w-14 place-items-center rounded-2xl ${color}`}>{icon}</span>
      <h2 className="mt-5 text-2xl font-bold text-slate-900 md:mt-7">{title}</h2>
      <p className="mt-2 leading-7 text-slate-500">{description}</p>
      <span className="mt-auto flex w-full items-center justify-between pt-7 text-sm font-bold text-indigo-600">
        {detail}
        <span className="text-xl transition-transform group-hover:translate-x-1" aria-hidden="true">
          →
        </span>
      </span>
    </button>
  );
}

/** v3 (RF01–RF03): o cartão "Desafio" abre a escolha entre Por tempo e Velocidade. */
export function ChallengeChoicePage({
  onBack,
  onChoose,
}: {
  onBack: () => void;
  onChoose: (mode: "timed" | "speed") => void;
}) {
  return (
    <main className="mx-auto w-full max-w-[1000px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-10 desk:pb-20">
      <BackButton onClick={onBack} label="Voltar" />
      <div className="mt-5 max-w-2xl sm:mt-7">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">Modo desafio</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Escolha seu desafio</h1>
        <p className="mt-3 leading-7 text-slate-500">Corra contra o relógio do jeito que preferir.</p>
      </div>
      <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 desk:mt-10">
        <ChoiceCard
          icon={<StopwatchIcon />}
          title="Por tempo"
          description="Acerte o máximo possível no tempo escolhido."
          detail="Escolher duração"
          color="bg-violet-50 text-violet-600"
          onClick={() => onChoose("timed")}
        />
        <ChoiceCard
          icon={<BoltIcon />}
          title="Velocidade"
          description="Responda a todas as questões no menor tempo."
          detail="Configurar desafio"
          color="bg-indigo-50 text-indigo-600"
          onClick={() => onChoose("speed")}
        />
      </section>
    </main>
  );
}
