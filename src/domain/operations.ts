import type { Operation, PracticeConfig } from "./types";

export const TABLE_NUMBERS: readonly number[] = Array.from({ length: 10 }, (_, i) => i + 1);

export type RandomFn = () => number;

/** RN02: o resultado é sempre calculado pelo sistema. */
export function getResult(operation: Operation): number {
  return operation.factor * operation.multiplier;
}

export function isSameOperation(a: Operation, b: Operation): boolean {
  return a.factor === b.factor && a.multiplier === b.multiplier;
}

/** RF15 e RF16: banco com todas as operações A × B, em ordem sequencial. */
export function buildOperationBank(tables: readonly number[]): Operation[] {
  const sortedTables = [...new Set(tables)].sort((a, b) => a - b);
  return sortedTables.flatMap((factor) =>
    TABLE_NUMBERS.map((multiplier) => ({ factor, multiplier })),
  );
}

/** RF17: embaralhamento Fisher-Yates (não altera o array original). */
export function shuffle<T>(items: readonly T[], random: RandomFn = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

/**
 * Um ciclo contém cada operação do banco exatamente uma vez.
 * RF18: no modo aleatório, a primeira operação do ciclo nunca repete
 * a última do ciclo anterior (`previous`).
 */
export function createCycle(
  config: Pick<PracticeConfig, "tables" | "order">,
  random: RandomFn = Math.random,
  previous?: Operation,
): Operation[] {
  const bank = buildOperationBank(config.tables);
  if (config.order === "sequential") return bank;

  const cycle = shuffle(bank, random);
  if (previous && cycle.length > 1 && isSameOperation(cycle[0], previous)) {
    const last = cycle.length - 1;
    [cycle[0], cycle[last]] = [cycle[last], cycle[0]];
  }
  return cycle;
}

/** RF18 / RF20: gera o próximo ciclo a partir das questões já existentes. */
export function extendQuestions(
  existing: readonly Operation[],
  config: PracticeConfig,
  random: RandomFn = Math.random,
): Operation[] {
  return createCycle(config, random, existing[existing.length - 1]);
}

/**
 * RF15–RF20: sequência completa de questões da prática.
 * Com limite: exatamente N questões (ciclos repetidos se N > banco, corte se N < banco).
 * Sem limite: apenas o primeiro ciclo; os próximos são pedidos com `extendQuestions`.
 */
export function createQuestions(
  config: PracticeConfig,
  random: RandomFn = Math.random,
): Operation[] {
  const questions = createCycle(config, random);
  if (config.questionCount === "unlimited") return questions;

  const target = Number(config.questionCount);
  while (questions.length < target) {
    questions.push(...extendQuestions(questions, config, random));
  }
  return questions.slice(0, target);
}
