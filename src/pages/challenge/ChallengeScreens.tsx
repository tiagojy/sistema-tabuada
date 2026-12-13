import type { RefObject } from "react";
import { CheckIcon, TrophyIcon } from "../../components/icons";
import { FirstResultNotice, NewRecordsBanner, UnlockedAchievements } from "../../components/ResultsExtras";
import { UnsavedProgressWarning } from "../../components/Notices";
import type { Operation } from "../../domain/types";
import { getResult } from "../../domain/operations";
import type { RecordEntry } from "../../domain/v2/types";
import type { Tally } from "../../domain/v2/tracking";
import { formatPoints } from "../../lib/format";
import type { RegisteredSession } from "../../state/useAppStore";

/** RF14: contagem regressiva 3-2-1 antes de o cronômetro começar. */
export function Countdown({ value }: { value: number }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-indigo-600 p-6 text-center text-white">
      <div role="status" aria-live="assertive">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-indigo-100">Prepare-se</p>
        <p className="mt-4 text-[8rem] font-bold leading-none tracking-[-0.08em] tabular-nums sm:text-[9rem]">{value}</p>
        <p className="mt-5 text-lg font-semibold text-indigo-100">O desafio vai começar</p>
      </div>
    </main>
  );
}

/** RF20: "Tempo esgotado!" por cerca de 1 s, sem animação. */
export function TimesUp() {
  return (
    <main className="grid min-h-dvh place-items-center bg-indigo-600 p-6 text-center text-white">
      <div>
        <p className="text-4xl font-bold sm:text-6xl">Tempo esgotado!</p>
        <p className="mt-4 font-semibold text-indigo-100">Confira seu resultado</p>
      </div>
    </main>
  );
}

export type ActiveProps = {
  question: Operation;
  seconds: number;
  score: number;
  streak: number;
  answer: string;
  feedback: "correct" | "incorrect" | null;
  error: string;
  announcement: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onExit: () => void;
};

/**
 * RF15: tempo em destaque, pontuação, sequência, a operação e o campo de resposta.
 * Layout compacto para caber junto com o teclado numérico em 320 px.
 */
export function ActiveScreen({
  question,
  seconds,
  score,
  streak,
  answer,
  feedback,
  error,
  announcement,
  inputRef,
  onChange,
  onSubmit,
  onExit,
}: ActiveProps) {
  const urgent = seconds <= 10;
  return (
    <main className="flex min-h-dvh flex-col bg-[#f8fafc] px-3 py-2 sm:px-6 sm:py-6 [@media(max-height:520px)]:py-1">
      {/* RNF08: o tempo só é anunciado em marcos (30 s, 10 s e fim). */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="mx-auto flex w-full max-w-[760px] items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700 [@media(max-height:520px)]:hidden">
            Desafio
          </p>
          <p className="text-sm font-bold text-slate-800">
            Pontuação: <span className="tabular-nums">{score}</span>
          </p>
        </div>
        <button
          onClick={onExit}
          className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:text-red-700"
        >
          Sair
        </button>
      </div>

      <section className="mx-auto mt-1 flex w-full max-w-[760px] flex-1 flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white px-4 py-3 shadow-[0_10px_40px_rgba(30,41,59,0.05)] sm:mt-4 sm:px-8 sm:py-6 [@media(max-height:520px)]:mt-0 [@media(max-height:520px)]:py-1.5">
        <div className="flex items-stretch justify-center gap-3 sm:gap-5">
          <div
            className={`rounded-2xl px-5 py-2 text-center sm:px-7 sm:py-3 [@media(max-height:520px)]:py-1 ${urgent ? "bg-red-50 text-red-800" : "bg-indigo-50 text-indigo-800"}`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider">Tempo</p>
            <p className="text-4xl font-bold leading-none tabular-nums sm:text-5xl [@media(max-height:520px)]:text-3xl">{seconds}</p>
          </div>
          <div className="rounded-2xl bg-emerald-50 px-4 py-2 text-center sm:px-6 sm:py-3 [@media(max-height:520px)]:py-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Sequência</p>
            <p className="text-3xl font-bold leading-tight text-emerald-800 tabular-nums sm:text-4xl [@media(max-height:520px)]:text-2xl [@media(max-height:520px)]:leading-none">{streak}</p>
          </div>
        </div>

        <p className="mt-3 text-center text-4xl font-bold tracking-[-0.05em] text-slate-950 tabular-nums sm:mt-6 sm:text-6xl [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:text-3xl">
          {question.factor} <span className="text-indigo-500">×</span> {question.multiplier} = ?
        </p>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!feedback) onSubmit();
          }}
          className="mt-3 flex w-full max-w-md flex-col items-center sm:mt-6 [@media(max-height:520px)]:mt-1"
        >
          <label htmlFor="challenge-answer" className="sr-only">
            Sua resposta
          </label>
          <input
            id="challenge-answer"
            ref={inputRef}
            value={answer}
            // readOnly (e não disabled): o campo fica bloqueado durante o feedback sem perder o
            // foco, então dá para continuar digitando só com o teclado.
            readOnly={feedback !== null}
            aria-readonly={feedback !== null}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "challenge-error" : undefined}
            onChange={(event) => onChange(event.target.value)}
            className={`h-14 w-44 rounded-2xl border-2 text-center text-3xl font-bold tabular-nums outline-none sm:h-20 sm:w-52 sm:text-4xl [@media(max-height:520px)]:h-12 ${
              feedback === "correct"
                ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                : feedback === "incorrect"
                  ? "border-red-500 bg-red-50 text-red-800"
                  : error
                    ? "border-red-400"
                    : "border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            }`}
          />
          <div className="flex h-9 items-center justify-center text-center sm:h-12 [@media(max-height:520px)]:h-7">
            {error && (
              <p id="challenge-error" role="alert" className="text-sm font-semibold text-red-700">
                {error}
              </p>
            )}
            {feedback === "correct" && (
              <p className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckIcon /> Correto!
              </p>
            )}
            {feedback === "incorrect" && (
              <p className="text-sm font-bold text-red-800">
                <span aria-hidden="true">× </span>Incorreto · {question.factor} × {question.multiplier} = {getResult(question)}
              </p>
            )}
          </div>
          <button
            disabled={feedback !== null}
            className="min-h-11 w-full rounded-xl bg-indigo-600 px-8 py-3 text-base font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none sm:py-3.5 [@media(max-height:520px)]:py-2"
          >
            Responder
          </button>
        </form>
      </section>
    </main>
  );
}

export type ResultsProps = {
  duration: number;
  tally: Tally;
  previousRecord: RecordEntry | null;
  outcome: RegisteredSession | null;
  canSave: boolean;
  onReplay: () => void;
  onReconfigure: () => void;
  onHome: () => void;
  onProgress: () => void;
  onBackup: () => void;
};

/** RF23–RF26: resultados do Desafio. */
export function ChallengeResults({
  duration,
  tally,
  previousRecord,
  outcome,
  canSave,
  onReplay,
  onReconfigure,
  onHome,
  onProgress,
  onBackup,
}: ResultsProps) {
  const score = tally.correct;
  const percentage = tally.answered === 0 ? 0 : Math.round((tally.correct / tally.answered) * 100);
  const newRecords = outcome?.newRecords ?? [];
  const stats: [string, string | number][] = [
    ["Acertos", tally.correct],
    ["Erros", tally.errors],
    ["Aproveitamento", `${percentage}%`],
    ["Maior sequência", tally.bestStreak],
    ["Recorde anterior", previousRecord ? formatPoints(previousRecord.value) : "Sem recorde"],
  ];

  return (
    <main className="mx-auto w-full max-w-[900px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-12">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_10px_40px_rgba(30,41,59,0.06)]">
        <div className="bg-indigo-600 px-5 py-8 text-center text-white sm:px-10">
          <h1 className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">Tempo esgotado!</h1>
          <p className="mt-4 text-7xl font-bold leading-none tabular-nums">{score}</p>
          <p className="mt-2 font-semibold text-indigo-100">
            {score === 1 ? "ponto" : "pontos"} · desafio de {duration} s
          </p>
        </div>
        <div className="p-5 sm:p-9">
          {tally.answered === 0 && (
            <p className="mb-5 rounded-2xl bg-slate-50 px-5 py-4 text-center text-sm font-medium text-slate-600">
              Nenhuma resposta enviada. Este desafio não foi registrado.
            </p>
          )}
          <NewRecordsBanner records={newRecords} />
          {!canSave && <UnsavedProgressWarning className="mt-5" />}

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {stats.map(([label, value]) => (
              <article
                key={label}
                className="rounded-2xl bg-slate-50 p-4 text-center last:col-span-2 sm:last:col-span-1"
              >
                <p className="text-xl font-bold text-slate-900">{value}</p>
                <p className="mt-1 text-xs font-semibold text-slate-600">{label}</p>
              </article>
            ))}
          </div>

          <UnlockedAchievements items={outcome?.unlocked ?? []} />
          {outcome?.showFirstResultNotice && <FirstResultNotice onBackup={onBackup} />}

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              onClick={onReplay}
              className="rounded-xl bg-indigo-600 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 sm:col-span-2"
            >
              Jogar de novo com a mesma configuração
            </button>
            <button
              onClick={onReconfigure}
              className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Reconfigurar
            </button>
            <button
              onClick={onProgress}
              className="flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-3.5 text-sm font-bold text-indigo-700 hover:bg-indigo-100"
            >
              <TrophyIcon className="h-5 w-5" /> Ver meu progresso
            </button>
            <button
              onClick={onHome}
              className="min-h-11 rounded-xl px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50 sm:col-span-2"
            >
              Voltar ao início
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
