import {
  SPEED_LEVELS,
  type AchievementEntry,
  type AppData,
  type SpeedLevel,
  type SpeedsterEntry,
} from "../v2/types";
import { levelsReached, SPEED_BANDS_MS, SPEED_LEVEL_LABELS } from "./speed";

/** v3 (RF19): uma conquista "Velocista do N" por tabuada, com níveis Bronze, Prata e Ouro. */
export type SpeedsterDefinition = {
  id: string;
  table: number;
  name: string;
  /** RF25: deixa clara a diferença para "Mestre do N" (precisão × velocidade). */
  description: string;
};

const seconds = (level: SpeedLevel) => `${SPEED_BANDS_MS[level] / 1000} s`;

export const SPEEDSTER_ACHIEVEMENTS: readonly SpeedsterDefinition[] = Array.from({ length: 10 }, (_, i) => {
  const table = i + 1;
  return {
    id: `speedster-${table}`,
    table,
    name: `Velocista do ${table}`,
    description: `Mede a velocidade: responda a tabuada do ${table} inteira, sem erros, em ${seconds("bronze")} (Bronze), ${seconds("silver")} (Prata) ou ${seconds("gold")} (Ouro).`,
  };
});

const SPEEDSTER_IDS = new Set(SPEEDSTER_ACHIEVEMENTS.map((item) => item.id));

export function isSpeedsterId(id: string): boolean {
  return SPEEDSTER_IDS.has(id);
}

export function isSpeedsterEntry(entry: AchievementEntry | undefined): entry is SpeedsterEntry {
  return typeof entry === "object" && entry !== null;
}

export function speedsterId(table: number): string {
  return `speedster-${table}`;
}

/** Nível atual da Velocista do N, ou null se ainda não tem nenhum. */
export function getSpeedsterLevel(data: Pick<AppData, "achievements">, table: number): SpeedLevel | null {
  const entry = data.achievements[speedsterId(table)];
  return isSpeedsterEntry(entry) ? entry.level : null;
}

/** Data de desbloqueio de qualquer conquista: a data (v2) ou a do último nível alcançado (Velocista). */
export function achievementDate(entry: AchievementEntry): string {
  if (!isSpeedsterEntry(entry)) return entry;
  const dates = Object.values(entry.levels).filter((date): date is string => Boolean(date));
  return dates.sort().at(-1) ?? "";
}

export function highestLevel(levels: SpeedsterEntry["levels"]): SpeedLevel | null {
  return [...SPEED_LEVELS].reverse().find((level) => levels[level]) ?? null;
}

export type SpeedsterUpdate = {
  achievements: Record<string, AchievementEntry>;
  table: number;
  /** Níveis registrados nesta sessão (todos os atingidos que ainda não existiam). */
  newLevels: SpeedLevel[];
  /** Nível mais alto alcançado agora, para o aviso "Velocista do 7: Prata!". */
  reachedLevel: SpeedLevel | null;
};

/**
 * RF20–RF22/RN05: depois de uma sessão de Velocidade concluída, sem erros e com exatamente
 * uma tabuada, compara o tempo com as faixas. O nível só sobe, nunca desce, e todos os níveis
 * atingidos de uma vez recebem a data da sessão.
 */
export function applySpeedsterLevels(
  achievements: Record<string, AchievementEntry>,
  table: number,
  timeMs: number,
  date: string,
): SpeedsterUpdate {
  const id = speedsterId(table);
  const current = achievements[id];
  const levels: SpeedsterEntry["levels"] = isSpeedsterEntry(current) ? { ...current.levels } : {};

  const newLevels = levelsReached(timeMs).filter((level) => !levels[level]);
  for (const level of newLevels) levels[level] = date;

  if (newLevels.length === 0) {
    return { achievements, table, newLevels, reachedLevel: null };
  }
  const level = highestLevel(levels) as SpeedLevel;
  return {
    achievements: { ...achievements, [id]: { level, levels } },
    table,
    newLevels,
    reachedLevel: highestLevel(Object.fromEntries(newLevels.map((l) => [l, date]))),
  };
}

export const levelLabel = (level: SpeedLevel) => SPEED_LEVEL_LABELS[level];
