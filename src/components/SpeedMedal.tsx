import { SPEED_LEVEL_LABELS } from "../domain/v3/speed";
import type { SpeedLevel } from "../domain/v2/types";
import { AchievementIcon } from "./AchievementIcon";

const STYLES: Record<SpeedLevel, { badge: string; text: string }> = {
  bronze: { badge: "bg-amber-700 text-white", text: "text-amber-800" },
  silver: { badge: "bg-slate-500 text-white", text: "text-slate-700" },
  gold: { badge: "bg-yellow-500 text-yellow-950", text: "text-yellow-800" },
};

/** Medalha do nível Velocista. O nível sempre aparece por escrito, nunca só pela cor (RNF10). */
export function SpeedMedal({
  level,
  table,
  size = "md",
  showLabel = true,
}: {
  level: SpeedLevel;
  table?: number;
  size?: "sm" | "md";
  showLabel?: boolean;
}) {
  const style = STYLES[level];
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`grid shrink-0 place-items-center rounded-xl ${style.badge} ${size === "md" ? "h-11 w-11" : "h-8 w-8"}`}
      >
        <AchievementIcon icon="medal" badge={table} className={size === "md" ? "h-7 w-7" : "h-5 w-5"} />
      </span>
      {showLabel && <span className={`text-sm font-bold ${style.text}`}>{SPEED_LEVEL_LABELS[level]}</span>}
    </span>
  );
}
