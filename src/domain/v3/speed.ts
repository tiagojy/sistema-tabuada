import { isCorrectAnswer, validateAnswer } from "../answer";
import type { Operation } from "../types";
import { emptyTally, recordAnswer, type Tally } from "../v2/tracking";
import { SPEED_LEVELS, type SpeedLevel, type SpeedRecord } from "../v2/types";
import { shuffledBank } from "./questions";

/**
 * RF21: faixas provisórias, iguais para todas as tabuadas (10 operações).
 * Ficam aqui, em uma constante, para ajustar depois de jogar. Alterar as faixas
 * nunca rebaixa níveis já conquistados (os níveis só sobem).
 */
export const SPEED_BANDS_MS: Record<SpeedLevel, number> = {
  bronze: 60_000,
  silver: 40_000,
  gold: 25_000,
};

/** RF08: duração do aviso visual depois de um acerto (não bloqueia a próxima resposta). */
export const SPEED_CORRECT_FLASH_MS = 200;
/** RF08: tempo em que o campo fica bloqueado depois de um erro. */
export const SPEED_ERROR_LOCK_MS = 1500;
/** RF04: a partir deste total de questões aparece o aviso "Este desafio terá N questões". */
export const SPEED_LONG_WARNING_FROM = 50;

/** RF16: o conjunto vale pela lista exata de tabuadas, sem importar a ordem ("3+7"). */
export function speedSetKey(tables: readonly number[]): string {
  return [...new Set(tables)].sort((a, b) => a - b).join("+");
}

/** RF04: 10 questões por tabuada. */
export function speedQuestionTotal(tables: readonly number[]): number {
  return new Set(tables).size * 10;
}

export type SpeedRun = {
  tables: number[];
  questions: Operation[];
  index: number;
  tally: Tally;
  finished: boolean;
};

/** RF05: banco embaralhado uma única vez; cada operação aparece exatamente uma vez. */
export function createSpeedRun(tables: readonly number[], random: () => number = Math.random): SpeedRun {
  const sorted = [...new Set(tables)].sort((a, b) => a - b);
  return { tables: sorted, questions: shuffledBank(sorted, random), index: 0, tally: emptyTally(), finished: false };
}

export function currentSpeedOperation(run: SpeedRun): Operation {
  return run.questions[run.index];
}

export type SpeedSubmit = {
  run: SpeedRun;
  outcome: "correct" | "incorrect" | "empty" | "ignored";
};

/**
 * RF07/RF09/RF10: corrige a resposta. Uma operação errada não é repetida e conta como erro.
 * O desafio termina quando a resposta da última questão é enviada (certa ou errada).
 */
export function submitSpeedAnswer(run: SpeedRun, answer: string, nowIso: string): SpeedSubmit {
  if (run.finished) return { run, outcome: "ignored" };
  if (validateAnswer(answer) !== null) return { run, outcome: "empty" };

  const operation = currentSpeedOperation(run);
  const correct = isCorrectAnswer(operation, answer);
  const isLast = run.index === run.questions.length - 1;
  return {
    run: {
      ...run,
      tally: recordAnswer(run.tally, operation.factor, correct, { multiplier: operation.multiplier, at: nowIso }),
      finished: isLast,
    },
    outcome: correct ? "correct" : "incorrect",
  };
}

/** Passa para a próxima questão (depois do aviso de acerto ou do feedback de erro). */
export function advanceSpeedRun(run: SpeedRun): SpeedRun {
  return run.finished ? run : { ...run, index: run.index + 1 };
}

/** RN02: o tempo é guardado em milissegundos inteiros. */
export function toTotalMs(elapsedMs: number): number {
  return Math.max(0, Math.round(elapsedMs));
}

/** RF14/RN03: só uma conclusão com zero erros é elegível a recorde ou nível. */
export function isErrorFree(tally: Pick<Tally, "errors">): boolean {
  return tally.errors === 0;
}

export type SpeedRecordResult =
  | { kind: "first" }
  | { kind: "new"; previous: SpeedRecord }
  | { kind: "tie"; previous: SpeedRecord }
  /** Sem erros, mas mais lento que o recorde: nada muda e só o recorde atual aparece. */
  | { kind: "slower"; previous: SpeedRecord }
  /** Com erros: não é elegível (RF14). `previous` pode não existir. */
  | { kind: "ineligible"; previous: SpeedRecord | null };

/** RF17: compara o tempo com o recorde do conjunto. Empate não conta como novo recorde. */
export function compareWithSpeedRecord(
  previous: SpeedRecord | undefined,
  timeMs: number,
  errors: number,
): SpeedRecordResult {
  if (errors > 0) return { kind: "ineligible", previous: previous ?? null };
  if (!previous) return { kind: "first" };
  if (timeMs < previous.timeMs) return { kind: "new", previous };
  if (timeMs === previous.timeMs) return { kind: "tie", previous };
  return { kind: "slower", previous };
}

/** RF20/RF21: todos os níveis atingidos pelo tempo (Ouro implica Prata e Bronze). */
export function levelsReached(timeMs: number): SpeedLevel[] {
  return SPEED_LEVELS.filter((level) => timeMs <= SPEED_BANDS_MS[level]);
}

/** RF24: meta mostrada no cartão, conforme o nível atual. */
export function nextLevelGoal(level: SpeedLevel | null): string {
  const seconds = (l: SpeedLevel) => `${SPEED_BANDS_MS[l] / 1000} s`;
  if (level === null) return `Bronze com ${seconds("bronze")} ou menos`;
  if (level === "bronze") return `Prata com ${seconds("silver")} ou menos`;
  if (level === "silver") return `Ouro com ${seconds("gold")} ou menos`;
  return "Nível máximo alcançado!";
}

export const SPEED_LEVEL_LABELS: Record<SpeedLevel, string> = {
  bronze: "Bronze",
  silver: "Prata",
  gold: "Ouro",
};
