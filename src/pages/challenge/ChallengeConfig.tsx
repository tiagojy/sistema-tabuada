import { CheckIcon } from "../../components/icons";
import { BackButton, PageTitle } from "../../components/Layout";
import { UnsavedProgressWarning } from "../../components/Notices";
import { TABLE_NUMBERS } from "../../domain/operations";
import { CHALLENGE_DURATIONS, DEFAULT_CHALLENGE_DURATION, type ChallengeDuration } from "../../domain/v2/types";

export type ChallengeConfigValue = { tables: number[]; duration: ChallengeDuration };

/** RF12: seleção de tabuadas (como na Prática) e duração de 30, 60 ou 90 s (padrão 60). */
export function ChallengeConfig({
  value,
  onChange,
  onStart,
  onHome,
  canSave,
}: {
  value: ChallengeConfigValue;
  onChange: (value: ChallengeConfigValue) => void;
  onStart: () => void;
  onHome: () => void;
  canSave: boolean;
}) {
  const { tables, duration } = value;
  const toggle = (number: number) =>
    onChange({
      ...value,
      tables: tables.includes(number) ? tables.filter((item) => item !== number) : [...tables, number],
    });

  return (
    <main className="mx-auto w-full max-w-[960px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-10 desk:pb-20">
      <BackButton onClick={onHome} label="Voltar" />
      <div className="mt-5 sm:mt-7">
        <PageTitle
          eyebrow="Modo desafio"
          title="Configure seu desafio"
          description="Responda o máximo que conseguir antes do tempo acabar."
        />
      </div>

      {!canSave && <UnsavedProgressWarning className="mt-6" />}

      <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_10px_40px_rgba(30,41,59,0.05)] sm:p-8">
        <div className="border-b border-slate-100 pb-7">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-bold text-slate-900">Tabuadas</h2>
              <p className="mt-1 text-sm text-slate-500">Escolha uma ou mais opções.</p>
            </div>
            <div className="flex items-center gap-1 text-sm font-semibold sm:gap-3">
              <button
                onClick={() => onChange({ ...value, tables: [...TABLE_NUMBERS] })}
                className="min-h-11 whitespace-nowrap py-2 pr-2 text-indigo-600 hover:text-indigo-800"
              >
                Selecionar todas
              </button>
              <span className="text-slate-300">|</span>
              <button
                onClick={() => onChange({ ...value, tables: [] })}
                className="min-h-11 whitespace-nowrap px-2 py-2 text-slate-500 hover:text-slate-800"
              >
                Limpar seleção
              </button>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-5 gap-2.5 sm:grid-cols-10 sm:gap-3" aria-label="Seleção de tabuadas">
            {TABLE_NUMBERS.map((number) => {
              const selected = tables.includes(number);
              return (
                <button
                  key={number}
                  onClick={() => toggle(number)}
                  aria-pressed={selected}
                  className={`grid h-12 w-full place-items-center rounded-xl border text-sm font-bold transition-all ${selected ? "border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-200" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"}`}
                >
                  {number}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm font-medium text-slate-500">
            {tables.length === 0
              ? "Nenhuma tabuada selecionada"
              : `${tables.length} ${tables.length === 1 ? "tabuada selecionada" : "tabuadas selecionadas"}`}
          </p>
        </div>

        <div className="pt-7">
          <h2 className="font-bold text-slate-900">Duração</h2>
          <p className="mt-1 text-sm text-slate-500">Quanto tempo você quer jogar?</p>
          <div className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
            {CHALLENGE_DURATIONS.map((seconds) => {
              const selected = duration === seconds;
              return (
                <button
                  key={seconds}
                  onClick={() => onChange({ ...value, duration: seconds })}
                  aria-pressed={selected}
                  className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold ${selected ? "border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"}`}
                >
                  {selected && <CheckIcon />}
                  {seconds} segundos
                  {seconds === DEFAULT_CHALLENGE_DURATION && (
                    <span className="font-normal text-slate-500">(padrão)</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mt-7 flex flex-col items-stretch sm:items-end">
        <button
          disabled={tables.length === 0}
          onClick={onStart}
          className="rounded-xl bg-indigo-600 px-8 py-4 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none sm:min-w-56"
        >
          Iniciar desafio
        </button>
        {tables.length === 0 && (
          <p className="mt-2 text-center text-sm font-medium text-red-700 sm:text-right">Selecione ao menos uma tabuada</p>
        )}
      </div>
    </main>
  );
}
