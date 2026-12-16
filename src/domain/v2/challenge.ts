import { isCorrectAnswer, validateAnswer } from "../answer";
import { extendQuestions, createQuestions } from "../operations";
import type { Operation, PracticeConfig } from "../types";
import { emptyTally, recordAnswer, type Tally } from "./tracking";
import { type ChallengeDuration } from "./types";

/** RF18: tempos do feedback antes de passar sozinho para a próxima questão. */
export const FEEDBACK_MS = { correct: 500, incorrect: 1500 } as const;
/** RF20: tempo em que "Tempo esgotado!" aparece antes dos resultados. */
export const TIMES_UP_MS = 1000;
/** RF14: contagem regressiva 3-2-1. */
export const COUNTDOWN_FROM = 3;
/** RNF06: a tela atualiza o tempo a cada 250 ms. */
export const TICK_MS = 250;
/** RNF08: marcos anunciados a leitores de tela. */
export const ANNOUNCE_AT_SECONDS = [30, 10] as const;

export type ChallengeRun = {
  tables: number[];
  questions: Operation[];
  index: number;
  tally: Tally;
};

/** RF13: ordem sempre aleatória e sem limite de questões. */
function runConfig(tables: number[]): PracticeConfig {
  return { tables, order: "random", questionCount: "unlimited" };
}

export function createChallengeRun(tables: number[], random: () => number = Math.random): ChallengeRun {
  const sorted = [...new Set(tables)].sort((a, b) => a - b);
  return {
    tables: sorted,
    questions: createQuestions(runConfig(sorted), random),
    index: 0,
    tally: emptyTally(),
  };
}

export function currentOperation(run: ChallengeRun): Operation {
  return run.questions[run.index];
}

/** RF16 / RN06: o tempo vem do instante de início, não da soma de intervalos. */
export function remainingMs(durationSeconds: ChallengeDuration, elapsedMs: number): number {
  return Math.max(0, durationSeconds * 1000 - elapsedMs);
}

export function isTimeOver(durationSeconds: ChallengeDuration, elapsedMs: number): boolean {
  return elapsedMs >= durationSeconds * 1000;
}

/** RNF06: a tela mostra segundos inteiros (arredondados para cima). */
export function remainingSeconds(durationSeconds: ChallengeDuration, elapsedMs: number): number {
  return Math.ceil(remainingMs(durationSeconds, elapsedMs) / 1000);
}

export type SubmitOutcome = "correct" | "incorrect" | "empty" | "time-over";

export type SubmitResult = { run: ChallengeRun; outcome: SubmitOutcome };

/**
 * RF17, RF19 e RF20: valida e corrige a resposta. Uma resposta enviada antes
 * de o tempo zerar conta; depois disso é descartada. Erros não pontuam e zeram a sequência.
 */
export function submitChallengeAnswer(
  run: ChallengeRun,
  answer: string,
  durationSeconds: ChallengeDuration,
  elapsedMs: number,
  /** v3 (RF02): momento da resposta, para as estatísticas por operação. Sem ele, só os contadores da v2. */
  nowIso?: string,
): SubmitResult {
  if (isTimeOver(durationSeconds, elapsedMs)) return { run, outcome: "time-over" };
  if (validateAnswer(answer) !== null) return { run, outcome: "empty" };

  const operation = currentOperation(run);
  const correct = isCorrectAnswer(operation, answer);
  return {
    run: {
      ...run,
      tally: recordAnswer(
        run.tally,
        operation.factor,
        correct,
        nowIso ? { multiplier: operation.multiplier, at: nowIso } : undefined,
      ),
    },
    outcome: correct ? "correct" : "incorrect",
  };
}

/** RF13: passa à próxima questão, gerando um novo ciclo quando necessário. */
export function advanceChallenge(run: ChallengeRun, random: () => number = Math.random): ChallengeRun {
  const nextIndex = run.index + 1;
  const questions =
    nextIndex >= run.questions.length
      ? [...run.questions, ...extendQuestions(run.questions, runConfig(run.tables), random)]
      : run.questions;
  return { ...run, questions, index: nextIndex };
}

/** RN05: a pontuação do Desafio é o número de acertos. */
export function challengeScore(run: ChallengeRun): number {
  return run.tally.correct;
}

/** RNF08: devolve o aviso para leitores de tela quando o tempo cruza um marco. */
export function announcementFor(previousSeconds: number, currentSeconds: number): string | null {
  if (currentSeconds <= 0 && previousSeconds > 0) return "Tempo esgotado";
  for (const mark of ANNOUNCE_AT_SECONDS) {
    if (previousSeconds > mark && currentSeconds <= mark) return `${mark} segundos restantes`;
  }
  return null;
}
