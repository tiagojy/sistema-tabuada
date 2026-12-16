import type { Operation } from "../types";
import { emptyTally, recordAnswer, type Tally } from "../v2/tracking";
import { createEmptyData, type AppData, type OperationStat } from "../v2/types";
import { newData } from "../v2/testUtils";
import {
  buildPracticeSession,
  buildReviewSession,
  buildSpeedSession,
  type CompletedSession,
} from "../v2/sessions";
import type { QuestionFormat } from "../types";

export { newData };

/** Gerador pseudoaleatório com semente (mulberry32), para os testes serem repetíveis. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** [fator, multiplicador, acertou] */
export type Answer = [number, number, boolean];

export function tallyOps(answers: Answer[], at = "2026-12-12T10:00:00.000Z"): Tally {
  return answers.reduce(
    (tally, [factor, multiplier, ok], i) =>
      recordAnswer(tally, factor, ok, { multiplier, at: new Date(Date.parse(at) + i * 1000).toISOString() }),
    emptyTally(),
  );
}

/** Todas as operações da tabuada `table` (1..10), com a lista de erros. */
export function tableAnswers(table: number, wrong: number[] = []): Answer[] {
  return Array.from({ length: 10 }, (_, i) => [table, i + 1, !wrong.includes(i + 1)] as Answer);
}

export function speedSession(
  tables: number[],
  totalMs: number,
  wrongOps: [number, number][] = [],
  startedAt = "2026-12-12T10:00:00.000Z",
): CompletedSession {
  const answers: Answer[] = tables.flatMap((t) =>
    tableAnswers(t).map(([f, m]) => [f, m, !wrongOps.some(([wf, wm]) => wf === f && wm === m)] as Answer),
  );
  const built = buildSpeedSession({ startedAt, tally: tallyOps(answers), tables, totalMs, makeId: () => `s-${totalMs}-${tables.join("")}-${wrongOps.length}` });
  if (!built) throw new Error("sem respostas");
  return built;
}

export function practiceOps(
  answers: Answer[],
  format: QuestionFormat = "traditional",
  tables: number[] = [...new Set(answers.map((a) => a[0]))],
  startedAt = "2026-12-12T10:00:00.000Z",
): CompletedSession {
  const built = buildPracticeSession({
    startedAt,
    tally: tallyOps(answers),
    config: { tables, order: "random", questionCount: "20", format },
    makeId: () => `p-${answers.length}-${format}`,
  });
  if (!built) throw new Error("sem respostas");
  return built;
}

export function reviewOps(answers: Answer[], format: QuestionFormat = "traditional", startedAt = "2026-12-12T10:00:00.000Z"): CompletedSession {
  const built = buildReviewSession({
    startedAt,
    tally: tallyOps(answers),
    tables: [...new Set(answers.map((a) => a[0]))],
    format,
    makeId: () => `r-${answers.length}-${format}`,
  });
  if (!built) throw new Error("sem respostas");
  return built;
}

export const op = (factor: number, multiplier: number): Operation => ({ factor, multiplier });

export function stat(answered: number, correct: number, lastWrongAt: string | null = null, lastAnsweredAt = "2026-12-10T10:00:00.000Z"): OperationStat {
  return { answered, correct, lastAnsweredAt, lastWrongAt };
}

export function dataWithStats(operationStats: Record<string, OperationStat>, tableStats: AppData["tableStats"] = {}): AppData {
  return { ...createEmptyData(newData().profile), operationStats, tableStats };
}
