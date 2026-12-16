import { calculatePercentage } from "../scoring";
import type { Session, ChallengeDuration, RecordEntry, Records } from "./types";

/** RF27 (c): a Prática só disputa o recorde de aproveitamento com pelo menos 10 respostas. */
export const MIN_PRACTICE_ANSWERS_FOR_RECORD = 10;

export type RecordKind = "challenge" | "bestStreak" | "bestPracticePercentage";

export type NewRecord = {
  kind: RecordKind;
  entry: RecordEntry;
  /** Recorde anterior, para comparação (null quando não havia). */
  previous: RecordEntry | null;
  durationSeconds?: ChallengeDuration;
};

export function makeRecordEntry(session: Session, value: number, date: string): RecordEntry {
  const entry: RecordEntry = {
    value,
    date,
    mode: session.mode,
    tables: [...session.tables],
    answered: session.answered,
    correct: session.correct,
    errors: session.errors,
    percentage: session.percentage,
    bestStreak: session.bestStreak,
  };
  if (session.durationSeconds !== undefined) entry.durationSeconds = session.durationSeconds;
  if (session.questionCount !== undefined) entry.questionCount = session.questionCount;
  return entry;
}

/** RF28: novo recorde exige valor estritamente maior; valor 0 nunca vira recorde. */
export function beatsRecord(value: number, previous: RecordEntry | null): boolean {
  return value > 0 && value > (previous?.value ?? 0);
}

/** Aproveitamento inteiro arredondado de uma sessão (RF28). */
export function sessionPercentage(correct: number, errors: number): number {
  return calculatePercentage(correct, errors) ?? 0;
}

/**
 * RF27/RF28: atualiza os três tipos de recorde com a sessão registrada.
 * Devolve os novos recordes e o conjunto atualizado (sem alterar o original).
 */
export function updateRecords(
  records: Records,
  session: Session,
  date: string,
): { records: Records; newRecords: NewRecord[] } {
  const next: Records = {
    challenge: { ...records.challenge },
    bestStreak: records.bestStreak,
    bestPracticePercentage: records.bestPracticePercentage,
    speed: { ...records.speed },
  };
  const newRecords: NewRecord[] = [];

  if (session.mode === "challenge" && session.durationSeconds !== undefined) {
    const key = String(session.durationSeconds) as "30" | "60" | "90";
    const previous = records.challenge[key];
    const score = session.score ?? session.correct;
    if (beatsRecord(score, previous)) {
      const entry = makeRecordEntry(session, score, date);
      next.challenge[key] = entry;
      newRecords.push({ kind: "challenge", entry, previous, durationSeconds: session.durationSeconds });
    }
  }

  if (beatsRecord(session.bestStreak, records.bestStreak)) {
    const entry = makeRecordEntry(session, session.bestStreak, date);
    next.bestStreak = entry;
    newRecords.push({ kind: "bestStreak", entry, previous: records.bestStreak });
  }

  // v3 (RF44): só a Prática no formato tradicional disputa o recorde de aproveitamento
  // (sessões da v2 não têm formato: eram todas tradicionais).
  if (
    session.mode === "practice" &&
    (session.format ?? "traditional") === "traditional" &&
    session.answered >= MIN_PRACTICE_ANSWERS_FOR_RECORD &&
    beatsRecord(session.percentage, records.bestPracticePercentage)
  ) {
    const entry = makeRecordEntry(session, session.percentage, date);
    next.bestPracticePercentage = entry;
    newRecords.push({ kind: "bestPracticePercentage", entry, previous: records.bestPracticePercentage });
  }

  return { records: next, newRecords };
}
