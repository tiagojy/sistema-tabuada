import { emptyTally, recordAnswer, type Tally } from "./tracking";
import { createProfile } from "./profile";
import { createEmptyData, type AppData } from "./types";
import { buildChallengeSession, buildPracticeSession, type CompletedSession } from "./sessions";

let counter = 0;
export const testId = () => `id-${(counter += 1)}`;

export function newData(): AppData {
  return createEmptyData(createProfile("Ana", "indigo", "2026-12-12T10:00:00.000Z", () => "profile-1"));
}

/** Monta contadores a partir de uma lista de respostas [fator, acertou]. */
export function tallyOf(answers: [number, boolean][]): Tally {
  return answers.reduce((tally, [factor, ok]) => recordAnswer(tally, factor, ok), emptyTally());
}

/** Gera n respostas na tabuada `factor`, com `correct` acertos (os acertos vêm primeiro). */
export function answersFor(factor: number, total: number, correct: number): [number, boolean][] {
  return Array.from({ length: total }, (_, i) => [factor, i < correct] as [number, boolean]);
}

export function practice(
  answers: [number, boolean][],
  over: { startedAt?: string; tables?: number[]; questionCount?: "10" | "20" | "30" | "unlimited" } = {},
): CompletedSession {
  const built = buildPracticeSession({
    startedAt: over.startedAt ?? "2026-12-12T10:00:00.000Z",
    tally: tallyOf(answers),
    config: { tables: over.tables ?? [7], order: "random", questionCount: over.questionCount ?? "20" },
    makeId: testId,
  });
  if (!built) throw new Error("sessão sem respostas");
  return built;
}

export function challenge(
  answers: [number, boolean][],
  over: { startedAt?: string; durationSeconds?: 30 | 60 | 90; tables?: number[] } = {},
): CompletedSession {
  const built = buildChallengeSession({
    startedAt: over.startedAt ?? "2026-12-12T10:00:00.000Z",
    tally: tallyOf(answers),
    tables: over.tables ?? [7],
    durationSeconds: over.durationSeconds ?? 60,
    makeId: testId,
  });
  if (!built) throw new Error("sessão sem respostas");
  return built;
}
