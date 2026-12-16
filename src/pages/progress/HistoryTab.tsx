import { useState, type ReactElement } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Dialog } from "../../components/Dialog";
import { BoltIcon, ChallengeIcon, PencilIcon, ReviewIcon } from "../../components/icons";
import type { AppData, Session, SessionMode } from "../../domain/v2/types";
import {
  describeQuestionCount,
  formatDate,
  formatDateTime,
  formatDuration,
  formatFormat,
  formatTables,
  formatTime,
  modeLabel,
  sessionSummary,
} from "../../lib/format";
import { DetailRows } from "./DetailRows";

type Filter = "all" | SessionMode;
/** v3 (RF46): Todos, Prática, Revisão, Desafio por tempo e Velocidade. */
const FILTERS: [Filter, string][] = [
  ["all", "Todos"],
  ["practice", "Prática"],
  ["review", "Revisão"],
  ["challenge", "Desafio por tempo"],
  ["speed", "Velocidade"],
];

const MODE_STYLE: Record<SessionMode, { box: string; icon: ReactElement }> = {
  practice: { box: "bg-sky-50 text-sky-700", icon: <PencilIcon /> },
  review: { box: "bg-indigo-50 text-indigo-700", icon: <ReviewIcon /> },
  challenge: { box: "bg-violet-50 text-violet-700", icon: <ChallengeIcon /> },
  speed: { box: "bg-amber-50 text-amber-700", icon: <BoltIcon /> },
};

function SessionDetails({ session, onClose }: { session: Session; onClose: () => void }) {
  const rows: [string, string | number][] = [
    ["Modo", modeLabel(session.mode)],
    ["Início", formatDateTime(session.startedAt)],
    ["Tabuadas", formatTables(session.tables)],
  ];
  if (session.mode === "practice") {
    rows.push(["Formato", formatFormat(session.format)]);
    rows.push(["Ordem", session.order === "sequential" ? "Sequencial" : "Aleatória"]);
    if (session.questionCount) rows.push(["Quantidade", describeQuestionCount(session.questionCount)]);
  } else if (session.mode === "review") {
    rows.push(["Formato", formatFormat(session.format)]);
  } else if (session.mode === "speed") {
    rows.push(["Tempo total", formatDuration(session.totalMs ?? 0)]);
  } else {
    rows.push(["Duração", `${session.durationSeconds} segundos`]);
  }
  rows.push(
    ["Respondidas", session.answered],
    ["Acertos", session.correct],
    ["Erros", session.errors],
    ["Aproveitamento", `${session.percentage}%`],
  );
  if (session.score !== undefined) rows.push(["Pontuação", session.score]);
  rows.push(["Maior sequência", session.bestStreak]);
  return (
    <Dialog title={`Detalhes — ${modeLabel(session.mode)}`} onClose={onClose}>
      <DetailRows rows={rows} />
      <p className="mt-3 break-all text-[11px] text-slate-500">Identificador: {session.id}</p>
    </Dialog>
  );
}

export function HistoryTab({
  data,
  onClear,
}: {
  data: AppData;
  /** Chamado depois que a pessoa confirma "Limpar histórico". */
  onClear: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const visible = data.sessions.filter((session) => filter === "all" || session.mode === filter);
  const selected = data.sessions.find((session) => session.id === selectedId);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-full overflow-x-auto">
        <div className="flex min-w-max rounded-xl bg-slate-100 p-1" role="group" aria-label="Filtrar por modo">
          {FILTERS.map(([value, label]) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`min-h-11 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-bold ${filter === value ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"}`}
            >
              {label}
            </button>
          ))}
        </div>
        </div>
        <button
          onClick={() => setConfirmClear(true)}
          disabled={data.sessions.length === 0}
          className="min-h-11 self-start text-sm font-bold text-red-700 disabled:text-slate-400 sm:self-auto"
        >
          Limpar histórico
        </button>
      </div>

      <p className="mt-3 text-xs font-medium text-slate-500">
        O histórico guarda as últimas 100 sessões. Recordes, domínio e conquistas não são afetados.
      </p>

      <ul className="mt-4 space-y-3">
        {visible.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-slate-300 px-4 py-12 text-center text-sm font-medium text-slate-600">
            {data.sessions.length === 0
              ? "Nenhuma sessão registrada ainda. Faça uma prática ou um desafio para começar."
              : "Nenhuma sessão neste filtro."}
          </li>
        ) : (
          visible.map((session) => (
            <li key={session.id}>
              <button
                onClick={() => setSelectedId(session.id)}
                className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50/30 sm:gap-4"
              >
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${MODE_STYLE[session.mode].box}`}>
                  {MODE_STYLE[session.mode].icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-slate-900">{modeLabel(session.mode)}</span>
                  <span className="block text-sm text-slate-600">
                    {formatDate(session.startedAt)} · {formatTime(session.startedAt)}
                  </span>
                  <span className="mt-0.5 block text-sm font-bold text-slate-700 sm:hidden">
                    {sessionSummary(session)}
                  </span>
                </span>
                <span className="hidden whitespace-nowrap text-right text-sm font-bold text-slate-700 sm:block">
                  {sessionSummary(session)}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>

      {selected && <SessionDetails session={selected} onClose={() => setSelectedId(null)} />}
      <ConfirmDialog
        open={confirmClear}
        title="Limpar histórico?"
        description="Todas as sessões da lista serão removidas. Seu perfil, recordes, domínio das tabuadas e conquistas continuam salvos. Esta ação não pode ser desfeita."
        confirmLabel="Limpar histórico"
        cancelLabel="Cancelar"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          onClear();
        }}
      />
    </div>
  );
}
