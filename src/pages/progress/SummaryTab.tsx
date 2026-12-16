import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import { getAllMastery, getTotals } from "../../domain/v2/mastery";
import type { AppData, RecordEntry, SpeedRecord } from "../../domain/v2/types";
import { getHardestOperations } from "../../domain/v3/stats";
import {
  describeQuestionCount,
  describeTableSet,
  formatDateTime,
  formatDuration,
  formatFormat,
  formatPoints,
  formatTables,
  modeLabel,
} from "../../lib/format";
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

/** v3 (RF18): detalhes lidos da cópia guardada no próprio recorde. */
function SpeedRecordDetails({ record, onClose }: { record: SpeedRecord; onClose: () => void }) {
  return (
    <Dialog title={describeTableSet(record.tables)} onClose={onClose}>
      <DetailRows
        rows={[
          ["Tempo", formatDuration(record.timeMs)],
          ["Data", formatDateTime(record.date)],
          ["Tabuadas", formatTables(record.tables)],
          ["Respondidas", record.answered],
          ["Acertos", record.correct],
          ["Erros", record.errors],
          ["Maior sequência", record.bestStreak],
        ]}
      />
    </Dialog>
  );
}

export function SummaryTab({ data }: { data: AppData }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [openSpeed, setOpenSpeed] = useState<string | null>(null);
  // RF18: do recorde mais recente para o mais antigo
  const speedRecords = Object.entries(data.records.speed).sort((a, b) => b[1].date.localeCompare(a[1].date));
  const hardest = getHardestOperations(data);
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

      {speedRecords.length > 0 && (
        <section aria-label="Recordes de velocidade">
          <h2 className="text-lg font-bold text-slate-900">Recordes de velocidade</h2>
          <p className="mt-1 text-sm text-slate-500">Seus melhores tempos, do recorde mais recente para o mais antigo.</p>
          <div className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 desk:grid-cols-3">
            {speedRecords.map(([key, record]) => (
              <button
                key={key}
                onClick={() => setOpenSpeed(key)}
                aria-label={`${describeTableSet(record.tables)}: ${formatDuration(record.timeMs)}. Ver detalhes`}
                className="group rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50/30"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{describeTableSet(record.tables)}</span>
                  <span className="text-indigo-500 transition-transform group-hover:translate-x-1" aria-hidden="true">
                    →
                  </span>
                </span>
                <span className="mt-4 block text-2xl font-bold tabular-nums text-indigo-700">
                  {formatDuration(record.timeMs)}
                </span>
                <span className="mt-1 block text-sm font-semibold text-slate-600">
                  {record.correct} de {record.answered} respostas corretas
                </span>
                <span className="mt-3 block text-xs font-medium text-slate-500">{formatDateTime(record.date)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {hardest.length > 0 && (
        <section aria-label="Operações mais difíceis">
          <h2 className="text-lg font-bold text-slate-900">Operações mais difíceis</h2>
          <p className="mt-1 text-sm text-slate-500">
            Operações com maior taxa de erro, considerando a ordem dos fatores.
          </p>
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {hardest.map((item) => (
              <li key={item.key} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
                <span className="grid h-11 shrink-0 place-items-center rounded-xl bg-red-50 px-3 font-bold tabular-nums text-red-700">
                  {item.factor} × {item.multiplier}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold text-slate-800">{item.errorRate}% de erro</span>
                  <span className="block text-sm text-slate-600">em {item.answered} respostas</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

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
      {openSpeed && data.records.speed[openSpeed] && (
        <SpeedRecordDetails record={data.records.speed[openSpeed]} onClose={() => setOpenSpeed(null)} />
      )}
    </div>
  );
}
