import { isKnownAchievementId } from "../v3/catalog";
import { highestLevel, isSpeedsterId } from "../v3/speedster";
import { speedSetKey } from "../v3/speed";
import { isAvatarColorId, validateNickname, normalizeNickname } from "./profile";
import {
  CHALLENGE_DURATIONS,
  MAX_DAILY_STATS_DAYS,
  MAX_SESSIONS,
  SPEED_LEVELS,
  type AchievementEntry,
  type AppData,
  type ChallengeDuration,
  type DailyStat,
  type ModeTally,
  type OperationStat,
  type Profile,
  type RecordEntry,
  type Records,
  type Session,
  type SessionMode,
  type SpeedRecord,
  type SpeedsterEntry,
  type TableTally,
} from "./types";

export type ValidationFailure = "missing-fields" | "invalid-values";

class ValidationError extends Error {
  constructor(public kind: ValidationFailure, public path: string) {
    super(`${kind}: ${path}`);
  }
}

const missing = (path: string): never => {
  throw new ValidationError("missing-fields", path);
};
const invalid = (path: string): never => {
  throw new ValidationError("invalid-values", path);
};

type Obj = Record<string, unknown>;

function asObject(value: unknown, path: string): Obj {
  if (value === undefined || value === null) return missing(path);
  if (typeof value !== "object" || Array.isArray(value)) return invalid(path);
  return value as Obj;
}

function asArray(value: unknown, path: string): unknown[] {
  if (value === undefined || value === null) return missing(path);
  if (!Array.isArray(value)) return invalid(path);
  return value;
}

function asString(value: unknown, path: string): string {
  if (value === undefined || value === null) return missing(path);
  if (typeof value !== "string" || value.length === 0 || value.length > 200) return invalid(path);
  return value;
}

function asIso(value: unknown, path: string): string {
  const text = asString(value, path);
  if (Number.isNaN(Date.parse(text))) return invalid(path);
  return text;
}

function asInt(value: unknown, path: string, min = 0, max = 1_000_000): number {
  if (value === undefined || value === null) return missing(path);
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    return invalid(path);
  }
  return value;
}

function asTables(value: unknown, path: string): number[] {
  const list = asArray(value, path);
  if (list.length === 0 || list.length > 10) return invalid(path);
  const tables = list.map((item, i) => asInt(item, `${path}[${i}]`, 1, 10));
  if (new Set(tables).size !== tables.length) return invalid(path);
  return tables;
}

function asDuration(value: unknown, path: string): ChallengeDuration {
  if (!(CHALLENGE_DURATIONS as readonly unknown[]).includes(value)) {
    return value === undefined ? missing(path) : invalid(path);
  }
  return value as ChallengeDuration;
}

const QUESTION_COUNTS = ["10", "20", "30", "unlimited"] as const;
const ORDERS = ["random", "sequential"] as const;
const FORMATS = ["traditional", "missing", "mixed"] as const;
const MODES: readonly SessionMode[] = ["practice", "review", "challenge", "speed"];

function asProfile(value: unknown): Profile {
  const o = asObject(value, "profile");
  const nickname = asString(o.nickname, "profile.nickname");
  if (validateNickname(nickname) !== null) invalid("profile.nickname");
  if (!isAvatarColorId(o.color)) {
    if (o.color === undefined) missing("profile.color");
    invalid("profile.color");
  }
  return {
    id: asString(o.id, "profile.id"),
    nickname: normalizeNickname(nickname),
    color: o.color as Profile["color"],
    createdAt: asIso(o.createdAt, "profile.createdAt"),
  };
}

function asSession(value: unknown, index: number): Session {
  const path = `sessions[${index}]`;
  const o = asObject(value, path);
  if (!(MODES as readonly unknown[]).includes(o.mode)) {
    return o.mode === undefined ? missing(`${path}.mode`) : invalid(`${path}.mode`);
  }
  const mode = o.mode as SessionMode;
  const answered = asInt(o.answered, `${path}.answered`);
  const correct = asInt(o.correct, `${path}.correct`);
  const errors = asInt(o.errors, `${path}.errors`);
  if (answered < 1 || correct + errors !== answered) invalid(path);
  const bestStreak = asInt(o.bestStreak, `${path}.bestStreak`);
  if (bestStreak > correct) invalid(`${path}.bestStreak`);
  const percentage = asInt(o.percentage, `${path}.percentage`, 0, 100);
  if (percentage !== Math.round((correct / answered) * 100)) invalid(`${path}.percentage`);

  const session: Session = {
    id: asString(o.id, `${path}.id`),
    startedAt: asIso(o.startedAt, `${path}.startedAt`),
    mode,
    tables: asTables(o.tables, `${path}.tables`),
    answered,
    correct,
    errors,
    percentage,
    bestStreak,
  };
  if (o.completedAt !== undefined) session.completedAt = asIso(o.completedAt, `${path}.completedAt`);
  if (o.format !== undefined) {
    if (!(FORMATS as readonly unknown[]).includes(o.format)) invalid(`${path}.format`);
    if (mode === "challenge" || mode === "speed") invalid(`${path}.format`); // RF45: só Prática e Revisão
    session.format = o.format as Session["format"];
  }

  if (mode === "challenge") {
    session.durationSeconds = asDuration(o.durationSeconds, `${path}.durationSeconds`);
    session.score = asInt(o.score, `${path}.score`);
    if (session.score !== correct) invalid(`${path}.score`);
  } else if (mode === "speed") {
    session.totalMs = asInt(o.totalMs, `${path}.totalMs`, 1, 24 * 60 * 60 * 1000);
    if (answered !== session.tables.length * 10) invalid(`${path}.answered`); // cada operação uma vez
  } else if (mode === "review") {
    // sem ordem nem quantidade: a Revisão sempre tem 20 questões
  } else {
    if (!(ORDERS as readonly unknown[]).includes(o.order)) {
      return o.order === undefined ? missing(`${path}.order`) : invalid(`${path}.order`);
    }
    if (!(QUESTION_COUNTS as readonly unknown[]).includes(o.questionCount)) {
      return o.questionCount === undefined
        ? missing(`${path}.questionCount`)
        : invalid(`${path}.questionCount`);
    }
    session.order = o.order as Session["order"];
    session.questionCount = o.questionCount as Session["questionCount"];
  }
  return session;
}

function asRecordEntry(value: unknown, path: string): RecordEntry | null {
  if (value === null) return null;
  const o = asObject(value, path);
  if (o.mode !== "practice" && o.mode !== "review" && o.mode !== "challenge" && o.mode !== "speed") {
    return o.mode === undefined ? missing(`${path}.mode`) : invalid(`${path}.mode`);
  }
  const entry: RecordEntry = {
    value: asInt(o.value, `${path}.value`, 1),
    date: asIso(o.date, `${path}.date`),
    mode: o.mode,
    tables: asTables(o.tables, `${path}.tables`),
    answered: asInt(o.answered, `${path}.answered`),
    correct: asInt(o.correct, `${path}.correct`),
    errors: asInt(o.errors, `${path}.errors`),
    percentage: asInt(o.percentage, `${path}.percentage`, 0, 100),
    bestStreak: asInt(o.bestStreak, `${path}.bestStreak`),
  };
  if (o.durationSeconds !== undefined) entry.durationSeconds = asDuration(o.durationSeconds, `${path}.durationSeconds`);
  if (o.questionCount !== undefined) {
    if (!(QUESTION_COUNTS as readonly unknown[]).includes(o.questionCount)) invalid(`${path}.questionCount`);
    entry.questionCount = o.questionCount as RecordEntry["questionCount"];
  }
  return entry;
}

function asRecordSlot(o: Obj, key: string, path: string): RecordEntry | null {
  if (!(key in o)) return missing(`${path}.${key}`);
  return asRecordEntry(o[key], `${path}.${key}`);
}

/** v3 (RF17): o recorde de velocidade só existe com zero erros e na chave do conjunto exato. */
function asSpeedRecords(value: unknown): Record<string, SpeedRecord> {
  const o = asObject(value, "records.speed");
  const result: Record<string, SpeedRecord> = {};
  for (const [key, raw] of Object.entries(o)) {
    const path = `records.speed.${key}`;
    const r = asObject(raw, path);
    const tables = asTables(r.tables, `${path}.tables`);
    if (speedSetKey(tables) !== key) invalid(path);
    const answered = asInt(r.answered, `${path}.answered`, 1);
    const correct = asInt(r.correct, `${path}.correct`);
    const errors = asInt(r.errors, `${path}.errors`);
    if (errors !== 0 || correct !== answered) invalid(path);
    const bestStreak = asInt(r.bestStreak, `${path}.bestStreak`);
    if (bestStreak > correct) invalid(`${path}.bestStreak`);
    result[key] = {
      timeMs: asInt(r.timeMs, `${path}.timeMs`, 1, 24 * 60 * 60 * 1000),
      date: asIso(r.date, `${path}.date`),
      tables,
      answered,
      correct,
      errors,
      bestStreak,
    };
  }
  return result;
}

function asRecords(value: unknown): Records {
  const o = asObject(value, "records");
  const challenge = asObject(o.challenge, "records.challenge");
  return {
    challenge: {
      "30": asRecordSlot(challenge, "30", "records.challenge"),
      "60": asRecordSlot(challenge, "60", "records.challenge"),
      "90": asRecordSlot(challenge, "90", "records.challenge"),
    },
    bestStreak: asRecordSlot(o, "bestStreak", "records"),
    bestPracticePercentage: asRecordSlot(o, "bestPracticePercentage", "records"),
    speed: asSpeedRecords(o.speed),
  };
}

function asTableStats(value: unknown): Record<string, TableTally> {
  const o = asObject(value, "tableStats");
  const result: Record<string, TableTally> = {};
  for (const [key, raw] of Object.entries(o)) {
    const table = Number(key);
    if (!Number.isInteger(table) || table < 1 || table > 10) invalid(`tableStats.${key}`);
    const t = asObject(raw, `tableStats.${key}`);
    const answered = asInt(t.answered, `tableStats.${key}.answered`);
    const correct = asInt(t.correct, `tableStats.${key}.correct`);
    if (correct > answered) invalid(`tableStats.${key}`);
    result[key] = { answered, correct };
  }
  return result;
}

function asSpeedster(value: unknown, path: string): SpeedsterEntry {
  const o = asObject(value, path);
  const levelsRaw = asObject(o.levels, `${path}.levels`);
  const levels: SpeedsterEntry["levels"] = {};
  for (const [level, date] of Object.entries(levelsRaw)) {
    if (!(SPEED_LEVELS as readonly string[]).includes(level)) invalid(`${path}.levels.${level}`);
    levels[level as keyof typeof levels] = asIso(date, `${path}.levels.${level}`);
  }
  const top = highestLevel(levels);
  if (top === null || o.level !== top) {
    return o.level === undefined ? missing(`${path}.level`) : invalid(`${path}.level`);
  }
  return { level: top, levels };
}

/** v2: id → data (texto). v3: Velocista → { level, levels } (RF48). */
function asAchievements(value: unknown): Record<string, AchievementEntry> {
  const o = asObject(value, "achievements");
  const result: Record<string, AchievementEntry> = {};
  for (const [id, entry] of Object.entries(o)) {
    if (!isKnownAchievementId(id)) invalid(`achievements.${id}`);
    result[id] = isSpeedsterId(id)
      ? asSpeedster(entry, `achievements.${id}`)
      : asIso(entry, `achievements.${id}`);
  }
  return result;
}

const OPERATION_KEY = /^(10|[1-9])x(10|[1-9])$/;

/** v3 (RF26): respostas, acertos e datas da última resposta e do último erro. */
function asOperationStats(value: unknown): Record<string, OperationStat> {
  const o = asObject(value, "operationStats");
  const result: Record<string, OperationStat> = {};
  for (const [key, raw] of Object.entries(o)) {
    const path = `operationStats.${key}`;
    if (!OPERATION_KEY.test(key)) invalid(path);
    const r = asObject(raw, path);
    const answered = asInt(r.answered, `${path}.answered`, 1);
    const correct = asInt(r.correct, `${path}.correct`);
    if (correct > answered) invalid(path);
    if (!("lastWrongAt" in r)) missing(`${path}.lastWrongAt`);
    const lastWrongAt = r.lastWrongAt === null ? null : asIso(r.lastWrongAt, `${path}.lastWrongAt`);
    // "nulo se a operação nunca foi errada"
    if ((lastWrongAt === null) !== (answered === correct)) invalid(`${path}.lastWrongAt`);
    result[key] = { answered, correct, lastAnsweredAt: asIso(r.lastAnsweredAt, `${path}.lastAnsweredAt`), lastWrongAt };
  }
  return result;
}

function asTally(value: unknown, path: string): { answered: number; correct: number } {
  const t = asObject(value, path);
  const answered = asInt(t.answered, `${path}.answered`);
  const correct = asInt(t.correct, `${path}.correct`);
  if (correct > answered) invalid(path);
  return { answered, correct };
}

/** v3 (RF27, RF30): resumo por dia, até 730 dias. */
function asDailyStats(value: unknown): Record<string, DailyStat> {
  const o = asObject(value, "dailyStats");
  if (Object.keys(o).length > MAX_DAILY_STATS_DAYS) invalid("dailyStats");
  const result: Record<string, DailyStat> = {};
  for (const [day, raw] of Object.entries(o)) {
    const path = `dailyStats.${day}`;
    if (!DAY_PATTERN.test(day)) invalid(path);
    const d = asObject(raw, path);
    const total = asTally(d, path);
    const byModeRaw = asObject(d.byMode, `${path}.byMode`);
    const byMode: DailyStat["byMode"] = {};
    for (const [mode, tally] of Object.entries(byModeRaw)) {
      if (!(MODES as readonly string[]).includes(mode)) invalid(`${path}.byMode.${mode}`);
      const base = asTally(tally, `${path}.byMode.${mode}`);
      const sessions = asInt((tally as Record<string, unknown>).sessions, `${path}.byMode.${mode}.sessions`);
      byMode[mode as SessionMode] = { sessions, ...base } as ModeTally;
    }
    const byTableRaw = asObject(d.byTable, `${path}.byTable`);
    const byTable: Record<string, TableTally> = {};
    for (const [table, tally] of Object.entries(byTableRaw)) {
      const n = Number(table);
      if (!Number.isInteger(n) || n < 1 || n > 10) invalid(`${path}.byTable.${table}`);
      byTable[table] = asTally(tally, `${path}.byTable.${table}`);
    }
    result[day] = { sessions: asInt(d.sessions, `${path}.sessions`, 1), ...total, byMode, byTable };
  }
  return result;
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * RF43 / RNF05: valida a estrutura completa. É tudo ou nada: qualquer parte
 * incompatível lança erro e nada é aceito. Os dados já devem estar na versão atual.
 */
export function validateAppData(input: unknown, schemaVersion: number): AppData {
  const o = asObject(input, "(raiz)");

  const sessionsRaw = asArray(o.sessions, "sessions");
  if (sessionsRaw.length > MAX_SESSIONS) invalid("sessions");

  const practiceDaysRaw = asArray(o.practiceDays, "practiceDays");
  const practiceDays = practiceDaysRaw.map((day, i) => {
    if (typeof day !== "string" || !DAY_PATTERN.test(day)) return invalid(`practiceDays[${i}]`);
    return day;
  });

  const bests = asObject(o.bests, "bests");
  const flags = asObject(o.flags, "flags");
  if (typeof flags.firstResultNoticeShown !== "boolean") {
    flags.firstResultNoticeShown === undefined ? missing("flags.firstResultNoticeShown") : invalid("flags.firstResultNoticeShown");
  }

  let lastSavedAt: string | null = null;
  if (o.lastSavedAt !== null && o.lastSavedAt !== undefined) lastSavedAt = asIso(o.lastSavedAt, "lastSavedAt");

  const data: AppData = {
    schemaVersion,
    lastSavedAt,
    profile: asProfile(o.profile),
    sessions: sessionsRaw.map((item, i) => asSession(item, i)),
    records: asRecords(o.records),
    tableStats: asTableStats(o.tableStats),
    achievements: asAchievements(o.achievements),
    practiceDays,
    totalSessions: asInt(o.totalSessions, "totalSessions"),
    bests: { practice20Percentage: asInt(bests.practice20Percentage, "bests.practice20Percentage", 0, 100) },
    flags: { firstResultNoticeShown: flags.firstResultNoticeShown as boolean },
    operationStats: asOperationStats(o.operationStats),
    dailyStats: asDailyStats(o.dailyStats),
  };
  if (data.totalSessions < data.sessions.length) invalid("totalSessions");
  return data;
}

export function describeFailure(error: unknown): ValidationFailure {
  return error instanceof ValidationError ? error.kind : "invalid-values";
}
