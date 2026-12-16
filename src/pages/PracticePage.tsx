import { useState, type ReactNode } from "react";
import { ChoiceButton } from "../components/ChoiceButton";
import { FormatChoices } from "../components/FormatChoices";
import { ReviewIcon } from "../components/icons";
import { BackButton, PageTitle } from "../components/Layout";
import { UnsavedProgressWarning } from "../components/Notices";
import { TABLE_NUMBERS as tables } from "../domain/operations";
import type { PracticeConfig, PracticeOrder, QuestionCount, QuestionFormat } from "../domain/types";
import type { ReviewAvailability } from "../domain/v3/review";

function ConfigSection({
  number,
  title,
  description,
  children,
}: {
  number: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid grid-cols-1 gap-5 border-b border-slate-100 py-6 last:border-0 desk:grid-cols-[220px_1fr] desk:gap-10 desk:py-8">
      <div className="flex gap-4">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">
          {number}
        </span>
        <div>
          <h2 className="font-bold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
        </div>
      </div>
      <div>{children}</div>
    </section>
  );
}

export function PracticePage({
  onHome,
  onStart,
  initialConfig,
  canSave = true,
  review,
  suggestion = null,
  onReview,
}: {
  onHome: () => void;
  onStart: (config: PracticeConfig) => void;
  initialConfig?: PracticeConfig | null;
  /** RNF15: avisa antes de começar quando o progresso não pode ser salvo. */
  canSave?: boolean;
  /** v3 (RF32/RF33): se a Revisão personalizada está liberada, ou a mensagem do motivo. */
  review?: ReviewAvailability;
  /** v3 (RF38): as duas tabuadas de menor domínio, quando há dados suficientes. */
  suggestion?: [number, number] | null;
  onReview?: () => void;
}) {
  const [selectedTables, setSelectedTables] = useState<number[]>(initialConfig?.tables ?? []);
  const [order, setOrder] = useState<PracticeOrder>(initialConfig?.order ?? "random");
  const [questionCount, setQuestionCount] = useState<QuestionCount>(initialConfig?.questionCount ?? "10");
  const [format, setFormat] = useState<QuestionFormat>(initialConfig?.format ?? "traditional");

  const toggleTable = (number: number) => {
    setSelectedTables((current) =>
      current.includes(number) ? current.filter((item) => item !== number) : [...current, number],
    );
  };

  return (
    <main className="mx-auto w-full max-w-[1080px] px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-10 desk:pb-20">
      <BackButton onClick={onHome} />
      <div className="mt-5 sm:mt-7">
        <PageTitle
          eyebrow="Modo prática"
          title="Configure sua prática"
          description="Personalize os exercícios para estudar exatamente o que precisa."
        />
      </div>

      {!canSave && <UnsavedProgressWarning className="mt-6" />}

      {review && onReview && (
        <section className="mt-8 desk:mt-10" aria-label="Revisão personalizada">
          {review.available ? (
            <button
              onClick={onReview}
              className="group flex w-full items-center gap-4 rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-600 to-violet-600 p-5 text-left text-white shadow-lg shadow-indigo-100 transition-transform hover:-translate-y-0.5 sm:p-6"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15">
                <ReviewIcon />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold">Revisão personalizada</span>
                <span className="mt-1 block text-sm text-indigo-100">
                  Treine as operações em que você mais precisa de reforço.
                </span>
              </span>
              <span className="text-xl transition-transform group-hover:translate-x-1" aria-hidden="true">
                →
              </span>
            </button>
          ) : (
            <div
              aria-disabled="true"
              className="flex w-full items-center gap-4 rounded-3xl border border-slate-200 bg-slate-100 p-5 text-left text-slate-500 sm:p-6"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-slate-200 text-slate-500">
                <ReviewIcon />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold text-slate-600">Revisão personalizada</span>
                <span className="mt-1 block text-sm font-semibold">Revisão indisponível</span>
                <span className="mt-0.5 block text-sm">{review.message}</span>
              </span>
            </div>
          )}
        </section>
      )}

      {suggestion && (
        <section className="mt-5 flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold text-amber-900">
              Sugestão: reforçar as tabuadas {suggestion[0]} e {suggestion[1]}
            </p>
            <p className="mt-1 text-sm text-amber-800">Baseada nas suas respostas.</p>
          </div>
          <button
            onClick={() => setSelectedTables([...suggestion])}
            className="shrink-0 rounded-xl bg-white px-5 py-3 text-sm font-bold text-amber-900 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100"
          >
            Praticar estas
          </button>
        </section>
      )}

      <div className="mt-8 rounded-3xl border border-slate-200 bg-white px-5 shadow-[0_10px_40px_rgba(30,41,59,0.05)] sm:px-9 desk:mt-10">
        <ConfigSection number="1" title="Tabuadas" description="Escolha uma ou mais opções.">
          <div className="flex items-center justify-between max-desk:flex-col max-desk:items-stretch max-desk:gap-4">
            <div className="grid grid-cols-10 gap-3 max-desk:grid-cols-5 max-desk:gap-2.5 max-sm:gap-2.5" aria-label="Seleção de tabuadas">
              {tables.map((number) => (
                <button
                  key={number}
                  onClick={() => toggleTable(number)}
                  aria-pressed={selectedTables.includes(number)}
                  className={`grid h-12 w-12 place-items-center rounded-xl border text-sm font-bold transition-all max-desk:w-full ${selectedTables.includes(number) ? "border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-200" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"}`}
                >
                  {number}
                </button>
              ))}
            </div>
            <div className="ml-6 flex gap-3 text-sm font-semibold max-desk:ml-0 max-desk:items-center max-desk:gap-1">
              <button
                onClick={() => {
                  setSelectedTables([...tables]);
                }}
                className="text-indigo-600 hover:text-indigo-800 max-desk:min-h-11 max-desk:whitespace-nowrap max-desk:py-2 max-desk:pr-2"
              >
                Selecionar todas
              </button>
              <span className="text-slate-300">|</span>
              <button
                onClick={() => {
                  setSelectedTables([]);
                }}
                className="text-slate-500 hover:text-slate-800 max-desk:min-h-11 max-desk:whitespace-nowrap max-desk:px-2 max-desk:py-2"
              >
                Limpar seleção
              </button>
            </div>
          </div>
          <p className="mt-3 text-sm font-medium text-slate-500">
            {selectedTables.length === 0
              ? "Nenhuma tabuada selecionada"
              : `${selectedTables.length} ${selectedTables.length === 1 ? "tabuada selecionada" : "tabuadas selecionadas"}`}
          </p>
        </ConfigSection>

        <ConfigSection number="2" title="Formato das questões" description="Escolha como os números serão apresentados.">
          <FormatChoices value={format} onChange={setFormat} />
        </ConfigSection>

        <ConfigSection number="3" title="Ordem" description="Defina como as questões aparecem.">
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
            <ChoiceButton selected={order === "random"} onClick={() => setOrder("random")}>
              Aleatória <span className="font-normal text-slate-500">(padrão)</span>
            </ChoiceButton>
            <ChoiceButton selected={order === "sequential"} onClick={() => setOrder("sequential")}>
              Sequencial
            </ChoiceButton>
          </div>
        </ConfigSection>

        <ConfigSection number="4" title="Quantidade" description="Escolha o tamanho da prática.">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {(
              [
                ["10", "10 questões"],
                ["20", "20 questões"],
                ["30", "30 questões"],
                ["unlimited", "Sem limite"],
              ] as const
            ).map(([value, label]) => (
              <ChoiceButton
                key={value}
                selected={questionCount === value}
                onClick={() => setQuestionCount(value)}
              >
                {label}
                {value === "10" && <span className="font-normal text-slate-500">(padrão)</span>}
              </ChoiceButton>
            ))}
          </div>
        </ConfigSection>
      </div>

      <div className="mt-6 flex flex-col items-stretch sm:mt-8 sm:items-end">
        <button
          disabled={selectedTables.length === 0}
          onClick={() =>
            onStart({
              tables: [...selectedTables].sort((a, b) => a - b),
              order,
              questionCount,
              format,
            })
          }
          className="rounded-xl bg-indigo-600 px-7 py-4 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:bg-indigo-700 hover:shadow-xl sm:min-w-56 sm:py-3.5 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          Iniciar prática
        </button>
        {selectedTables.length === 0 && (
          <p className="mt-2 text-center text-sm font-medium text-red-600 sm:text-right">Selecione ao menos uma tabuada</p>
        )}
      </div>
    </main>
  );
}
