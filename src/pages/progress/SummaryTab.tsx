import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import { getAllMastery, getTotals } from "../../domain/v2/mastery";
import type { AppData, RecordEntry } from "../../domain/v2/types";
import { describeQuestionCount, formatDateTime, formatPoints, formatTables, modeLabel } from "../../lib/format";
import { DetailRows } from "./DetailRows";

type Slot = { key: string; label: string; entry: RecordEntry | null; text: (value: number) => string };

function buildSlots(data: AppData): Slot[] {
  const { records } = data;
  return [
    { key: "c30", label: "Desafio · 30 s", entry: records.challenge["30"], text: formatPoints },
    { key: "c60", label: "Desafio · 60 s", entry: records.challenge["60"], text: formatPoints },
    { key: "c90", label: "Desafio · 90 s", entry: records.challenge["90"], text: formatPoints },
    {
      key: "streak",
      label: "Maior sequência",
      entry: records.bestStreak,
      text: (value) => `${value} ${value === 1 ? "acerto" : "acertos"}`,
    },
    { key: "practice", label: "Melhor na Prática", entry: records.bestPracticePercentage, text: (value) => `${value}%` },
  ];
}

function RecordDetails({ slot, onClose }: { slot: Slot; onClose: () => void }) {
  const entry = slot.entry!;
  const rows: [string, string | number][] = [
    ["Recorde", slot.text(entry.value)],
    ["Data", formatDateTime(entry.date)],
    ["Modo", modeLabel(entry.mode)],
    ["Tabuadas", formatTables(entry.tables)],
  ];
  if (entry.durationSeconds !== undefined) rows.push(["Duração", `${entry.durationSeconds} segundos`]);
  if (entry.questionCount !== undefined) rows.push(["Quantidade", describeQuestionCount(entry.questionCount)]);
  rows.push(
    ["Respondidas", entry.answered],
    ["Acertos", entry.correct],
    ["Erros", entry.errors],
    ["Aproveitamento", `${entry.percentage}%`],
    ["Maior sequência", entry.bestStreak],
  );
  return (
    <Dialog title={slot.label} onClose={onClose}>
      <DetailRows rows={rows} />
    </Dialog>
  );
}

export function SummaryTab({ data }: { data: AppData }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const slots = buildSlots(data);
  const openSlot = slots.find((slot) => slot.key === openKey && slot.entry);
  const totals = getTotals(data);
  const mastery = getAllMastery(data);

  return (
    <div className="space-y-9">
      <section>
        <h2 className="text-lg font-bold text-slate-900">Seus recordes</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 desk:grid-cols-5">
          {slots.map((slot) =>
            slot.entry ? (
              <button
                key={slot.key}
                onClick={() => setOpenKey(slot.key)}
                aria-label={`${slot.label}: ${slot.text(slot.entry.value)}. Ver detalhes`}
                className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50/30"
              >
                <p className="text-xs font-bold uppercase leading-5 tracking-wide text-slate-500">{slot.label}</p>
                <p className="mt-3 text-2xl font-bold text-indigo-700">{slot.text(slot.entry.value)}</p>
                <p className="mt-2 text-xs font-medium text-slate-500">{formatDateTime(slot.entry.date)}</p>
              </button>
            ) : (
              <article key={slot.key} className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-bold uppercase leading-5 tracking-wide text-slate-500">{slot.label}</p>
                <p className="mt-3 text-base font-bold text-slate-500">Ainda sem recorde</p>
              </article>
            ),
          )}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold text-slate-900">Totais</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
          {[
            [String(totals.sessions), "Sessões"],
            [String(totals.answered), "Questões respondidas"],
            [totals.percentage === null ? "—" : `${totals.percentage}%`, "Aproveitamento geral"],
          ].map(([value, label]) => (
            <article key={label} className="rounded-2xl bg-indigo-50 p-5">
              <p className="text-3xl font-bold text-indigo-700">{value}</p>
              <p className="mt-1 text-sm font-semibold text-indigo-700">{label}</p>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold text-slate-900">Domínio das tabuadas</h2>
        <p className="mt-1 text-sm text-slate-500">
          Dominada com 20 respostas ou mais e pelo menos 90% de acertos.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 desk:grid-cols-5">
          {mastery.map((item) => (
            <article key={item.table} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="whitespace-nowrap text-lg font-bold text-slate-900">× {item.table}</span>
                {item.mastered && (
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold uppercase text-emerald-800">
                    ✓ Dominada
                  </span>
                )}
              </div>
              <p className="mt-4 text-2xl font-bold text-indigo-700">
                {item.percentage === null ? "—" : `${item.percentage}%`}
              </p>
              <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"
                role="img"
                aria-label={
                  item.percentage === null
                    ? "Sem respostas ainda"
                    : `${item.percentage}% de aproveitamento em ${item.answered} respostas`
                }
              >
                <div className="h-full rounded-full bg-indigo-500" style={{ width: `${item.percentage ?? 0}%` }} />
              </div>
              <p className="mt-2 text-xs font-medium text-slate-500">
                {item.answered === 0 ? "Sem respostas" : `${item.answered} respostas`}
              </p>
            </article>
          ))}
        </div>
      </section>

      {openSlot && <RecordDetails slot={openSlot} onClose={() => setOpenKey(null)} />}
    </div>
  );
}
