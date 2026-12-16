import { getResult, isSameOperation, shuffle, type RandomFn } from "../operations";
import { sanitizeAnswer, validateAnswer } from "../answer";
import type { Operation, QuestionFormat } from "../types";

/**
 * v3 (RF39–RF42): como a questão aparece.
 *  - traditional:   A × B = ?   (resposta = A × B)
 *  - missing-first: ? × B = R   (resposta = A)
 *  - missing-second: A × ? = R  (resposta = B)
 */
export type Presentation = "traditional" | "missing-first" | "missing-second";

export type Question = Operation & { presentation: Presentation };

export const QUESTION_FORMATS: readonly QuestionFormat[] = ["traditional", "missing", "mixed"];

export const QUESTION_FORMAT_LABELS: Record<QuestionFormat, string> = {
  traditional: "Tradicional",
  missing: "Número que falta",
  mixed: "Misto",
};

/** Número que o jogador deve digitar, sempre calculado pelo sistema (RF41). */
export function expectedAnswer(question: Question): number {
  if (question.presentation === "missing-first") return question.factor;
  if (question.presentation === "missing-second") return question.multiplier;
  return getResult(question);
}

/** RF41: mesmas validações da v1 (só dígitos, até 3 caracteres, vazia não é enviada). */
export function isCorrectQuestionAnswer(question: Question, answer: string): boolean {
  return validateAnswer(answer) === null && Number(sanitizeAnswer(answer)) === expectedAnswer(question);
}

export const traditional = (operation: Operation): Question => ({ ...operation, presentation: "traditional" });

/** RF42: em caso de erro, o feedback mostra a conta completa, A × B = R. */
export function describeFullOperation(question: Operation): string {
  return `${question.factor} × ${question.multiplier} = ${getResult(question)}`;
}

/**
 * RF40: quando o número escondido pode ser o primeiro fator.
 * Com um só primeiro fator possível (uma tabuada), esconde apenas o multiplicador.
 */
export function canHideFirstFactor(operations: readonly Operation[], tables?: readonly number[]): boolean {
  const distinctFirstFactors = tables
    ? new Set(tables).size
    : new Set(operations.map((operation) => operation.factor)).size;
  return distinctFirstFactors > 1;
}

/**
 * Aplica o formato a uma operação.
 * "mixed" sorteia o formato de cada questão individualmente (50% cada, a menos que o
 * documento defina outra proporção); "missing" esconde A ou B com a mesma chance
 * quando há mais de um primeiro fator, e só B quando há um.
 */
export function presentOperation(
  operation: Operation,
  format: QuestionFormat,
  hideFirstAllowed: boolean,
  random: RandomFn = Math.random,
): Question {
  const useMissing = format === "missing" || (format === "mixed" && random() < 0.5);
  if (!useMissing) return traditional(operation);
  if (!hideFirstAllowed) return { ...operation, presentation: "missing-second" };
  return { ...operation, presentation: random() < 0.5 ? "missing-first" : "missing-second" };
}

/** Aplica o formato a uma lista de operações (Prática: o número de tabuadas escolhidas decide). */
export function presentOperations(
  operations: readonly Operation[],
  format: QuestionFormat,
  hideFirstAllowed: boolean,
  random: RandomFn = Math.random,
): Question[] {
  return operations.map((operation) => presentOperation(operation, format, hideFirstAllowed, random));
}

/**
 * RF05/RF09: operações exatamente uma vez cada, em ordem aleatória, embaralhadas uma única vez.
 * (Usado pela Velocidade; a Prática continua usando os ciclos da v1.)
 */
export function shuffledBank(tables: readonly number[], random: RandomFn = Math.random): Operation[] {
  const sorted = [...new Set(tables)].sort((a, b) => a - b);
  const bank = sorted.flatMap((factor) =>
    Array.from({ length: 10 }, (_, i) => ({ factor, multiplier: i + 1 })),
  );
  return shuffle(bank, random);
}

export { isSameOperation };
