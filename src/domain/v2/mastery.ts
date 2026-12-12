import type { AppData, TableTally } from "./types";

/** RF30: dominada com pelo menos 20 respostas acumuladas e 90% ou mais de aproveitamento. */
export const MASTERY_MIN_ANSWERS = 20;
export const MASTERY_MIN_PERCENT = 90;

export type TableMastery = {
  table: number;
  answered: number;
  correct: number;
  /** Aproveitamento acumulado (inteiro arredondado); null sem respostas. */
  percentage: number | null;
  mastered: boolean;
};

export function getTableMastery(table: number, tally: TableTally | undefined): TableMastery {
  const answered = tally?.answered ?? 0;
  const correct = tally?.correct ?? 0;
  return {
    table,
    answered,
    correct,
    percentage: answered === 0 ? null : Math.round((correct / answered) * 100),
    // Comparação exata, sem arredondamento: 89,6% não conta como 90%.
    mastered: answered >= MASTERY_MIN_ANSWERS && correct * 100 >= answered * MASTERY_MIN_PERCENT,
  };
}

export function getAllMastery(data: AppData): TableMastery[] {
  return Array.from({ length: 10 }, (_, i) => getTableMastery(i + 1, data.tableStats[String(i + 1)]));
}

export function countMastered(data: AppData): number {
  return getAllMastery(data).filter((item) => item.mastered).length;
}

export type OverallTotals = { sessions: number; answered: number; correct: number; percentage: number | null };

/** RF39: totais do Resumo (sessões, questões respondidas e aproveitamento geral). */
export function getTotals(data: AppData): OverallTotals {
  const tallies = Object.values(data.tableStats);
  const answered = tallies.reduce((sum, item) => sum + item.answered, 0);
  const correct = tallies.reduce((sum, item) => sum + item.correct, 0);
  return {
    sessions: data.totalSessions,
    answered,
    correct,
    percentage: answered === 0 ? null : Math.round((correct / answered) * 100),
  };
}
