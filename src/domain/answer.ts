import { getResult } from "./operations";
import type { Operation } from "./types";

/** RF25: o maior resultado possível é 100, então 3 caracteres bastam. */
export const MAX_ANSWER_LENGTH = 3;

/** Mantém só dígitos e respeita o tamanho máximo (letras, símbolos e colagens). */
export function sanitizeAnswer(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, MAX_ANSWER_LENGTH);
}

/** RF25: devolve a mensagem de erro, ou null quando a resposta pode ser enviada. */
export function validateAnswer(answer: string): string | null {
  return answer.trim() === "" ? "Digite uma resposta" : null;
}

/** RF26: compara a resposta com o resultado calculado pelo sistema. */
export function isCorrectAnswer(operation: Operation, answer: string): boolean {
  return validateAnswer(answer) === null && Number(answer) === getResult(operation);
}
