import type { PracticeConfig } from "../types";
import { findNewlyUnlocked, type AchievementDefinition } from "./achievements";
import { localDateKey } from "./dates";
import { generateId } from "./ids";
import { sessionPercentage, updateRecords, type NewRecord } from "./records";
import type { Tally } from "./tracking";
import {
  MAX_SESSIONS,
  type AppData,
  type ChallengeDuration,
  type Records,
  type Session,
  type TableTally,
} from "./types";

/** Sessão concluída, com as respostas por tabuada (usadas só para atualizar o domínio). */
export type CompletedSession = {
  session: Session;
  byTable: Record<number, TableTally>;
};

type BuildBase = { startedAt: string; tally: Tally; makeId?: () => string };

/**
 * RF10/RF11/RN03: devolve null quando não houve nenhuma resposta
 * (sessões sem respostas não são registradas).
 */
export function buildPracticeSession(
  input: BuildBase & { config: PracticeConfig },
): CompletedSession | null {
  const { tally, config, startedAt, makeId = generateId } = input;
  if (tally.answered === 0) return null;
  return {
    session: {
      id: makeId(),
      startedAt,
      mode: "practice",
      tables: [...config.tables].sort((a, b) => a - b),
      order: config.order,
      questionCount: config.questionCount,
      answered: tally.answered,
      correct: tally.correct,
      errors: tally.errors,
      percentage: sessionPercentage(tally.correct, tally.errors),
      bestStreak: tally.bestStreak,
    },
    byTable: tally.byTable,
  };
}

/** RF22/RN03: o Desafio só é registrado se houver pelo menos uma resposta enviada. */
export function buildChallengeSession(
  input: BuildBase & { tables: number[]; durationSeconds: ChallengeDuration },
): CompletedSession | null {
  const { tally, tables, durationSeconds, startedAt, makeId = generateId } = input;
  if (tally.answered === 0) return null;
  return {
    session: {
      id: makeId(),
      startedAt,
      mode: "challenge",
      tables: [...tables].sort((a, b) => a - b),
      durationSeconds,
      answered: tally.answered,
      correct: tally.correct,
      errors: tally.errors,
      percentage: sessionPercentage(tally.correct, tally.errors),
      score: tally.correct,
      bestStreak: tally.bestStreak,
    },
    byTable: tally.byTable,
  };
}

export type SessionOutcome = {
  data: AppData;
  newRecords: NewRecord[];
  unlocked: AchievementDefinition[];
  /** Recordes de antes desta sessão (para mostrar "recorde anterior"). */
  previousRecords: Records;
};

/**
 * Registra a sessão ao final dela, na ordem que o documento pede:
 * histórico, domínio por tabuada, recordes e, por último, conquistas (RF32).
 */
export function registerSession(data: AppData, completed: CompletedSession, now: string): SessionOutcome {
  const { session, byTable } = completed;

  // RF35/RF37: mais recente primeiro; ao passar de 100, sai a mais antiga.
  const sessions = [session, ...data.sessions].slice(0, MAX_SESSIONS);

  // RF29: acumula respostas e acertos por tabuada.
  const tableStats: Record<string, TableTally> = { ...data.tableStats };
  for (const [table, tally] of Object.entries(byTable)) {
    const previous = tableStats[table] ?? { answered: 0, correct: 0 };
    tableStats[table] = {
      answered: previous.answered + tally.answered,
      correct: previous.correct + tally.correct,
    };
  }

  // RN09: dias praticados, fora do limite do histórico.
  const day = localDateKey(session.startedAt);
  const practiceDays = data.practiceDays.includes(day)
    ? data.practiceDays
    : [...data.practiceDays, day].sort();

  const { records, newRecords } = updateRecords(data.records, session, now);

  const afterStats: AppData = {
    ...data,
    sessions,
    tableStats,
    records,
    practiceDays,
    totalSessions: data.totalSessions + 1,
    bests: {
      practice20Percentage:
        session.mode === "practice" && session.answered >= 20
          ? Math.max(data.bests.practice20Percentage, session.percentage)
          : data.bests.practice20Percentage,
    },
  };

  // RF32/RF33: cada conquista é desbloqueada uma única vez e guarda a data.
  const unlocked = findNewlyUnlocked(afterStats);
  const achievements = { ...afterStats.achievements };
  for (const item of unlocked) achievements[item.id] = now;

  return {
    data: { ...afterStats, achievements },
    newRecords,
    unlocked,
    previousRecords: data.records,
  };
}

/** RF38: apaga só a lista de sessões, mantendo recordes, domínio, conquistas e perfil. */
export function clearHistory(data: AppData): AppData {
  return { ...data, sessions: [] };
}
