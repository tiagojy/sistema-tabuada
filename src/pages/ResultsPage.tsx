import { calculatePercentage, getPerformanceBand, type PerformanceBand } from "../domain/scoring";
import { FirstResultNotice, NewRecordsBanner, UnlockedAchievements } from "../components/ResultsExtras";
import { UnsavedProgressWarning } from "../components/Notices";
import type { PracticeResult } from "../domain/types";
import type { RegisteredSession } from "../state/useAppStore";

const PERFORMANCE_MESSAGES: Record<PerformanceBand, string> = {
  none: "Nenhuma questão respondida",
  excellent: "Excelente trabalho! Você domina muito bem estas tabuadas.",
  good: "Bom trabalho! Continue praticando para ganhar ainda mais confiança.",
  needsPractice: "Cada tentativa ajuda a aprender. Revise as tabuadas e tente novamente.",
};

export function ResultsPage({
  result,
  onRestart,
  onReconfigure,
  onHome,
  outcome = null,
  canSave = true,
  onBackup,
}: {
  result: PracticeResult;
  /** O que a sessão registrada mudou (recordes e conquistas); null se não foi registrada. */
  outcome?: RegisteredSession | null;
  canSave?: boolean;
  onBackup?: () => void;
  onRestart: () => void;
  onReconfigure: () => void;
  onHome: () => void;
}) {
  const percentage = calculatePercentage(result.correct, result.errors);
  const message = PERFORMANCE_MESSAGES[getPerformanceBand(percentage)];

  return (
    <main className="mx-auto w-full max-w-[960px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-10 desk:pb-20 desk:pt-16">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_10px_40px_rgba(30,41,59,0.06)]">
        <div className="bg-indigo-600 px-5 py-8 text-center text-white sm:px-10 sm:py-11">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">
            Resultado da prática
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {percentage === null ? "Prática finalizada" : "Confira seu desempenho"}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-indigo-100">{message}</p>
        </div>

        <div className="p-5 sm:p-8 desk:p-10">
          {percentage === null ? (
            <div className="rounded-2xl bg-slate-50 py-12 text-center">
              <p className="text-xl font-bold text-slate-700">Nenhuma questão respondida</p>
              <p className="mt-2 text-sm text-slate-500">
                Comece uma nova prática quando estiver pronto.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
              <div className="rounded-2xl bg-slate-50 p-4 text-center sm:p-6">
                <p className="text-3xl font-bold text-slate-900">{result.total}</p>
                <p className="mt-1 text-sm font-semibold text-slate-500">Respondidas</p>
              </div>
              <div className="rounded-2xl bg-emerald-50 p-4 text-center sm:p-6">
                <p className="text-3xl font-bold text-emerald-700">{result.correct}</p>
                <p className="mt-1 text-sm font-semibold text-emerald-600">Acertos</p>
              </div>
              <div className="rounded-2xl bg-red-50 p-4 text-center sm:p-6">
                <p className="text-3xl font-bold text-red-700">{result.errors}</p>
                <p className="mt-1 text-sm font-semibold text-red-600">Erros</p>
              </div>
              <div className="rounded-2xl bg-indigo-50 p-4 text-center ring-1 ring-indigo-100 sm:p-6">
                <p className="text-3xl font-bold text-indigo-700">{percentage}%</p>
                <p className="mt-1 text-sm font-semibold text-indigo-600">Aproveitamento</p>
              </div>
            </div>
          )}

          {percentage !== null && !canSave && <UnsavedProgressWarning className="mt-5" />}
          {outcome && outcome.newRecords.length > 0 && (
            <div className="mt-5">
              <NewRecordsBanner records={outcome.newRecords} />
            </div>
          )}
          <UnlockedAchievements items={outcome?.unlocked ?? []} />
          {outcome?.showFirstResultNotice && onBackup && <FirstResultNotice onBackup={onBackup} />}

          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 desk:mt-9">
            <button
              onClick={onRestart}
              className="rounded-xl bg-indigo-600 px-6 py-4 sm:col-span-2 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700"
            >
              Nova prática com a mesma configuração
            </button>
            <button
              onClick={onReconfigure}
              className="rounded-xl border border-slate-200 px-6 py-3.5 text-sm font-bold text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              Nova prática (reconfigurar)
            </button>
            <button
              onClick={onHome}
              className="rounded-xl border border-slate-200 px-6 py-3.5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Voltar ao início
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
