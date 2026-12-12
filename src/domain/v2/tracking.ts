import type { TableTally } from "./types";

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
};

export function emptyTally(): Tally {
  return { answered: 0, correct: 0, errors: 0, streak: 0, bestStreak: 0, byTable: {} };
}

/** Registra uma resposta enviada. Não altera o objeto original. */
export function recordAnswer(tally: Tally, factor: number, isCorrect: boolean): Tally {
  const previous = tally.byTable[factor] ?? { answered: 0, correct: 0 };
  const streak = isCorrect ? tally.streak + 1 : 0;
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
  };
}
