import type { PracticeConfig, QuestionFormat } from "../types";
import { compareWithSpeedRecord, speedSetKey, type SpeedRecordResult } from "../v3/speed";
import { applySpeedsterLevels } from "../v3/speedster";
import { mergeDailyStats, mergeOperationStats } from "../v3/stats";
import { findNewlyUnlocked, type AchievementDefinition } from "./achievements";
import { localDateKey } from "./dates";
import { generateId } from "./ids";
import { sessionPercentage, updateRecords, type NewRecord } from "./records";
import type { Tally } from "./tracking";
import {
  MAX_SESSIONS,
  type AppData,
  type ChallengeDuration,
  type OperationStat,
  type Records,
  type Session,
  type SpeedLevel,
  type TableTally,
} from "./types";

/** Sessão concluída, com as respostas por tabuada (usadas só para atualizar o domínio). */
export type CompletedSession = {
  session: Session;
  byTable: Record<number, TableTally>;
  /** v3 (RF26): respostas por operação, para as estatísticas por operação. */
  byOperation: Record<string, OperationStat>;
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
      format: config.format ?? "traditional",
      answered: tally.answered,
      correct: tally.correct,
      errors: tally.errors,
      percentage: sessionPercentage(tally.correct, tally.errors),
      bestStreak: tally.bestStreak,
    },
    byTable: tally.byTable,
    byOperation: tally.byOperation,
  };
}

/**
 * v3 (RF37): a Revisão é registrada com o modo "review" e só o formato da sessão (RF45).
 * `tables` são os primeiros fatores distintos das operações da sessão.
 */
export function buildReviewSession(
  input: BuildBase & { tables: number[]; format: QuestionFormat },
): CompletedSession | null {
  const { tally, tables, format, startedAt, makeId = generateId } = input;
  if (tally.answered === 0) return null;
  return {
    session: {
      id: makeId(),
      startedAt,
      mode: "review",
      tables: [...new Set(tables)].sort((a, b) => a - b),
      format,
      answered: tally.answered,
      correct: tally.correct,
      errors: tally.errors,
      percentage: sessionPercentage(tally.correct, tally.errors),
      bestStreak: tally.bestStreak,
    },
    byTable: tally.byTable,
    byOperation: tally.byOperation,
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
    byOperation: tally.byOperation,
  };
}

/**
 * v3 (RF12): uma sessão de Velocidade só é registrada se for concluída
 * (quem chama só usa esta função quando a última resposta foi enviada).
 */
export function buildSpeedSession(
  input: BuildBase & { tables: number[]; totalMs: number },
): CompletedSession | null {
  const { tally, tables, totalMs, startedAt, makeId = generateId } = input;
  if (tally.answered === 0) return null;
  return {
    session: {
      id: makeId(),
      startedAt,
      mode: "speed",
      tables: [...new Set(tables)].sort((a, b) => a - b),
      totalMs,
      answered: tally.answered,
      correct: tally.correct,
      errors: tally.errors,
      percentage: sessionPercentage(tally.correct, tally.errors),
      bestStreak: tally.bestStreak,
    },
    byTable: tally.byTable,
    byOperation: tally.byOperation,
  };
}

/** v3: o que mudou na Velocidade (recorde e nível Velocista). */
export type SpeedOutcome = {
  setKey: string;
  record: SpeedRecordResult;
  /** Recorde do conjunto depois da sessão (para comparação na tela de resultados). */
  currentRecord: Records["speed"][string] | undefined;
  speedster: { table: number; reachedLevel: SpeedLevel; newLevels: SpeedLevel[] } | null;
};

export type SessionOutcome = {
  data: AppData;
  newRecords: NewRecord[];
  unlocked: AchievementDefinition[];
  /** Recordes de antes desta sessão (para mostrar "recorde anterior"). */
  previousRecords: Records;
  /** v3: só nas sessões de Velocidade. */
  speed: SpeedOutcome | null;
};

/**
 * Registra a sessão ao final dela, na ordem que o documento pede:
 * histórico, domínio por tabuada, recordes e, por último, conquistas (RF32).
 */
export function registerSession(data: AppData, completed: CompletedSession, now: string): SessionOutcome {
  const { byTable, byOperation } = completed;
  // v3 (RF28): cada sessão registrada guarda startedAt e completedAt.
  const session: Session = { ...completed.session, completedAt: completed.session.completedAt ?? now };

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

  const { records: recordsV2, newRecords } = updateRecords(data.records, session, now);

  // v3 (RF17): recorde de velocidade por conjunto exato de tabuadas, só com zero erros.
  let records = recordsV2;
  let speed: SpeedOutcome | null = null;
  let speedAchievements = data.achievements;
  if (session.mode === "speed" && session.totalMs !== undefined) {
    const setKey = speedSetKey(session.tables);
    const comparison = compareWithSpeedRecord(data.records.speed[setKey], session.totalMs, session.errors);
    if (comparison.kind === "first" || comparison.kind === "new") {
      records = {
        ...records,
        speed: {
          ...records.speed,
          [setKey]: {
            timeMs: session.totalMs,
            date: now,
            tables: [...session.tables],
            answered: session.answered,
            correct: session.correct,
            errors: session.errors,
            bestStreak: session.bestStreak,
          },
        },
      };
    }

    // v3 (RF20): níveis Velocista só com uma tabuada e zero erros.
    let speedster: SpeedOutcome["speedster"] = null;
    if (session.errors === 0 && session.tables.length === 1) {
      const update = applySpeedsterLevels(data.achievements, session.tables[0], session.totalMs, now);
      speedAchievements = update.achievements;
      if (update.reachedLevel) {
        speedster = { table: update.table, reachedLevel: update.reachedLevel, newLevels: update.newLevels };
      }
    }
    speed = { setKey, record: comparison, currentRecord: records.speed[setKey], speedster };
  }

  const afterStats: AppData = {
    ...data,
    sessions,
    tableStats,
    records,
    practiceDays,
    totalSessions: data.totalSessions + 1,
    achievements: speedAchievements,
    // RF44: o recorde de aproveitamento e a conquista Perfeccionista só consideram a Prática tradicional.
    bests: {
      practice20Percentage:
        session.mode === "practice" &&
        (session.format ?? "traditional") === "traditional" &&
        session.answered >= 20
          ? Math.max(data.bests.practice20Percentage, session.percentage)
          : data.bests.practice20Percentage,
    },
    // v3 (RF26–RF28): estatísticas por operação e por dia, atualizadas ao fim da sessão.
    operationStats: mergeOperationStats(data.operationStats, byOperation),
    dailyStats: mergeDailyStats(data.dailyStats, session, byTable),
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
    speed,
  };
}

/** RF38: apaga só a lista de sessões, mantendo recordes, domínio, conquistas e perfil. */
export function clearHistory(data: AppData): AppData {
  return { ...data, sessions: [] };
}
