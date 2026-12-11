import { useState, type ReactNode } from "react";
import { CheckIcon } from "../components/icons";
import { BackButton, PageTitle } from "../components/Layout";
import { TABLE_NUMBERS as tables } from "../domain/operations";
import type { PracticeConfig, PracticeOrder, QuestionCount } from "../domain/types";

function ChoiceButton({
  selected,
  children,
  onClick,
}: {
  selected: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={`flex h-12 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold transition-all ${selected ? "border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"}`}
    >
      {selected && <CheckIcon />}
      {children}
    </button>
  );
}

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
    <section className="grid grid-cols-[220px_1fr] gap-10 border-b border-slate-100 py-8 last:border-0">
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
}: {
  onHome: () => void;
  onStart: (config: PracticeConfig) => void;
  initialConfig?: PracticeConfig | null;
}) {
  const [selectedTables, setSelectedTables] = useState<number[]>(initialConfig?.tables ?? []);
  const [order, setOrder] = useState<PracticeOrder>(initialConfig?.order ?? "random");
  const [questionCount, setQuestionCount] = useState<QuestionCount>(initialConfig?.questionCount ?? "10");

  const toggleTable = (number: number) => {
    setSelectedTables((current) =>
      current.includes(number) ? current.filter((item) => item !== number) : [...current, number],
    );
  };

  return (
    <main className="mx-auto w-full max-w-[1080px] px-6 pb-20 pt-10">
      <BackButton onClick={onHome} />
      <div className="mt-7">
        <PageTitle
          eyebrow="Modo prática"
          title="Configure sua prática"
          description="Personalize os exercícios para estudar exatamente o que precisa."
        />
      </div>

      <div className="mt-10 rounded-3xl border border-slate-200 bg-white px-9 shadow-[0_10px_40px_rgba(30,41,59,0.05)]">
        <ConfigSection number="1" title="Tabuadas" description="Escolha uma ou mais opções.">
          <div className="flex items-center justify-between">
            <div className="grid grid-cols-10 gap-3" aria-label="Seleção de tabuadas">
              {tables.map((number) => (
                <button
                  key={number}
                  onClick={() => toggleTable(number)}
                  aria-pressed={selectedTables.includes(number)}
                  className={`grid h-12 w-12 place-items-center rounded-xl border text-sm font-bold transition-all ${selectedTables.includes(number) ? "border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-200" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"}`}
                >
                  {number}
                </button>
              ))}
            </div>
            <div className="ml-6 flex gap-3 text-sm font-semibold">
              <button
                onClick={() => {
                  setSelectedTables([...tables]);
                }}
                className="text-indigo-600 hover:text-indigo-800"
              >
                Selecionar todas
              </button>
              <span className="text-slate-300">|</span>
              <button
                onClick={() => {
                  setSelectedTables([]);
                }}
                className="text-slate-500 hover:text-slate-800"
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

        <ConfigSection number="2" title="Ordem" description="Defina como as questões aparecem.">
          <div className="grid grid-cols-2 gap-3">
            <ChoiceButton selected={order === "random"} onClick={() => setOrder("random")}>
              Aleatória <span className="font-normal text-slate-500">(padrão)</span>
            </ChoiceButton>
            <ChoiceButton selected={order === "sequential"} onClick={() => setOrder("sequential")}>
              Sequencial
            </ChoiceButton>
          </div>
        </ConfigSection>

        <ConfigSection number="3" title="Quantidade" description="Escolha o tamanho da prática.">
          <div className="grid grid-cols-4 gap-3">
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

      <div className="mt-8 flex flex-col items-end">
        <button
          disabled={selectedTables.length === 0}
          onClick={() =>
            onStart({
              tables: [...selectedTables].sort((a, b) => a - b),
              order,
              questionCount,
            })
          }
          className="min-w-56 rounded-xl bg-indigo-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:bg-indigo-700 hover:shadow-xl disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          Iniciar prática
        </button>
        {selectedTables.length === 0 && (
          <p className="mt-2 text-sm font-medium text-red-600">Selecione ao menos uma tabuada</p>
        )}
      </div>
    </main>
  );
}
