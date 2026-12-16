import { useState } from "react";
import { FormatChoices } from "../../components/FormatChoices";
import { BackButton } from "../../components/Layout";
import { UnsavedProgressWarning } from "../../components/Notices";
import type { Operation, QuestionFormat } from "../../domain/types";
import { REVIEW_SIZE } from "../../domain/v3/review";

/** Texto "7 × 8, 8 × 7 e 6 × 9" com as operações que mais precisam de reforço. */
function describeExamples(examples: Operation[]): string {
  const items = examples.map((item) => `${item.factor} × ${item.multiplier}`);
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

/** v3 (RF32, RF39): configuração da Revisão personalizada (20 questões, sem cronômetro). */
export function ReviewConfigPage({
  examples,
  canSave,
  onBack,
  onStart,
}: {
  /** Algumas das operações que entrarão na revisão (as de maior dificuldade). */
  examples: Operation[];
  canSave: boolean;
  onBack: () => void;
  onStart: (format: QuestionFormat) => void;
}) {
  const [format, setFormat] = useState<QuestionFormat>("traditional");
  return (
    <main className="mx-auto w-full max-w-[820px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-10 desk:pb-20">
      <BackButton onClick={onBack} label="Voltar" />
      {!canSave && <UnsavedProgressWarning className="mt-4" />}
      <section className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_10px_40px_rgba(30,41,59,0.06)] sm:mt-6">
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-8 text-white sm:px-9">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-100">Revisão personalizada</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Reforce o que precisa</h1>
          <p className="mt-3 text-indigo-50">{REVIEW_SIZE} questões, sem cronômetro</p>
        </div>
        <div className="p-5 sm:p-9">
          <div className="rounded-2xl bg-amber-50 p-5">
            <p className="font-bold text-amber-900">Operações selecionadas para você</p>
            <p className="mt-1 text-sm leading-6 text-amber-800">
              Priorizamos contas que costumam causar dificuldade
              {examples.length > 0 && <>, como {describeExamples(examples)}</>}.
            </p>
          </div>
          <div className="mt-7">
            <h2 className="font-bold text-slate-900">Formato das questões</h2>
            <p className="mt-1 text-sm text-slate-500">Escolha como quer fazer esta revisão.</p>
            <div className="mt-4">
              <FormatChoices value={format} onChange={setFormat} />
            </div>
          </div>
          <button
            onClick={() => onStart(format)}
            className="mt-8 w-full rounded-xl bg-indigo-600 px-8 py-4 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700"
          >
            Começar revisão
          </button>
        </div>
      </section>
    </main>
  );
}
