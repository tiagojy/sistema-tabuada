import { AchievementIcon } from "../../components/AchievementIcon";
import { LockIcon } from "../../components/icons";
import { sortAchievementsForDisplay } from "../../domain/v2/achievements";
import type { AppData } from "../../domain/v2/types";
import { formatDate } from "../../lib/format";

export function AchievementsTab({ data }: { data: AppData }) {
  const items = sortAchievementsForDisplay(data);
  const unlockedCount = Object.keys(data.achievements).length;

  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Conquistas</h2>
      <p className="mt-1 text-sm text-slate-500">
        {unlockedCount} de {items.length} desbloqueadas. Continue praticando para completar sua coleção.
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
                <p className="mt-4 text-xs font-bold text-indigo-700">Desbloqueada em {formatDate(unlockedAt)}</p>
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
    </div>
  );
}
