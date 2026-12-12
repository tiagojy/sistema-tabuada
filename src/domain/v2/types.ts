import type { PracticeOrder, QuestionCount } from "../types";

/** RNF01: chave única do localStorage e versão do formato. */
export const STORAGE_KEY = "tabuada:v2";
/** RF45: cópia de segurança do conteúdo bruto quando os dados salvos estão corrompidos. */
export const CORRUPTED_BACKUP_KEY = "tabuada:v2:corrupted-backup";
export const CURRENT_SCHEMA_VERSION = 2;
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

export type SessionMode = "practice" | "challenge";

export type Profile = {
  id: string;
  nickname: string;
  color: AvatarColorId;
  createdAt: string;
};

export type TableTally = { answered: number; correct: number };

/** RF35: o que cada sessão registrada guarda. */
export type Session = {
  id: string;
  startedAt: string;
  mode: SessionMode;
  tables: number[];
  order?: PracticeOrder;
  questionCount?: QuestionCount;
  durationSeconds?: ChallengeDuration;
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

export type Records = {
  challenge: Record<"30" | "60" | "90", RecordEntry | null>;
  bestStreak: RecordEntry | null;
  bestPracticePercentage: RecordEntry | null;
};

export type AppData = {
  schemaVersion: number;
  lastSavedAt: string | null;
  profile: Profile;
  sessions: Session[];
  records: Records;
  tableStats: Record<string, TableTally>;
  /** id da conquista → data em que foi desbloqueada. */
  achievements: Record<string, string>;
  /** RN09: dias de calendário (fuso local) já praticados, fora do limite do histórico. */
  practiceDays: string[];
  /** Total de sessões registradas desde o início (o histórico guarda só as últimas 100). */
  totalSessions: number;
  /** Melhor aproveitamento em Prática com 20 respostas ou mais (conquista Perfeccionista). */
  bests: { practice20Percentage: number };
  flags: { firstResultNoticeShown: boolean };
};

export function createEmptyRecords(): Records {
  return {
    challenge: { "30": null, "60": null, "90": null },
    bestStreak: null,
    bestPracticePercentage: null,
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
  };
}
