import { describe, expect, it } from "vitest";
import v2Data from "./fixtures/v2-data.json";
import v2Backup from "./fixtures/v2-backup.json";
import { createBackup, parseBackup } from "../v2/backup";
import { migrateToCurrent, migrateV2ToV3 } from "../v2/migrations";
import { LocalStorageRepository, parseStoredData, type KeyValueStore } from "../v2/storage";
import { CORRUPTED_BACKUP_KEY, createEmptyData, PRE_MIGRATION_BACKUP_KEY, STORAGE_KEY } from "../v2/types";
import { validateAppData } from "../v2/validation";
import { newData } from "./testUtils";

const V2_RAW = JSON.stringify(v2Data);

class FakeStore implements KeyValueStore {
  items = new Map<string, string>();
  writes: string[] = [];
  failKey: string | null = null;
  garbleKeyOnce: string | null = null;
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (key === this.failKey) throw new DOMException("sem espaço", "QuotaExceededError");
    this.writes.push(key);
    if (key === this.garbleKeyOnce && value !== V2_RAW) {
      this.garbleKeyOnce = null;
      this.items.set(key, value.slice(0, 40)); // gravação truncada
      return;
    }
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

describe("migração v2 → v3 (RF48), função pura", () => {
  it("os dados da v2 são migrados sem perder nada", () => {
    const result = migrateToCurrent(structuredClone(v2Data) as Record<string, unknown>);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const migrated = result.data as Record<string, unknown>;
    expect(migrated.schemaVersion).toBe(3);
    for (const field of ["profile", "sessions", "tableStats", "achievements", "practiceDays", "totalSessions", "bests", "flags", "lastSavedAt"]) {
      expect(migrated[field], field).toEqual((v2Data as Record<string, unknown>)[field]);
    }
    const records = migrated.records as Record<string, unknown>;
    for (const field of ["challenge", "bestStreak", "bestPracticePercentage"]) {
      expect(records[field], field).toEqual((v2Data.records as Record<string, unknown>)[field]);
    }
  });

  it("estatísticas por operação e por dia e recordes de velocidade começam vazios", () => {
    const migrated = migrateV2ToV3(structuredClone(v2Data) as Record<string, unknown>);
    expect(migrated.operationStats).toEqual({});
    expect(migrated.dailyStats).toEqual({});
    expect((migrated.records as Record<string, unknown>).speed).toEqual({});
  });

  it("não altera o objeto original", () => {
    const original = structuredClone(v2Data);
    migrateV2ToV3(original as Record<string, unknown>);
    expect(original).toEqual(v2Data);
  });

  it("o resultado é válido, e as sessões antigas (sem completedAt nem formato) continuam válidas", () => {
    const migrated = migrateToCurrent(structuredClone(v2Data) as Record<string, unknown>);
    if (!migrated.ok) throw new Error("falhou");
    const data = validateAppData(migrated.data, 3);
    expect(data.sessions.length).toBeGreaterThan(0);
    expect(data.sessions.every((s) => s.completedAt === undefined && s.format === undefined)).toBe(true);
    expect(data.sessions.some((s) => s.mode === "challenge")).toBe(true);
    expect(data.schemaVersion).toBe(3);
  });

  it("as conquistas da v2 mantêm a mesma estrutura (id → data)", () => {
    const data = parseStoredData(V2_RAW);
    expect(Object.keys(data.achievements).sort()).toEqual(Object.keys(v2Data.achievements).sort());
    expect(Object.values(data.achievements).every((entry) => typeof entry === "string")).toBe(true);
  });

  it("migrar de novo não muda nada (uma migração concluída não é repetida)", () => {
    const once = migrateToCurrent(structuredClone(v2Data) as Record<string, unknown>);
    if (!once.ok) throw new Error("falhou");
    const twice = migrateToCurrent(structuredClone(once.data) as Record<string, unknown>);
    expect(twice).toEqual(once);
  });

  it("backup da v2 é migrado ao importar e mostra o mesmo resumo", () => {
    const result = parseBackup(JSON.stringify(v2Backup));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.schemaVersion).toBe(3);
    expect(result.data.operationStats).toEqual({});
    expect(result.summary.nickname).toBe("Ana");
    expect(result.summary.sessions).toBe(v2Data.sessions.length);
    expect(result.summary.achievements).toBe(Object.keys(v2Data.achievements).length);
  });

  it("backup exportado pela v3 volta igual", () => {
    const data = newData();
    const { content } = createBackup(data, new Date(2026, 11, 12));
    const result = parseBackup(content);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual(data);
  });
});

describe("migração protegida no armazenamento (RNF01)", () => {
  it("1. guarda cópia do conteúdo bruto da v2, 2–4. migra e grava, 5. confirma", () => {
    const store = new FakeStore();
    store.items.set(STORAGE_KEY, V2_RAW);
    const repo = new LocalStorageRepository(() => store);
    const result = repo.load();
    expect(result).toMatchObject({ status: "loaded", migrated: true });
    expect(store.items.get(PRE_MIGRATION_BACKUP_KEY)).toBe(V2_RAW);
    // a cópia vem antes da gravação dos dados novos
    expect(store.writes.indexOf(PRE_MIGRATION_BACKUP_KEY)).toBeLessThan(store.writes.indexOf(STORAGE_KEY));
    const saved = JSON.parse(store.items.get(STORAGE_KEY)!);
    expect(saved.schemaVersion).toBe(3);
    expect(saved.operationStats).toEqual({});
    expect(saved.sessions).toEqual(v2Data.sessions);
  });

  it("uma migração já concluída não é executada de novo", () => {
    const store = new FakeStore();
    store.items.set(STORAGE_KEY, V2_RAW);
    const repo = new LocalStorageRepository(() => store);
    repo.load();
    store.writes.length = 0;
    const again = new LocalStorageRepository(() => store).load();
    expect(again.status).toBe("loaded");
    expect((again as { migrated?: boolean }).migrated).toBeUndefined();
    expect(store.writes).not.toContain(PRE_MIGRATION_BACKUP_KEY);
  });

  it("instalação nova já começa na estrutura da v3, sem migração", () => {
    const store = new FakeStore();
    const repo = new LocalStorageRepository(() => store);
    expect(repo.load()).toEqual({ status: "empty" });
    const data = createEmptyData(newData().profile);
    expect(repo.save(data)).toBe(true);
    expect(JSON.parse(store.items.get(STORAGE_KEY)!).schemaVersion).toBe(3);
    expect(store.items.has(PRE_MIGRATION_BACKUP_KEY)).toBe(false);
    expect(repo.load()).toEqual({ status: "loaded", data });
  });

  it("falha ao guardar a cópia de segurança: nada muda, os dados da v2 ficam intactos e o app não grava por cima", () => {
    const store = new FakeStore();
    store.items.set(STORAGE_KEY, V2_RAW);
    store.failKey = PRE_MIGRATION_BACKUP_KEY;
    const repo = new LocalStorageRepository(() => store);
    expect(repo.load()).toEqual({ status: "migration-failed" });
    expect(store.items.get(STORAGE_KEY)).toBe(V2_RAW);
    expect(repo.save(createEmptyData(newData().profile))).toBe(false);
    expect(repo.clear()).toBe(false);
    expect(store.items.get(STORAGE_KEY)).toBe(V2_RAW);
  });

  it("falha ao gravar os dados novos: os da v2 continuam intactos", () => {
    const store = new FakeStore();
    store.items.set(STORAGE_KEY, V2_RAW);
    store.failKey = STORAGE_KEY;
    const repo = new LocalStorageRepository(() => store);
    expect(repo.load()).toEqual({ status: "migration-failed" });
    expect(store.items.get(STORAGE_KEY)).toBe(V2_RAW);
    expect(store.items.get(PRE_MIGRATION_BACKUP_KEY)).toBe(V2_RAW);
  });

  it("gravação que não confere na releitura: restaura os dados da v2", () => {
    const store = new FakeStore();
    store.items.set(STORAGE_KEY, V2_RAW);
    store.garbleKeyOnce = STORAGE_KEY;
    const repo = new LocalStorageRepository(() => store);
    expect(repo.load()).toEqual({ status: "migration-failed" });
    expect(store.items.get(STORAGE_KEY)).toBe(V2_RAW);
    expect(repo.save(createEmptyData(newData().profile))).toBe(false);
  });

  it("dados da v2 que não passam na validação: migração falha e o conteúdo antigo fica guardado", () => {
    const broken = JSON.stringify({ ...v2Data, tableStats: { "7": { answered: 1, correct: 9 } } });
    const store = new FakeStore();
    store.items.set(STORAGE_KEY, broken);
    const repo = new LocalStorageRepository(() => store);
    expect(repo.load()).toEqual({ status: "migration-failed" });
    expect(store.items.get(STORAGE_KEY)).toBe(broken);
    expect(store.items.get(PRE_MIGRATION_BACKUP_KEY)).toBe(broken);
  });

  it("texto que nem é JSON continua sendo tratado como dados corrompidos (RF45 da v2)", () => {
    const store = new FakeStore();
    store.items.set(STORAGE_KEY, "{oops");
    expect(new LocalStorageRepository(() => store).load()).toEqual({ status: "corrupted" });
    expect(store.items.get(CORRUPTED_BACKUP_KEY)).toBe("{oops");
  });

  it("dados de uma versão mais nova que a suportada não são migrados nem apagados", () => {
    const store = new FakeStore();
    const future = JSON.stringify({ ...v2Data, schemaVersion: 4 });
    store.items.set(STORAGE_KEY, future);
    expect(new LocalStorageRepository(() => store).load()).toEqual({ status: "corrupted" });
    expect(store.items.get(STORAGE_KEY)).toBe(future);
    expect(store.items.get(CORRUPTED_BACKUP_KEY)).toBe(future);
  });
});
