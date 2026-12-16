import { AchievementIcon } from "../../components/AchievementIcon";
import { LockIcon } from "../../components/icons";
import { SpeedMedal } from "../../components/SpeedMedal";
import { sortAchievementsForDisplay } from "../../domain/v2/achievements";
import { SPEED_LEVELS, type AppData } from "../../domain/v2/types";
import { TOTAL_ACHIEVEMENTS } from "../../domain/v3/catalog";
import { nextLevelGoal, SPEED_LEVEL_LABELS } from "../../domain/v3/speed";
import {
  achievementDate,
  getSpeedsterLevel,
  isSpeedsterEntry,
  SPEEDSTER_ACHIEVEMENTS,
} from "../../domain/v3/speedster";
import { describeTableSet, formatDate, formatDuration } from "../../lib/format";

export function AchievementsTab({ data }: { data: AppData }) {
  const items = sortAchievementsForDisplay(data);
  // v3: as 19 da v2 + as 10 Velocista; uma Velocista conta como desbloqueada a partir do Bronze
  const unlockedCount = Object.keys(data.achievements).length;

  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Conquistas</h2>
      <p className="mt-1 text-sm text-slate-500">
        {unlockedCount} de {TOTAL_ACHIEVEMENTS} desbloqueadas. Continue praticando para completar sua coleção.
      </p>
      <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 desk:grid-cols-3">
        {items.map((item) => {
          const unlockedAt = data.achievements[item.id];
          const progress = item.progress(data);
          const percent = Math.min(100, Math.round((progress.current / progress.goal) * 100));
          return (
            <li
              key={item.id}
              className={`rounded-2xl border p-5 sm:p-6 ${unlockedAt ? "border-indigo-100 bg-indigo-50/70" : "border-slate-200 bg-white"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`grid h-12 w-12 place-items-center rounded-2xl ${unlockedAt ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"}`}
                >
                  <AchievementIcon icon={item.icon} badge={item.badge} />
                </div>
                {!unlockedAt && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                    <LockIcon className="h-3.5 w-3.5" /> Bloqueada
                  </span>
                )}
              </div>
              <h3 className={`mt-4 font-bold ${unlockedAt ? "text-slate-900" : "text-slate-700"}`}>{item.name}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">{item.description}</p>
              {unlockedAt ? (
                <p className="mt-4 text-xs font-bold text-indigo-700">
                  Desbloqueada em {formatDate(achievementDate(unlockedAt))}
                </p>
              ) : (
                <div className="mt-4">
                  <div className="flex justify-between gap-2 text-xs font-semibold text-slate-600">
                    <span>
                      {progress.current} de {progress.goal}
                    </span>
                    <span>{percent}%</span>
                  </div>
                  <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
                    role="img"
                    aria-label={`Progresso: ${progress.current} de ${progress.goal}`}
                  >
                    <div className="h-full rounded-full bg-slate-500" style={{ width: `${percent}%` }} />
                  </div>
                  {progress.detail && <p className="mt-2 text-xs font-medium text-slate-600">{progress.detail}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <section className="mt-10" aria-label="Conquistas de velocidade">
        <h2 className="text-lg font-bold text-slate-900">Conquistas de velocidade</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
          O Mestre do N mede a <strong>precisão</strong> (acertos acumulados). O Velocista do N mede a{" "}
          <strong>velocidade</strong>: complete uma única tabuada sem erros no desafio de Velocidade. Cada
          conquista tem os níveis Bronze, Prata e Ouro.
        </p>
        <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 desk:grid-cols-3">
          {SPEEDSTER_ACHIEVEMENTS.map((item) => {
            const entry = data.achievements[item.id];
            const level = getSpeedsterLevel(data, item.table);
            const best = data.records.speed[String(item.table)];
            return (
              <li
                key={item.id}
                className={`rounded-2xl border p-5 sm:p-6 ${level ? "border-indigo-100 bg-indigo-50/70" : "border-slate-200 bg-white"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  {level ? (
                    <SpeedMedal level={level} table={item.table} />
                  ) : (
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
                      <AchievementIcon icon="medal" badge={item.table} />
                    </div>
                  )}
                  {!level && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                      <LockIcon className="h-3.5 w-3.5" /> Bloqueada
                    </span>
                  )}
                </div>
                <h3 className={`mt-4 font-bold ${level ? "text-slate-900" : "text-slate-700"}`}>{item.name}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">{item.description}</p>

                <dl className="mt-4 space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="font-semibold text-slate-600">Nível atual</dt>
                    <dd className="font-bold text-slate-800">{level ? SPEED_LEVEL_LABELS[level] : "Nenhum"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="font-semibold text-slate-600">Melhor tempo</dt>
                    <dd className="font-bold tabular-nums text-slate-800">
                      {best ? formatDuration(best.timeMs) : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="font-semibold text-slate-600">Próxima meta</dt>
                    <dd className="text-right font-bold text-slate-800">{nextLevelGoal(level)}</dd>
                  </div>
                </dl>

                {isSpeedsterEntry(entry) && (
                  <ul className="mt-4 space-y-1 border-t border-indigo-100 pt-3 text-xs font-semibold text-indigo-800">
                    {SPEED_LEVELS.filter((l) => entry.levels[l]).map((l) => (
                      <li key={l}>
                        {SPEED_LEVEL_LABELS[l]} em {formatDate(entry.levels[l] as string)}
                      </li>
                    ))}
                  </ul>
                )}
                <span className="sr-only">{describeTableSet([item.table])}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
