import type { ReactNode } from "react";
import { BookIcon, PencilIcon } from "../components/icons";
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
  accent: "indigo" | "sky";
}) {
  const styles =
    accent === "indigo"
      ? "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600"
      : "bg-sky-50 text-sky-600 group-hover:bg-sky-600";

  return (
    <button
      onClick={onClick}
      className="group relative flex min-h-64 flex-col rounded-3xl border border-slate-200 bg-white p-8 text-left shadow-[0_10px_40px_rgba(30,41,59,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_18px_50px_rgba(79,70,229,0.12)]"
    >
      <span
        className={`grid h-14 w-14 place-items-center rounded-2xl transition-colors group-hover:text-white ${styles}`}
      >
        {icon}
      </span>
      <h2 className="mt-7 text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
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

export function HomePage({ navigate }: { navigate: (page: Page) => void }) {
  return (
    <main className="mx-auto w-full max-w-[1080px] px-6 pb-20 pt-24">
      <section className="mx-auto max-w-3xl text-center">
        <span className="inline-flex rounded-full bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
          Matemática simples, aprendizado claro
        </span>
        <h1 className="mt-7 text-6xl font-bold leading-[1.05] tracking-[-0.055em] text-slate-950">
          Multiplicar ficou <span className="text-indigo-600">mais fácil.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-500">
          Estude as tabuadas de 1 a 10 e pratique com exercícios configurados do seu jeito.
        </p>
      </section>

      <section className="mt-16 grid grid-cols-2 gap-6" aria-label="Escolha como aprender">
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
      </section>
    </main>
  );
}
