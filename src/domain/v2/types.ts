import type { PracticeOrder, QuestionCount, QuestionFormat } from "../types";

/** RNF01: chave única do localStorage e versão do formato. */
export const STORAGE_KEY = "tabuada:v2";
/** RF45: cópia de segurança do conteúdo bruto quando os dados salvos estão corrompidos. */
export const CORRUPTED_BACKUP_KEY = "tabuada:v2:corrupted-backup";
export const CURRENT_SCHEMA_VERSION = 3;
/**
 * v3 (RNF01): cópia de segurança do conteúdo bruto da v2, guardada antes de migrar.
 * Se a migração falhar, os dados da v2 continuam intactos e recuperáveis.
 */
export const PRE_MIGRATION_BACKUP_KEY = "tabuada:v2:pre-v3-backup";
/** v3 (RF30): o resumo por dia é guardado por até 730 dias. */
export const MAX_DAILY_STATS_DAYS = 730;
/** Marca gravada nos arquivos de backup (RF43: "não é um backup da Tabuada"). */
export const BACKUP_APP_ID = "tabuada-clara";
/** RF37: o histórico guarda no máximo as últimas 100 sessões. */
export const MAX_SESSIONS = 100;
/** RNF05: backups acima de 1 MB são recusados. */
export const MAX_BACKUP_BYTES = 1024 * 1024;

export const AVATAR_COLOR_IDS = [
  "indigo",
  "blue",
  "green",
  "teal",
  "purple",
  "pink",
  "red",
  "slate",
] as const;
export type AvatarColorId = (typeof AVATAR_COLOR_IDS)[number];

export const CHALLENGE_DURATIONS = [30, 60, 90] as const;
export type ChallengeDuration = (typeof CHALLENGE_DURATIONS)[number];
export const DEFAULT_CHALLENGE_DURATION: ChallengeDuration = 60;

/** "challenge" é o Desafio por Tempo da v2 (identificador mantido para não alterar sessões salvas). */
export type SessionMode = "practice" | "review" | "challenge" | "speed";

export type Profile = {
  id: string;
  nickname: string;
  color: AvatarColorId;
  createdAt: string;
};

export type TableTally = { answered: number; correct: number };

/** v3 (RF26): estatística por operação. Erros = respostas − acertos (não é guardado). */
export type OperationStat = {
  answered: number;
  correct: number;
  lastAnsweredAt: string;
  /** null se a operação nunca foi errada. */
  lastWrongAt: string | null;
};

export type ModeTally = { sessions: number; answered: number; correct: number };

/** v3 (RF27): resumo de um dia (data local). Base para relatórios futuros; sem telas na v3. */
export type DailyStat = {
  sessions: number;
  answered: number;
  correct: number;
  byMode: Partial<Record<SessionMode, ModeTally>>;
  byTable: Record<string, TableTally>;
};

export const SPEED_LEVELS = ["bronze", "silver", "gold"] as const;
export type SpeedLevel = (typeof SPEED_LEVELS)[number];

/** v3 (RF19, RF22): a conquista Velocista usa nível e a data de cada nível. */
export type SpeedsterEntry = {
  level: SpeedLevel;
  levels: Partial<Record<SpeedLevel, string>>;
};

/** Conquistas da v2 guardam só a data; a Velocista guarda nível e datas por nível (RF48). */
export type AchievementEntry = string | SpeedsterEntry;

/** RF35: o que cada sessão registrada guarda. */
export type Session = {
  id: string;
  startedAt: string;
  /** v3 (RF28): ausente nas sessões migradas da v2, que não podem ser reconstruídas. */
  completedAt?: string;
  mode: SessionMode;
  tables: number[];
  order?: PracticeOrder;
  questionCount?: QuestionCount;
  /** v3 (RF45): só em Prática e Revisão. Ausente nas sessões da v2 (= tradicional). */
  format?: QuestionFormat;
  durationSeconds?: ChallengeDuration;
  /** v3: tempo total da Velocidade, em milissegundos (RN02). */
  totalMs?: number;
  answered: number;
  correct: number;
  errors: number;
  percentage: number;
  score?: number;
  bestStreak: number;
};

/** RF28: cada recorde guarda o valor, a data, o modo e as estatísticas da sessão. */
export type RecordEntry = {
  value: number;
  date: string;
  mode: SessionMode;
  tables: number[];
  answered: number;
  correct: number;
  errors: number;
  percentage: number;
  bestStreak: number;
  durationSeconds?: ChallengeDuration;
  questionCount?: QuestionCount;
};

/** v3 (RF17): menor tempo com zero erros, por conjunto exato de tabuadas. */
export type SpeedRecord = {
  timeMs: number;
  date: string;
  tables: number[];
  answered: number;
  correct: number;
  errors: number;
  bestStreak: number;
};

export type Records = {
  challenge: Record<"30" | "60" | "90", RecordEntry | null>;
  bestStreak: RecordEntry | null;
  bestPracticePercentage: RecordEntry | null;
  /** v3: chave = tabuadas ordenadas unidas por "+", como "3+7". */
  speed: Record<string, SpeedRecord>;
};

export type AppData = {
  schemaVersion: number;
  lastSavedAt: string | null;
  profile: Profile;
  sessions: Session[];
  records: Records;
  tableStats: Record<string, TableTally>;
  /** id da conquista → data de desbloqueio (v2) ou nível e datas por nível (Velocista, v3). */
  achievements: Record<string, AchievementEntry>;
  /** RN09: dias de calendário (fuso local) já praticados, fora do limite do histórico. */
  practiceDays: string[];
  /** Total de sessões registradas desde o início (o histórico guarda só as últimas 100). */
  totalSessions: number;
  /** Melhor aproveitamento em Prática com 20 respostas ou mais (conquista Perfeccionista). */
  bests: { practice20Percentage: number };
  flags: { firstResultNoticeShown: boolean };
  /** v3 (RF26): chave = "AxB" (7x8 e 8x7 são separadas). Máximo de 100 operações. */
  operationStats: Record<string, OperationStat>;
  /** v3 (RF27, RF30): chave = data local AAAA-MM-DD, até 730 dias. */
  dailyStats: Record<string, DailyStat>;
};

export function createEmptyRecords(): Records {
  return {
    challenge: { "30": null, "60": null, "90": null },
    bestStreak: null,
    bestPracticePercentage: null,
    speed: {},
  };
}

export function createEmptyData(profile: Profile): AppData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastSavedAt: null,
    profile,
    sessions: [],
    records: createEmptyRecords(),
    tableStats: {},
    achievements: {},
    practiceDays: [],
    totalSessions: 0,
    bests: { practice20Percentage: 0 },
    flags: { firstResultNoticeShown: false },
    operationStats: {},
    dailyStats: {},
  };
}
