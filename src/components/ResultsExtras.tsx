import type { AchievementDefinition } from "../domain/v2/achievements";
import type { NewRecord } from "../domain/v2/records";
import { formatPoints } from "../lib/format";
import { AchievementIcon } from "./AchievementIcon";
import { AlertIcon, TrophyIcon } from "./icons";

export function recordTitle(record: NewRecord): string {
  if (record.kind === "challenge") return `Desafio de ${record.durationSeconds} s`;
  if (record.kind === "bestStreak") return "Maior sequência de acertos";
  return "Melhor aproveitamento na Prática";
}

export function recordValueText(record: NewRecord): string {
  if (record.kind === "challenge") return formatPoints(record.entry.value);
  if (record.kind === "bestStreak") return `${record.entry.value} ${record.entry.value === 1 ? "acerto" : "acertos"}`;
  return `${record.entry.value}%`;
}

function previousText(record: NewRecord): string {
  if (!record.previous) return "primeiro recorde";
  const before = { ...record, entry: record.previous };
  return `antes: ${recordValueText(before)}`;
}

/** RF24/RNF10: "Novo recorde!" sempre com texto e ícone, nunca só cor. */
export function NewRecordsBanner({ records }: { records: NewRecord[] }) {
  if (records.length === 0) return null;
  return (
    <div className="rounded-2xl bg-amber-50 px-5 py-4 text-amber-900">
      <p className="flex items-center justify-center gap-3 font-bold sm:justify-start">
        <TrophyIcon />
        Novo recorde!
      </p>
      <ul className="mt-2 space-y-1 text-sm font-medium">
        {records.map((record) => (
          <li key={record.kind} className="text-center sm:pl-9 sm:text-left">
            {recordTitle(record)}: <strong className="font-bold">{recordValueText(record)}</strong>{" "}
            <span className="text-amber-800">({previousText(record)})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** RF25: conquistas desbloqueadas na sessão, com ícone e nome em destaque. */
export function UnlockedAchievements({ items }: { items: AchievementDefinition[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-8" aria-label="Conquistas desbloqueadas">
      <h2 className="font-bold text-slate-900">
        {items.length === 1 ? "Conquista desbloqueada" : "Conquistas desbloqueadas"}
      </h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 desk:grid-cols-3">
        {items.map((item) => (
          <article key={item.id} className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-white">
              <AchievementIcon icon={item.icon} badge={item.badge} className="h-6 w-6" />
            </span>
            <h3 className="mt-3 text-sm font-bold text-slate-900">{item.name}</h3>
            <p className="mt-1 text-xs leading-5 text-slate-600">{item.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

/** RNF14: aviso de dados locais, mostrado uma única vez após o primeiro resultado registrado. */
export function FirstResultNotice({ onBackup }: { onBackup: () => void }) {
  return (
    <div role="note" className="mt-6 flex items-start gap-3 rounded-xl bg-sky-50 p-4 text-sm leading-6 text-sky-950">
      <span className="mt-1 shrink-0 text-sky-700">
        <AlertIcon />
      </span>
      <div>
        <p>
          Seu progresso fica salvo só neste aparelho e pode ser perdido ao limpar os dados do navegador
          ou ao trocar de aparelho.
        </p>
        <button onClick={onBackup} className="mt-2 min-h-11 font-bold text-sky-800 underline underline-offset-2 desk:min-h-0">
          Fazer um backup agora
        </button>
      </div>
    </div>
  );
}
