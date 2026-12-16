import { BackButton, PageTitle } from "../../components/Layout";
import { UnsavedProgressWarning } from "../../components/Notices";
import { TABLE_NUMBERS } from "../../domain/operations";
import { SPEED_LONG_WARNING_FROM, speedQuestionTotal } from "../../domain/v3/speed";
import type { SpeedRecord } from "../../domain/v2/types";
import { formatDuration } from "../../lib/format";

/** v3 (RF04): configuração da Velocidade. Cada tabuada adiciona 10 questões. */
export function SpeedConfig({
  tables,
  onChange,
  record,
  canSave,
  onBack,
  onStart,
}: {
  tables: number[];
  onChange: (tables: number[]) => void;
  /** Recorde do conjunto exato de tabuadas selecionado, se existir. */
  record: SpeedRecord | undefined;
  canSave: boolean;
  onBack: () => void;
  onStart: () => void;
}) {
  const total = speedQuestionTotal(tables);
  const toggle = (number: number) =>
    onChange(tables.includes(number) ? tables.filter((item) => item !== number) : [...tables, number]);

  return (
    <main className="mx-auto w-full max-w-[960px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-10 desk:pb-20">
      <BackButton onClick={onBack} label="Voltar" />
      <div className="mt-5 sm:mt-7">
        <PageTitle
          eyebrow="Desafio de velocidade"
          title="Configure a velocidade"
          description="Complete todas as operações no menor tempo que conseguir."
        />
      </div>

      {!canSave && <UnsavedProgressWarning className="mt-6" />}

      <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_10px_40px_rgba(30,41,59,0.05)] sm:p-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-900">Tabuadas</h2>
            <p className="mt-1 text-sm text-slate-500">Cada tabuada adiciona 10 questões.</p>
          </div>
          <div className="flex items-center gap-1 text-sm font-semibold sm:gap-3">
            <button
              onClick={() => onChange([...TABLE_NUMBERS])}
              className="min-h-11 whitespace-nowrap py-2 pr-2 text-indigo-600 hover:text-indigo-800"
            >
              Selecionar todas
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={() => onChange([])}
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

        <div className="mt-7 grid gap-3 border-t border-slate-100 pt-6 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 px-5 py-4">
            <p className="text-2xl font-bold text-slate-900">
              {total} {total === 1 ? "questão" : "questões"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {tables.length === 0
                ? "Selecione uma tabuada"
                : `${tables.length} ${tables.length === 1 ? "tabuada" : "tabuadas"}`}
            </p>
          </div>
          <div className="rounded-2xl bg-indigo-50 px-5 py-4">
            <p className="text-sm font-semibold text-indigo-700">Seu recorde</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-indigo-800">
              {tables.length === 0 ? "—" : record ? formatDuration(record.timeMs) : "Sem recorde ainda"}
            </p>
          </div>
        </div>

        {total >= SPEED_LONG_WARNING_FROM && (
          <p role="status" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            Este desafio terá {total} questões
          </p>
        )}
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
