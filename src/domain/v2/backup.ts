import { migrateToCurrent } from "./migrations";
import { describeFailure, validateAppData } from "./validation";
import { BACKUP_APP_ID, CURRENT_SCHEMA_VERSION, MAX_BACKUP_BYTES, type AppData } from "./types";

export type BackupFailure =
  | "not-a-backup"
  | "newer-version"
  | "missing-fields"
  | "invalid-values"
  | "too-large";

/** RF43: o motivo da recusa é sempre dito à pessoa. */
export const BACKUP_FAILURE_MESSAGES: Record<BackupFailure, string> = {
  "not-a-backup": "Este arquivo não é um backup da Tabuada Clara.",
  "newer-version": "Este backup foi criado por uma versão mais nova. Atualize o app para importá-lo.",
  "missing-fields": "O backup está incompleto: faltam campos obrigatórios.",
  "invalid-values": "O backup contém valores inválidos.",
  "too-large": "O arquivo é grande demais para ser um backup (máximo de 1 MB).",
};

export type BackupSummary = { nickname: string; sessions: number; achievements: number };

export type ParseBackupResult =
  | { ok: true; data: AppData; summary: BackupSummary }
  | { ok: false; reason: BackupFailure; message: string };

const fail = (reason: BackupFailure): ParseBackupResult => ({
  ok: false,
  reason,
  message: BACKUP_FAILURE_MESSAGES[reason],
});

export function summarize(data: AppData): BackupSummary {
  return {
    nickname: data.profile.nickname,
    sessions: data.sessions.length,
    achievements: Object.keys(data.achievements).length,
  };
}

/** RF42: arquivo tabuada-backup-AAAA-MM-DD.json com todos os dados e a versão do formato. */
export function createBackup(data: AppData, now: Date): { filename: string; content: string } {
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const payload = { app: BACKUP_APP_ID, exportedAt: now.toISOString(), ...data };
  return { filename: `tabuada-backup-${day}.json`, content: JSON.stringify(payload, null, 2) };
}

/**
 * RF43/RNF05: valida o texto de um backup. Tudo ou nada: se qualquer parte
 * estiver incompatível, nada é aceito. Versões antigas são migradas antes.
 */
export function parseBackup(text: string, sizeBytes: number = text.length): ParseBackupResult {
  if (sizeBytes > MAX_BACKUP_BYTES) return fail("too-large");

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail("not-a-backup");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return fail("not-a-backup");
  const raw = parsed as Record<string, unknown>;
  if (raw.app !== BACKUP_APP_ID) return fail("not-a-backup");

  const migrated = migrateToCurrent(raw);
  if (!migrated.ok) return fail(migrated.reason);

  try {
    const data = validateAppData(migrated.data, CURRENT_SCHEMA_VERSION);
    return { ok: true, data, summary: summarize(data) };
  } catch (error) {
    return fail(describeFailure(error));
  }
}
