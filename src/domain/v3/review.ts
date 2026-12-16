import { shuffle, type RandomFn } from "../operations";
import type { Operation } from "../types";
import { operationKey } from "../v2/tracking";
import type { AppData, OperationStat, TableTally } from "../v2/types";
import { totalOperationAnswers } from "./stats";

/** RF34 (regra inicial, a calibrar): sessão de 20 questões = até 12 da lista A + até 8 da B. */
export const REVIEW_SIZE = 20;
export const REVIEW_LIST_A_MAX = 12;
export const REVIEW_LIST_B_MAX = 8;
/** RF33: respostas acumuladas desde a v3 para liberar a Revisão. */
export const REVIEW_MIN_ANSWERS = 30;
/** RF38: respostas mínimas por tabuada para entrar na sugestão de reforço. */
export const SUGGESTION_MIN_ANSWERS = 20;

const toOperation = (key: string): Operation => {
  const [factor, multiplier] = key.split("x").map(Number);
  return { factor, multiplier };
};

/** RF34 (lista A): taxa de erro suavizada, (erros + 1) ÷ (respostas + 2). */
export function smoothedErrorRate(stat: OperationStat): number {
  return (stat.answered - stat.correct + 1) / (stat.answered + 2);
}

/**
 * Lista A: operações que já tiveram pelo menos um erro, da maior taxa suavizada para a menor.
 * Empate: erro mais recente primeiro (e a chave, só para o resultado ser estável).
 */
export function buildListA(
  operationStats: Record<string, OperationStat>,
  limit: number = REVIEW_LIST_A_MAX,
): Operation[] {
  return Object.entries(operationStats)
    .filter(([, stat]) => stat.answered > stat.correct)
    .sort((a, b) => {
      // compara frações por multiplicação cruzada (sem erro de ponto flutuante)
      const left = (a[1].answered - a[1].correct + 1) * (b[1].answered + 2);
      const right = (b[1].answered - b[1].correct + 1) * (a[1].answered + 2);
      if (left !== right) return right - left;
      const wa = a[1].lastWrongAt ?? "";
      const wb = b[1].lastWrongAt ?? "";
      if (wa !== wb) return wa < wb ? 1 : -1;
      return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
    })
    .slice(0, limit)
    .map(([key]) => toOperation(key));
}

/**
 * RF34: as tabuadas de menor domínio (acertos ÷ respostas), só entre as que têm respostas.
 * Empate: menos respostas acumuladas; persistindo, a de menor número.
 */
export function lowestDomainTables(tableStats: Record<string, TableTally>, count: number): number[] {
  return Object.entries(tableStats)
    .filter(([, tally]) => tally.answered > 0)
    .sort((a, b) => {
      const left = a[1].correct * b[1].answered;
      const right = b[1].correct * a[1].answered;
      if (left !== right) return left - right; // menor domínio primeiro
      if (a[1].answered !== b[1].answered) return a[1].answered - b[1].answered;
      return Number(a[0]) - Number(b[0]);
    })
    .slice(0, count)
    .map(([table]) => Number(table));
}

/**
 * Lista B: até 8 operações que não estão na lista A.
 *  1. pares comutativos das operações da A (8 × 7 para 7 × 8), na ordem da A, mesmo nunca respondidos;
 *  2. vagas restantes: operações sorteadas das duas tabuadas de menor domínio.
 */
export function buildListB(
  listA: readonly Operation[],
  tableStats: Record<string, TableTally>,
  random: RandomFn,
  limit: number = REVIEW_LIST_B_MAX,
): Operation[] {
  const inA = new Set(listA.map((op) => operationKey(op.factor, op.multiplier)));
  const listB: Operation[] = [];
  const inB = new Set<string>();

  for (const op of listA) {
    if (listB.length >= limit) break;
    const pair = { factor: op.multiplier, multiplier: op.factor };
    const key = operationKey(pair.factor, pair.multiplier);
    if (inA.has(key) || inB.has(key)) continue; // 7 × 7 é o próprio par; ou o par já está na A
    listB.push(pair);
    inB.add(key);
  }

  if (listB.length < limit) {
    const tables = lowestDomainTables(tableStats, 2);
    const pool: Operation[] = tables
      .flatMap((factor) => Array.from({ length: 10 }, (_, i) => ({ factor, multiplier: i + 1 })))
      .filter((op) => {
        const key = operationKey(op.factor, op.multiplier);
        return !inA.has(key) && !inB.has(key);
      });
    for (const op of shuffle(pool, random).slice(0, limit - listB.length)) listB.push(op);
  }
  return listB;
}

const keyOf = (op: Operation) => operationKey(op.factor, op.multiplier);

/**
 * Ordena de forma aleatória sem repetir a mesma operação em questões consecutivas.
 * Quando isso é matematicamente impossível (uma operação ocupa mais de metade dos lugares),
 * repete o mínimo possível. Com uma única operação distinta, a repetição é permitida (RF34).
 * Determinístico para um gerador aleatório fixo (RNF03).
 */
export function arrangeWithoutAdjacentRepeats(items: readonly Operation[], random: RandomFn): Operation[] {
  const counts = new Map<string, number>();
  const sample = new Map<string, Operation>();
  for (const op of items) {
    counts.set(keyOf(op), (counts.get(keyOf(op)) ?? 0) + 1);
    sample.set(keyOf(op), op);
  }

  const result: Operation[] = [];
  let previous: string | null = null;
  const total = items.length;

  while (result.length < total) {
    const remaining = total - result.length;
    const options = [...counts.entries()].filter(([, n]) => n > 0).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const notPrevious = options.filter(([key]) => key !== previous);

    // Candidatas que ainda permitem terminar sem repetição: depois de escolher `key`,
    // sobram remaining − 1 lugares; uma operação x ≠ key cabe se count ≤ ceil(m/2),
    // e a própria `key` (que seria vizinha) se count ≤ floor(m/2).
    const feasible = notPrevious.filter(([key]) => {
      const m = remaining - 1;
      return options.every(([other, n]) => {
        const left = other === key ? n - 1 : n;
        const limit = other === key ? Math.floor(m / 2) : Math.ceil(m / 2);
        return left <= limit;
      });
    });

    let pool = feasible;
    if (pool.length === 0) {
      // Impossível evitar repetição: usa a mais frequente que não seja a anterior (ou a anterior, se for a única).
      const source = notPrevious.length > 0 ? notPrevious : options;
      const max = Math.max(...source.map(([, n]) => n));
      pool = source.filter(([, n]) => n === max);
    }
    const [chosen] = pool[Math.floor(random() * pool.length)];
    result.push(sample.get(chosen) as Operation);
    counts.set(chosen, (counts.get(chosen) ?? 0) - 1);
    previous = chosen;
  }
  return result;
}

/**
 * RF34: compõe as 20 questões da Revisão.
 * A lista A tem pelo menos uma operação (a Revisão só é liberada com ao menos uma operação errada).
 * Se faltarem operações distintas para chegar a 20, as da lista A são repetidas, em ciclo.
 */
export function composeReview(
  data: Pick<AppData, "operationStats" | "tableStats">,
  random: RandomFn = Math.random,
): Operation[] {
  const listA = buildListA(data.operationStats);
  if (listA.length === 0) return [];
  const listB = buildListB(listA, data.tableStats, random);

  const items: Operation[] = [...listA, ...listB];
  for (let i = 0; items.length < REVIEW_SIZE; i += 1) items.push(listA[i % listA.length]);

  return arrangeWithoutAdjacentRepeats(items.slice(0, REVIEW_SIZE), random);
}

export type ReviewAvailability =
  | { available: true; answers: number }
  | { available: false; reason: "needs-answers" | "needs-errors"; message: string; answers: number };

/** RF33: libera com pelo menos 30 respostas desde a v3 e pelo menos uma operação errada. */
export function getReviewAvailability(data: Pick<AppData, "operationStats">): ReviewAvailability {
  const answers = totalOperationAnswers(data);
  if (answers < REVIEW_MIN_ANSWERS) {
    const missing = REVIEW_MIN_ANSWERS - answers;
    return {
      available: false,
      reason: "needs-answers",
      answers,
      message: `Responda mais ${missing} ${missing === 1 ? "questão" : "questões"} para liberar a revisão`,
    };
  }
  const hasWrong = Object.values(data.operationStats).some((stat) => stat.answered > stat.correct);
  if (!hasWrong) {
    return {
      available: false,
      reason: "needs-errors",
      answers,
      message: "A revisão será liberada quando houver operações respondidas incorretamente",
    };
  }
  return { available: true, answers };
}

/**
 * RF38: "reforçar as tabuadas X e Y": as duas de menor domínio entre as que têm pelo menos
 * 20 respostas na estatística por tabuada (inclui o histórico da v2). Só aparece com pelo
 * menos duas tabuadas assim (nunca uma sugestão incompleta).
 */
export function suggestReinforcement(tableStats: Record<string, TableTally>): [number, number] | null {
  const eligible = Object.fromEntries(
    Object.entries(tableStats).filter(([, tally]) => tally.answered >= SUGGESTION_MIN_ANSWERS),
  );
  const [a, b] = lowestDomainTables(eligible, 2);
  if (a === undefined || b === undefined) return null;
  return [a, b].sort((x, y) => x - y) as [number, number];
}
