import { NewRecordsBanner, UnlockedAchievements, FirstResultNotice } from "../../components/ResultsExtras";
import { UnsavedProgressWarning } from "../../components/Notices";
import type { Operation, PracticeResult } from "../../domain/types";
import { calculatePercentage } from "../../domain/scoring";
import { getResult } from "../../domain/operations";
import type { RegisteredSession } from "../../state/useAppStore";

function reviewMessage(percentage: number): string {
  if (percentage >= 90) return "Excelente revisão! Você está transformando dificuldades em pontos fortes.";
  if (percentage >= 60) return "Bom trabalho! Continue revisando para ganhar ainda mais confiança.";
  return "Cada tentativa ajuda a aprender. Essas operações merecem mais um pouco de atenção.";
}

/** v3 (RF36): resultados da Revisão, com as operações para continuar treinando. */
export function ReviewResultsPage({
  result,
  missed,
  outcome,
  canSave,
  onNewReview,
  onHome,
  onProgress,
  onBackup,
}: {
  result: PracticeResult;
  missed: Operation[];
  outcome: RegisteredSession | null;
  canSave: boolean;
  onNewReview: () => void;
  onHome: () => void;
  onProgress: () => void;
  onBackup: () => void;
}) {
  const percentage = calculatePercentage(result.correct, result.errors);
  return (
    <main className="mx-auto w-full max-w-[960px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-12 desk:pt-14">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_10px_40px_rgba(30,41,59,0.06)]">
        <div className="bg-indigo-600 px-5 py-8 text-center text-white sm:px-10 sm:py-9">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">Revisão concluída</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Confira seu desempenho</h1>
          {percentage !== null && (
            <p className="mx-auto mt-3 max-w-2xl text-indigo-50">{reviewMessage(percentage)}</p>
          )}
        </div>
        <div className="p-5 sm:p-9">
          {percentage === null && (
            <p className="mb-5 rounded-2xl bg-slate-50 px-5 py-4 text-center text-sm font-medium text-slate-600">
              Nenhuma questão respondida. Esta revisão não foi registrada.
            </p>
          )}
          {!canSave && percentage !== null && <UnsavedProgressWarning className="mb-5" />}
          {outcome && outcome.newRecords.length > 0 && (
            <div className="mb-5">
              <NewRecordsBanner records={outcome.newRecords} />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Respondidas", result.total, "bg-slate-50 text-slate-900"],
              ["Acertos", result.correct, "bg-emerald-50 text-emerald-800"],
              ["Erros", result.errors, "bg-red-50 text-red-800"],
              ["Aproveitamento", percentage === null ? "—" : `${percentage}%`, "bg-indigo-50 text-indigo-800"],
            ].map(([label, value, color]) => (
              <article key={label} className={`rounded-2xl p-4 text-center sm:p-5 ${color}`}>
                <p className="text-3xl font-bold">{value}</p>
                <p className="mt-1 text-xs font-semibold">{label}</p>
              </article>
            ))}
          </div>

          <section className="mt-8" aria-label="Operações para continuar treinando">
            <h2 className="font-bold text-slate-900">Operações para continuar treinando</h2>
            {missed.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {missed.map((operation) => (
                  <li
                    key={`${operation.factor}x${operation.multiplier}`}
                    className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 font-bold tabular-nums text-red-800"
                  >
                    {operation.factor} × {operation.multiplier} = {getResult(operation)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-2xl bg-emerald-50 p-5 text-sm font-semibold text-emerald-800">
                {result.total === 0 ? "Responda algumas questões para ver o que precisa de reforço." : "Nenhuma operação pendente. Você acertou todas!"}
              </p>
            )}
          </section>

          <UnlockedAchievements items={outcome?.unlocked ?? []} />
          {outcome?.showFirstResultNotice && <FirstResultNotice onBackup={onBackup} />}

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              onClick={onNewReview}
              className="rounded-xl bg-indigo-600 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 sm:col-span-2"
            >
              Nova revisão
            </button>
            <button
              onClick={onHome}
              className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Voltar ao início
            </button>
            <button
              onClick={onProgress}
              className="rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-3.5 text-sm font-bold text-indigo-700 hover:bg-indigo-100"
            >
              Ver meu progresso
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
