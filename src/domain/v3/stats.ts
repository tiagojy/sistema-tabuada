import { localDateKey } from "../v2/dates";
import { operationKey } from "../v2/tracking";
import {
  MAX_DAILY_STATS_DAYS,
  type AppData,
  type DailyStat,
  type ModeTally,
  type OperationStat,
  type Session,
  type SessionMode,
  type TableTally,
} from "../v2/types";

/** Maior entre duas datas ISO (ou a que existir). */
function latest(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return a >= b ? a : b;
}

/**
 * RF26/RF28: soma as respostas da sessão nas estatísticas por operação.
 * Nunca altera o original. O número de erros não é guardado (respostas − acertos).
 */
export function mergeOperationStats(
  current: Record<string, OperationStat>,
  session: Record<string, OperationStat>,
): Record<string, OperationStat> {
  const merged: Record<string, OperationStat> = { ...current };
  for (const [key, add] of Object.entries(session)) {
    const before = merged[key];
    merged[key] = before
      ? {
          answered: before.answered + add.answered,
          correct: before.correct + add.correct,
          lastAnsweredAt: latest(before.lastAnsweredAt, add.lastAnsweredAt) as string,
          lastWrongAt: latest(before.lastWrongAt, add.lastWrongAt),
        }
      : { ...add };
  }
  return merged;
}

const addTally = (tally: TableTally | undefined, answered: number, correct: number): TableTally => ({
  answered: (tally?.answered ?? 0) + answered,
  correct: (tally?.correct ?? 0) + correct,
});

/**
 * RF27/RF28: soma a sessão no resumo do dia local em que ela começou
 * (mesmo que termine depois da meia-noite). Por tabuada guarda só respostas e acertos.
 */
export function mergeDailyStats(
  current: Record<string, DailyStat>,
  session: Session,
  byTable: Record<number, TableTally>,
): Record<string, DailyStat> {
  const day = localDateKey(session.startedAt);
  const before = current[day];
  const mode: SessionMode = session.mode;
  const modeBefore: ModeTally | undefined = before?.byMode[mode];

  const byTableNext: Record<string, TableTally> = { ...(before?.byTable ?? {}) };
  for (const [table, tally] of Object.entries(byTable)) {
    byTableNext[table] = addTally(byTableNext[table], tally.answered, tally.correct);
  }

  const next: DailyStat = {
    sessions: (before?.sessions ?? 0) + 1,
    answered: (before?.answered ?? 0) + session.answered,
    correct: (before?.correct ?? 0) + session.correct,
    byMode: {
      ...(before?.byMode ?? {}),
      [mode]: {
        sessions: (modeBefore?.sessions ?? 0) + 1,
        answered: (modeBefore?.answered ?? 0) + session.answered,
        correct: (modeBefore?.correct ?? 0) + session.correct,
      },
    },
    byTable: byTableNext,
  };
  return pruneDailyStats({ ...current, [day]: next });
}

/** RF30: guarda só os 730 dias mais recentes. */
export function pruneDailyStats(
  stats: Record<string, DailyStat>,
  maxDays: number = MAX_DAILY_STATS_DAYS,
): Record<string, DailyStat> {
  const days = Object.keys(stats).sort();
  if (days.length <= maxDays) return stats;
  const keep = new Set(days.slice(days.length - maxDays));
  return Object.fromEntries(Object.entries(stats).filter(([day]) => keep.has(day)));
}

/** Respostas acumuladas desde a v3 (soma das estatísticas por operação). */
export function totalOperationAnswers(data: Pick<AppData, "operationStats">): number {
  return Object.values(data.operationStats).reduce((sum, item) => sum + item.answered, 0);
}

export type HardOperation = {
  key: string;
  factor: number;
  multiplier: number;
  answered: number;
  errors: number;
  /** Taxa de erro em %: (respostas − acertos) ÷ respostas × 100. */
  errorRate: number;
};

export const HARD_OPERATIONS_MIN_ANSWERS = 3;
export const HARD_OPERATIONS_LIMIT = 5;

function parseKey(key: string): { factor: number; multiplier: number } {
  const [factor, multiplier] = key.split("x").map(Number);
  return { factor, multiplier };
}

/** Ordem de desempate: erro mais recente primeiro; depois a chave, para o resultado ser estável. */
function byRecentWrong(a: [string, OperationStat], b: [string, OperationStat]): number {
  const wa = a[1].lastWrongAt ?? "";
  const wb = b[1].lastWrongAt ?? "";
  if (wa !== wb) return wa < wb ? 1 : -1;
  return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
}

/**
 * RF31: até 5 operações com pelo menos 3 respostas, pela maior taxa de erro.
 * Empate: erro mais recente primeiro. 7 × 8 e 8 × 7 ficam separadas, sem somar.
 * Operações sem nenhum erro não entram (taxa 0 não é "difícil").
 */
export function getHardestOperations(data: Pick<AppData, "operationStats">): HardOperation[] {
  return Object.entries(data.operationStats)
    .filter(([, stat]) => stat.answered >= HARD_OPERATIONS_MIN_ANSWERS && stat.answered > stat.correct)
    .sort((a, b) => {
      // compara as taxas por multiplicação cruzada, sem erro de ponto flutuante
      const left = (a[1].answered - a[1].correct) * b[1].answered;
      const right = (b[1].answered - b[1].correct) * a[1].answered;
      if (left !== right) return right - left;
      return byRecentWrong(a, b);
    })
    .slice(0, HARD_OPERATIONS_LIMIT)
    .map(([key, stat]) => ({
      key,
      ...parseKey(key),
      answered: stat.answered,
      errors: stat.answered - stat.correct,
      errorRate: Math.round(((stat.answered - stat.correct) / stat.answered) * 100),
    }));
}

export { operationKey };
