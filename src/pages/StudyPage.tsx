import { useState } from "react";
import { BackButton, PageTitle } from "../components/Layout";
import { TABLE_NUMBERS as tables } from "../domain/operations";
import type { StudyTab } from "../types";

function MultiplicationCard({ number }: { number: number }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_4px_20px_rgba(30,41,59,0.04)]">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-4">
        <h3 className="font-bold text-slate-900">Tabuada do {number}</h3>
        <span className="rounded-lg bg-indigo-100 px-2.5 py-1 text-xs font-bold text-indigo-700">
          × {number}
        </span>
      </div>
      <div className="space-y-2.5 p-5 font-mono text-[15px] tabular-nums text-slate-600">
        {tables.map((multiplier) => (
          <div key={multiplier} className="grid grid-cols-[1fr_auto] gap-3">
            <span>
              {number} × {multiplier}
            </span>
            <span className="font-semibold text-slate-900">= {number * multiplier}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

export function StudyPage({ onHome }: { onHome: () => void }) {
  const [tab, setTab] = useState<StudyTab>("all");
  const [selectedTable, setSelectedTable] = useState(7);

  return (
    <main className="mx-auto w-full max-w-[1240px] px-6 pb-20 pt-10">
      <BackButton onClick={onHome} />
      <div className="mt-7 flex items-end justify-between gap-10">
        <PageTitle
          eyebrow="Modo estudo"
          title="Explore as tabuadas"
          description="Consulte os resultados e observe os padrões da multiplicação."
        />
        <div
          className="flex rounded-xl bg-slate-100 p-1.5"
          role="tablist"
          aria-label="Modo de estudo"
        >
          <button
            role="tab"
            aria-selected={tab === "all"}
            onClick={() => setTab("all")}
            className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition-all ${tab === "all" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
          >
            Todas as tabuadas
          </button>
          <button
            role="tab"
            aria-selected={tab === "specific"}
            onClick={() => setTab("specific")}
            className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition-all ${tab === "specific" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
          >
            Tabuada específica
          </button>
        </div>
      </div>

      {tab === "all" ? (
        <section className="mt-10 grid grid-cols-5 gap-4" aria-label="Tabuadas de 1 a 10">
          {tables.map((number) => (
            <MultiplicationCard number={number} key={number} />
          ))}
        </section>
      ) : (
        <section className="mt-10 rounded-3xl border border-slate-200 bg-white p-8 shadow-[0_10px_40px_rgba(30,41,59,0.05)]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-7">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Escolha uma tabuada</h2>
              <p className="mt-1 text-sm text-slate-500">
                Selecione um número para visualizar todas as operações.
              </p>
            </div>
            <div className="flex gap-2" aria-label="Selecionar tabuada">
              {tables.map((number) => (
                <button
                  key={number}
                  onClick={() => setSelectedTable(number)}
                  aria-pressed={selectedTable === number}
                  className={`h-11 w-11 rounded-xl text-sm font-bold transition-all ${selectedTable === number ? "bg-indigo-600 text-white shadow-md shadow-indigo-200" : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"}`}
                >
                  {number}
                </button>
              ))}
            </div>
          </div>
          <div className="mx-auto mt-8 grid max-w-4xl grid-cols-2 gap-x-16 gap-y-3">
            {tables.map((multiplier) => (
              <div
                key={multiplier}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-6 py-4 text-xl tabular-nums"
              >
                <span className="font-medium text-slate-600">
                  {selectedTable} × {multiplier}
                </span>
                <span className="font-bold text-indigo-700">= {selectedTable * multiplier}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
