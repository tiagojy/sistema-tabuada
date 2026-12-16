import type { RefObject } from "react";
import { CheckIcon, TrophyIcon } from "../../components/icons";
import { UnsavedProgressWarning } from "../../components/Notices";
import { FirstResultNotice, NewRecordsBanner, UnlockedAchievements } from "../../components/ResultsExtras";
import { SpeedMedal } from "../../components/SpeedMedal";
import { describeFullOperation } from "../../domain/v3/questions";
import { SPEED_LEVEL_LABELS } from "../../domain/v3/speed";
import type { Operation } from "../../domain/types";
import type { Tally } from "../../domain/v2/tracking";
import type { SpeedRecord } from "../../domain/v2/types";
import { formatDuration } from "../../lib/format";
import type { RegisteredSession } from "../../state/useAppStore";

export type SpeedActiveProps = {
  question: Operation;
  position: number;
  total: number;
  elapsedMs: number;
  correct: number;
  errors: number;
  answer: string;
  /** "incorrect" bloqueia o campo; o aviso de acerto (flash) não bloqueia nada. */
  lock: "incorrect" | null;
  flash: boolean;
  error: string;
  announcement: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onExit: () => void;
};

/** v3 (RF07, RF08): partida da Velocidade. Compacta, para caber junto com o teclado numérico. */
export function SpeedActive({
  question,
  position,
  total,
  elapsedMs,
  correct,
  errors,
  answer,
  lock,
  flash,
  error,
  announcement,
  inputRef,
  onChange,
  onSubmit,
  onExit,
}: SpeedActiveProps) {
  return (
    <main className="flex min-h-dvh flex-col bg-[#f8fafc] px-3 py-2 sm:px-6 sm:py-6 [@media(max-height:520px)]:py-1">
      {/* RNF05: o tempo é anunciado só no início e no fim, nunca de forma contínua. */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="mx-auto flex w-full max-w-[760px] items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-700 [@media(max-height:520px)]:hidden">
            Velocidade
          </p>
          <p className="text-sm font-bold text-slate-800">
            Questão <span className="tabular-nums">{position}</span> de <span className="tabular-nums">{total}</span>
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
        <div className="flex items-stretch justify-center gap-2 sm:gap-4">
          <div className="rounded-2xl bg-indigo-50 px-4 py-2 text-center text-indigo-800 sm:px-6 sm:py-3 [@media(max-height:520px)]:py-1">
            <p className="text-[10px] font-bold uppercase tracking-wider">Tempo</p>
            <p className="text-3xl font-bold leading-none tabular-nums sm:text-5xl [@media(max-height:520px)]:text-2xl">
              {formatDuration(elapsedMs, false)}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-50 px-3 py-2 text-center sm:px-5 sm:py-3 [@media(max-height:520px)]:py-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Acertos</p>
            <p className="text-2xl font-bold leading-tight text-emerald-800 tabular-nums sm:text-4xl [@media(max-height:520px)]:text-xl">
              {correct}
            </p>
          </div>
          <div className="rounded-2xl bg-red-50 px-3 py-2 text-center sm:px-5 sm:py-3 [@media(max-height:520px)]:py-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">Erros</p>
            <p className="text-2xl font-bold leading-tight text-red-800 tabular-nums sm:text-4xl [@media(max-height:520px)]:text-xl">
              {errors}
            </p>
          </div>
        </div>

        <p className="mt-3 text-center text-4xl font-bold tracking-[-0.05em] text-slate-950 tabular-nums min-[400px]:text-5xl sm:mt-6 sm:text-6xl desk:text-7xl [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:text-3xl">
          {question.factor} <span className="text-indigo-500">×</span> {question.multiplier} = ?
        </p>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!lock) onSubmit();
          }}
          className="mt-3 flex w-full max-w-md flex-col items-center sm:mt-6 [@media(max-height:520px)]:mt-1"
        >
          <label htmlFor="speed-answer" className="sr-only">
            Sua resposta
          </label>
          <input
            id="speed-answer"
            ref={inputRef}
            value={answer}
            // readOnly (e não disabled): bloqueia depois de um erro sem perder o foco do teclado.
            readOnly={lock !== null}
            aria-readonly={lock !== null}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "speed-error" : undefined}
            onChange={(event) => onChange(event.target.value)}
            className={`h-14 w-44 rounded-2xl border-2 text-center text-3xl font-bold tabular-nums outline-none sm:h-20 sm:w-52 sm:text-4xl [@media(max-height:520px)]:h-12 ${
              lock === "incorrect"
                ? "border-red-500 bg-red-50 text-red-800"
                : flash
                  ? "border-emerald-500 bg-emerald-50"
                  : error
                    ? "border-red-400"
                    : "border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            }`}
          />
          <div className="flex h-9 items-center justify-center text-center sm:h-12 [@media(max-height:520px)]:h-7">
            {error && (
              <p id="speed-error" role="alert" className="text-sm font-semibold text-red-700">
                {error}
              </p>
            )}
            {!error && flash && (
              <p className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckIcon /> Correto!
              </p>
            )}
            {!error && lock === "incorrect" && (
              <p className="text-sm font-bold text-red-800">
                <span aria-hidden="true">× </span>Incorreto · {describeFullOperation(question)}
              </p>
            )}
          </div>
          <button
            disabled={lock !== null}
            className="min-h-11 w-full rounded-xl bg-indigo-600 px-8 py-3 text-base font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none sm:py-3.5 [@media(max-height:520px)]:py-2"
          >
            Responder
          </button>
        </form>
      </section>
    </main>
  );
}

export type SpeedResultsProps = {
  tally: Tally;
  totalMs: number;
  outcome: RegisteredSession | null;
  /** Recorde do conjunto antes ou depois desta sessão, para comparação. */
  currentRecord: SpeedRecord | undefined;
  canSave: boolean;
  onReplay: () => void;
  onReconfigure: () => void;
  onHome: () => void;
  onProgress: () => void;
  onBackup: () => void;
};

/** v3 (RF13, RF14, RF17, RF23): resultados da Velocidade. */
export function SpeedResults({
  tally,
  totalMs,
  outcome,
  currentRecord,
  canSave,
  onReplay,
  onReconfigure,
  onHome,
  onProgress,
  onBackup,
}: SpeedResultsProps) {
  const percentage = tally.answered === 0 ? 0 : Math.round((tally.correct / tally.answered) * 100);
  const kind = outcome?.speed?.record.kind;
  const stats: [string, string | number][] = [
    ["Acertos", tally.correct],
    ["Erros", tally.errors],
    ["Aproveitamento", `${percentage}%`],
    ["Maior sequência", tally.bestStreak],
    ["Recorde", currentRecord ? formatDuration(currentRecord.timeMs) : "Sem recorde"],
  ];
  const speedster = outcome?.speed?.speedster ?? null;

  return (
    <main className="mx-auto w-full max-w-[900px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-12">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_10px_40px_rgba(30,41,59,0.06)]">
        <div className="bg-indigo-600 px-5 py-8 text-center text-white sm:px-10">
          <h1 className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">Desafio concluído</h1>
          <p className="mt-4 text-6xl font-bold leading-none tabular-nums sm:text-7xl">{formatDuration(totalMs)}</p>
          <p className="mt-2 font-semibold text-indigo-100">seu tempo total</p>
        </div>
        <div className="p-5 sm:p-9">
          {/* RF14/RF17: só uma conclusão com zero erros vale como recorde */}
          {tally.errors > 0 && (
            <p className="mb-5 flex items-start gap-3 rounded-2xl bg-slate-100 px-5 py-4 text-sm font-semibold text-slate-700">
              Conclua sem erros para valer como recorde.
            </p>
          )}
          {kind === "first" && (
            <p className="mb-5 flex items-center justify-center gap-3 rounded-2xl bg-amber-50 px-5 py-4 font-bold text-amber-900 sm:justify-start">
              <TrophyIcon /> Primeiro recorde!
            </p>
          )}
          {kind === "new" && outcome?.speed && "previous" in outcome.speed.record && (
            <p className="mb-5 flex flex-col items-center gap-1 rounded-2xl bg-amber-50 px-5 py-4 font-bold text-amber-900 sm:flex-row sm:gap-3">
              <span className="flex items-center gap-3">
                <TrophyIcon /> Novo recorde!
              </span>
              <span className="text-sm font-semibold text-amber-800">
                (antes: {formatDuration(outcome.speed.record.previous.timeMs)})
              </span>
            </p>
          )}
          {kind === "tie" && (
            <p className="mb-5 flex items-center justify-center gap-3 rounded-2xl bg-amber-50 px-5 py-4 font-bold text-amber-900 sm:justify-start">
              <TrophyIcon /> Você igualou seu recorde!
            </p>
          )}
          {outcome && <NewRecordsBanner records={outcome.newRecords} />}
          {!canSave && <UnsavedProgressWarning className="mt-5" />}

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {stats.map(([label, value]) => (
              <article key={label} className="rounded-2xl bg-slate-50 p-4 text-center last:col-span-2 sm:last:col-span-1">
                <p className="text-xl font-bold tabular-nums text-slate-900">{value}</p>
                <p className="mt-1 text-xs font-semibold text-slate-600">{label}</p>
              </article>
            ))}
          </div>

          {speedster && (
            <section className="mt-8" aria-label="Conquista de velocidade">
              <h2 className="font-bold text-slate-900">Conquista de velocidade</h2>
              <article className="mt-3 flex items-center gap-4 rounded-2xl border border-indigo-100 bg-indigo-50 p-4">
                <SpeedMedal level={speedster.reachedLevel} table={speedster.table} showLabel={false} />
                <div>
                  <h3 className="font-bold text-slate-900">
                    Velocista do {speedster.table}: {SPEED_LEVEL_LABELS[speedster.reachedLevel]}!
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-600">Você completou a tabuada sem erros em {formatDuration(totalMs)}.</p>
                </div>
              </article>
            </section>
          )}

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
