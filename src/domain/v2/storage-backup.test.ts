import { describe, expect, it } from "vitest";
import { createBackup, parseBackup, summarize } from "./backup";
import { migrateToCurrent } from "./migrations";
import { LocalStorageRepository, MemoryRepository, type KeyValueStore } from "./storage";
import { registerSession } from "./sessions";
import { CORRUPTED_BACKUP_KEY, MAX_BACKUP_BYTES, STORAGE_KEY, type AppData } from "./types";
import { answersFor, challenge, newData, practice } from "./testUtils";

const NOW = "2026-12-12T10:30:00.000Z";

function populated(): AppData {
  let data = registerSession(newData(), practice(answersFor(7, 20, 18)), NOW).data;
  data = registerSession(data, challenge(answersFor(3, 12, 10), { tables: [3] }), NOW).data;
  return { ...data, lastSavedAt: NOW };
}

class FakeStore implements KeyValueStore {
  items = new Map<string, string>();
  failWrites = false;
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new DOMException("cheio", "QuotaExceededError");
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

describe("armazenamento local (RNF01, RNF02, RF40, RF41)", () => {
  it("sem dados salvos: estado vazio (primeira abertura)", () => {
    const repo = new LocalStorageRepository(() => new FakeStore());
    expect(repo.load()).toEqual({ status: "empty" });
  });

  it("grava em uma única chave e carrega os mesmos dados", () => {
    const store = new FakeStore();
    const repo = new LocalStorageRepository(() => store);
    const data = populated();
    expect(repo.save(data)).toBe(true);
    expect([...store.items.keys()]).toEqual([STORAGE_KEY]);
    expect(JSON.parse(store.items.get(STORAGE_KEY)!).schemaVersion).toBe(2);
    expect(repo.load()).toEqual({ status: "loaded", data });
  });

  it("apagar remove os dados salvos", () => {
    const store = new FakeStore();
    const repo = new LocalStorageRepository(() => store);
    repo.save(populated());
    expect(repo.clear()).toBe(true);
    expect(repo.load()).toEqual({ status: "empty" });
  });

  it("localStorage bloqueado: indisponível, sem lançar erro (RF44)", () => {
    const blocked = new LocalStorageRepository(() => {
      throw new DOMException("bloqueado", "SecurityError");
    });
    expect(blocked.isAvailable()).toBe(false);
    expect(blocked.load()).toEqual({ status: "unavailable" });
    expect(blocked.save(populated())).toBe(false);
    expect(blocked.clear()).toBe(false);

    const none = new LocalStorageRepository(() => null);
    expect(none.load()).toEqual({ status: "unavailable" });
  });

  it("armazenamento cheio: a gravação falha sem lançar erro (RF44)", () => {
    const store = new FakeStore();
    const repo = new LocalStorageRepository(() => store);
    expect(repo.isAvailable()).toBe(true);
    store.failWrites = true;
    expect(repo.save(populated())).toBe(false);
    expect(repo.isAvailable()).toBe(false);
  });

  it("dados corrompidos: guarda cópia do texto bruto, mantém o original e começa vazio (RF45)", () => {
    const store = new FakeStore();
    store.items.set(STORAGE_KEY, "{isto não é json");
    const repo = new LocalStorageRepository(() => store);
    expect(repo.load()).toEqual({ status: "corrupted" });
    expect(store.items.get(CORRUPTED_BACKUP_KEY)).toBe("{isto não é json");
    expect(store.items.get(STORAGE_KEY)).toBe("{isto não é json");
  });

  it("JSON válido, mas com estrutura inválida, também é tratado como corrompido", () => {
    const store = new FakeStore();
    store.items.set(STORAGE_KEY, JSON.stringify({ schemaVersion: 2, profile: 5 }));
    const repo = new LocalStorageRepository(() => store);
    expect(repo.load()).toEqual({ status: "corrupted" });
    expect(store.items.has(CORRUPTED_BACKUP_KEY)).toBe(true);
  });

  it("repositório em memória segue a mesma interface", () => {
    const repo = new MemoryRepository();
    expect(repo.load()).toEqual({ status: "empty" });
    const data = populated();
    repo.save(data);
    expect(repo.load()).toEqual({ status: "loaded", data });
    repo.clear();
    expect(repo.load()).toEqual({ status: "empty" });
  });
});

describe("migrações (RNF03)", () => {
  it("dados da versão atual passam sem mudança", () => {
    const result = migrateToCurrent({ schemaVersion: 2, a: 1 });
    expect(result).toEqual({ ok: true, data: { schemaVersion: 2, a: 1 }, version: 2 });
  });

  it("versão mais nova que a suportada é recusada", () => {
    expect(migrateToCurrent({ schemaVersion: 3 })).toEqual({ ok: false, reason: "newer-version" });
  });

  it("aplica as migrações em cadeia, uma versão por vez", () => {
    const migrations = {
      1: (d: Record<string, unknown>) => ({ ...d, step1: true }),
      2: (d: Record<string, unknown>) => ({ ...d, step2: true }),
    };
    const result = migrateToCurrent({ schemaVersion: 1, value: 7 }, migrations, 3);
    expect(result).toEqual({
      ok: true,
      version: 3,
      data: { schemaVersion: 3, value: 7, step1: true, step2: true },
    });
  });

  it("falta de uma etapa da cadeia, versão ausente ou inválida", () => {
    expect(migrateToCurrent({ schemaVersion: 1 }, {}, 2)).toEqual({ ok: false, reason: "invalid-values" });
    expect(migrateToCurrent({})).toEqual({ ok: false, reason: "missing-fields" });
    expect(migrateToCurrent({ schemaVersion: "2" })).toEqual({ ok: false, reason: "invalid-values" });
    expect(migrateToCurrent({ schemaVersion: 0 })).toEqual({ ok: false, reason: "invalid-values" });
  });
});

describe("backup (RF42, RF43, RNF05)", () => {
  const original = populated();
  const exported = () => createBackup(original, new Date(2026, 11, 12, 15, 0));

  it("exporta tabuada-backup-AAAA-MM-DD.json com todos os dados e a versão do formato", () => {
    const { filename, content } = exported();
    expect(filename).toBe("tabuada-backup-2026-12-12.json");
    const parsed = JSON.parse(content);
    expect(parsed.schemaVersion).toBe(2);
    expect(parsed.profile.nickname).toBe("Ana");
    expect(parsed.sessions).toHaveLength(2);
  });

  it("importa o que foi exportado, com o resumo (apelido, sessões, conquistas)", () => {
    const result = parseBackup(exported().content);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toEqual(original);
    expect(result.summary).toEqual(summarize(original));
    expect(result.summary).toMatchObject({ nickname: "Ana", sessions: 2 });
    expect(result.summary.achievements).toBeGreaterThan(0);
  });

  it("recusa arquivos que não são backup (texto, imagem, JSON qualquer, lista)", () => {
    for (const text of ["isto não é json", "\u0089PNG\r\n\u001a\n", JSON.stringify({ a: 1 }), "[]", "42", "null"]) {
      const result = parseBackup(text);
      expect(result.ok, text).toBe(false);
      if (!result.ok) expect(result.reason).toBe("not-a-backup");
    }
  });

  it("recusa backup de versão mais nova, dizendo para atualizar o app", () => {
    const parsed = JSON.parse(exported().content);
    parsed.schemaVersion = 3;
    const result = parseBackup(JSON.stringify(parsed));
    expect(result).toMatchObject({ ok: false, reason: "newer-version" });
    if (!result.ok) expect(result.message).toMatch(/Atualize/);
  });

  it("recusa backup com campos obrigatórios faltando", () => {
    for (const field of ["profile", "sessions", "records", "tableStats", "achievements", "practiceDays", "totalSessions", "bests", "flags"]) {
      const parsed = JSON.parse(exported().content);
      delete parsed[field];
      const result = parseBackup(JSON.stringify(parsed));
      expect(result, field).toMatchObject({ ok: false, reason: "missing-fields" });
    }
    const noVersion = JSON.parse(exported().content);
    delete noVersion.schemaVersion;
    expect(parseBackup(JSON.stringify(noVersion))).toMatchObject({ ok: false, reason: "missing-fields" });
  });

  it("recusa valores inválidos (tudo ou nada)", () => {
    const mutate = (change: (d: any) => void) => {
      const parsed = JSON.parse(exported().content);
      change(parsed);
      return parseBackup(JSON.stringify(parsed));
    };
    const cases: Record<string, (d: any) => void> = {
      "apelido inválido": (d) => (d.profile.nickname = "Ana 😀"),
      "cor inexistente": (d) => (d.profile.color = "dourado"),
      "acertos maiores que respondidas": (d) => (d.tableStats["7"].correct = 999),
      "tabuada fora de 1 a 10": (d) => (d.tableStats["11"] = { answered: 1, correct: 1 }),
      "sessão com erros inconsistentes": (d) => (d.sessions[0].errors = 99),
      "sessão com modo desconhecido": (d) => (d.sessions[0].mode = "treino"),
      "duração inválida": (d) => (d.sessions[0].durationSeconds = 45),
      "conquista desconhecida": (d) => (d.achievements["inventada"] = NOW),
      "data inválida": (d) => (d.achievements["first-steps"] = "ontem"),
      "mais de 100 sessões": (d) => (d.sessions = Array.from({ length: 101 }, () => d.sessions[0])),
      "dia praticado mal formado": (d) => (d.practiceDays = ["12/12/2026"]),
      "total menor que o histórico": (d) => (d.totalSessions = 0),
      "recorde com valor zero": (d) => (d.records.bestStreak.value = 0),
      "marcador de aviso inválido": (d) => (d.flags.firstResultNoticeShown = "sim"),
    };
    for (const [name, change] of Object.entries(cases)) {
      const result = mutate(change);
      expect(result.ok, name).toBe(false);
      if (!result.ok) expect(["invalid-values", "missing-fields"], name).toContain(result.reason);
    }
  });

  it("recusa arquivos acima de 1 MB sem nem tentar ler", () => {
    const result = parseBackup("{}", MAX_BACKUP_BYTES + 1);
    expect(result).toMatchObject({ ok: false, reason: "too-large" });
    expect(parseBackup(exported().content, MAX_BACKUP_BYTES).ok).toBe(true);
  });

  it("um backup recusado não altera nada: o resultado nunca traz dados parciais", () => {
    const parsed = JSON.parse(exported().content);
    parsed.sessions[1].errors = -1;
    const result = parseBackup(JSON.stringify(parsed));
    expect(result.ok).toBe(false);
    expect("data" in result).toBe(false);
  });
});
