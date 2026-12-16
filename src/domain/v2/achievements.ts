import { countMastered, getTableMastery, getTotals, MASTERY_MIN_ANSWERS } from "./mastery";
import { achievementDate } from "../v3/speedster";
import type { AppData } from "./types";

export type AchievementIconKey =
  | "flag"
  | "flame"
  | "bolt"
  | "target"
  | "timer"
  | "medal"
  | "crown"
  | "route"
  | "calendar-check"
  | "calendar-days";

export type AchievementProgress = {
  current: number;
  goal: number;
  /** Texto extra, como "Melhor: 85%". */
  detail?: string;
};

export type AchievementDefinition = {
  id: string;
  name: string;
  /** RF34: a condição fica sempre visível. */
  description: string;
  icon: AchievementIconKey;
  /** Número exibido dentro da medalha (Mestre do N). */
  badge?: number;
  isUnlocked: (data: AppData) => boolean;
  progress: (data: AppData) => AchievementProgress;
};

const bestStreak = (data: AppData) => data.records.bestStreak?.value ?? 0;
const challenge60 = (data: AppData) => data.records.challenge["60"]?.value ?? 0;

function masterOf(table: number): AchievementDefinition {
  return {
    id: `master-${table}`,
    name: `Mestre do ${table}`,
    description: `Domine a tabuada do ${table}: ${MASTERY_MIN_ANSWERS} respostas ou mais e 90% de acertos.`,
    icon: "medal",
    badge: table,
    isUnlocked: (data) => getTableMastery(table, data.tableStats[String(table)]).mastered,
    progress: (data) => {
      const mastery = getTableMastery(table, data.tableStats[String(table)]);
      return {
        current: mastery.answered,
        goal: MASTERY_MIN_ANSWERS,
        detail:
          mastery.percentage === null
            ? "Aproveitamento atual: sem respostas"
            : `Aproveitamento atual: ${mastery.percentage}%`,
      };
    },
  };
}

/** RF31: catálogo fixo no código (19 conquistas iniciais). */
export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: "first-steps",
    name: "Primeiros passos",
    description: "Conclua a primeira sessão registrada.",
    icon: "flag",
    isUnlocked: (data) => data.totalSessions >= 1,
    progress: (data) => ({ current: Math.min(data.totalSessions, 1), goal: 1 }),
  },
  {
    id: "streak-10",
    name: "Em sequência",
    description: "Acerte 10 questões seguidas em uma sessão.",
    icon: "flame",
    isUnlocked: (data) => bestStreak(data) >= 10,
    progress: (data) => ({ current: Math.min(bestStreak(data), 10), goal: 10 }),
  },
  {
    id: "streak-25",
    name: "Imparável",
    description: "Acerte 25 questões seguidas em uma sessão.",
    icon: "bolt",
    isUnlocked: (data) => bestStreak(data) >= 25,
    progress: (data) => ({ current: Math.min(bestStreak(data), 25), goal: 25 }),
  },
  {
    id: "perfectionist",
    name: "Perfeccionista",
    description: "Tenha 100% de aproveitamento em uma Prática de 20 questões ou mais.",
    icon: "target",
    isUnlocked: (data) => data.bests.practice20Percentage >= 100,
    progress: (data) => ({
      current: data.bests.practice20Percentage,
      goal: 100,
      detail:
        data.bests.practice20Percentage > 0
          ? `Melhor até agora: ${data.bests.practice20Percentage}%`
          : "Ainda sem prática de 20 questões",
    }),
  },
  {
    id: "lightning",
    name: "Relâmpago",
    description: "Faça 20 pontos ou mais em um Desafio de 60 segundos.",
    icon: "timer",
    isUnlocked: (data) => challenge60(data) >= 20,
    progress: (data) => ({
      current: Math.min(challenge60(data), 20),
      goal: 20,
      detail:
        challenge60(data) > 0
          ? `Melhor até agora: ${challenge60(data)} ${challenge60(data) === 1 ? "ponto" : "pontos"}`
          : "Ainda sem Desafio de 60 segundos",
    }),
  },
  ...Array.from({ length: 10 }, (_, i) => masterOf(i + 1)),
  {
    id: "all-tables",
    name: "Tabuada completa",
    description: "Domine as 10 tabuadas.",
    icon: "crown",
    isUnlocked: (data) => countMastered(data) >= 10,
    progress: (data) => ({ current: countMastered(data), goal: 10 }),
  },
  {
    id: "marathon",
    name: "Maratonista",
    description: "Responda 100 questões no total.",
    icon: "route",
    isUnlocked: (data) => getTotals(data).answered >= 100,
    progress: (data) => ({ current: Math.min(getTotals(data).answered, 100), goal: 100 }),
  },
  {
    id: "dedication",
    name: "Dedicação",
    description: "Registre 10 sessões.",
    icon: "calendar-check",
    isUnlocked: (data) => data.totalSessions >= 10,
    progress: (data) => ({ current: Math.min(data.totalSessions, 10), goal: 10 }),
  },
  {
    id: "consistency",
    name: "Constância",
    description: "Pratique em 3 dias diferentes.",
    icon: "calendar-days",
    isUnlocked: (data) => data.practiceDays.length >= 3,
    progress: (data) => ({ current: Math.min(data.practiceDays.length, 3), goal: 3 }),
  },
];

const BY_ID = new Map(ACHIEVEMENTS.map((item) => [item.id, item]));

export function getAchievement(id: string): AchievementDefinition | undefined {
  return BY_ID.get(id);
}

export function isKnownAchievementId(id: string): boolean {
  return BY_ID.has(id);
}

/** RF32/RF33: conquistas cujas condições já valem mas ainda não foram desbloqueadas. */
export function findNewlyUnlocked(data: AppData): AchievementDefinition[] {
  return ACHIEVEMENTS.filter((item) => !(item.id in data.achievements) && item.isUnlocked(data));
}

/** RF34: desbloqueadas primeiro (mais recentes antes), depois as bloqueadas na ordem do catálogo. */
export function sortAchievementsForDisplay(data: AppData): AchievementDefinition[] {
  const unlocked = ACHIEVEMENTS.filter((item) => item.id in data.achievements).sort((a, b) =>
    achievementDate(data.achievements[b.id]).localeCompare(achievementDate(data.achievements[a.id])),
  );
  const locked = ACHIEVEMENTS.filter((item) => !(item.id in data.achievements));
  return [...unlocked, ...locked];
}
