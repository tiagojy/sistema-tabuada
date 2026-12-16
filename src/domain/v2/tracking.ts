import type { OperationStat, TableTally } from "./types";

/** Contadores de uma sessão em andamento (Prática ou Desafio). */
export type Tally = {
  answered: number;
  correct: number;
  errors: number;
  /** Acertos consecutivos no momento (um erro zera). */
  streak: number;
  bestStreak: number;
  /** RF29: respostas e acertos por tabuada (o fator A de A × B). */
  byTable: Record<number, TableTally>;
  /** v3 (RF26): respostas por operação ("7x8"), só quando `detail` é informado. */
  byOperation: Record<string, OperationStat>;
};

export function emptyTally(): Tally {
  return { answered: 0, correct: 0, errors: 0, streak: 0, bestStreak: 0, byTable: {}, byOperation: {} };
}

/** v3 (RN08): a chave respeita a ordem dos fatores: 7x8 e 8x7 são operações diferentes. */
export function operationKey(factor: number, multiplier: number): string {
  return `${factor}x${multiplier}`;
}

/** Quando e qual operação foi respondida (para as estatísticas por operação da v3). */
export type AnswerDetail = { multiplier: number; at: string };

/**
 * Registra uma resposta enviada. Não altera o objeto original.
 * Com `detail`, também atualiza a estatística da operação (v3); a resposta conta
 * sempre para a tabuada do primeiro fator, mesmo quando ele estava escondido (RF28).
 */
export function recordAnswer(
  tally: Tally,
  factor: number,
  isCorrect: boolean,
  detail?: AnswerDetail,
): Tally {
  const previous = tally.byTable[factor] ?? { answered: 0, correct: 0 };
  const streak = isCorrect ? tally.streak + 1 : 0;

  let byOperation = tally.byOperation;
  if (detail) {
    const key = operationKey(factor, detail.multiplier);
    const before = tally.byOperation[key];
    byOperation = {
      ...tally.byOperation,
      [key]: {
        answered: (before?.answered ?? 0) + 1,
        correct: (before?.correct ?? 0) + (isCorrect ? 1 : 0),
        lastAnsweredAt: detail.at,
        lastWrongAt: isCorrect ? (before?.lastWrongAt ?? null) : detail.at,
      },
    };
  }

  return {
    answered: tally.answered + 1,
    correct: tally.correct + (isCorrect ? 1 : 0),
    errors: tally.errors + (isCorrect ? 0 : 1),
    streak,
    bestStreak: Math.max(tally.bestStreak, streak),
    byTable: {
      ...tally.byTable,
      [factor]: {
        answered: previous.answered + 1,
        correct: previous.correct + (isCorrect ? 1 : 0),
      },
    },
    byOperation,
  };
}
