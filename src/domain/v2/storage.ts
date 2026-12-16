import { migrateToCurrent } from "./migrations";
import { describeFailure, validateAppData } from "./validation";
import {
  CORRUPTED_BACKUP_KEY,
  CURRENT_SCHEMA_VERSION,
  PRE_MIGRATION_BACKUP_KEY,
  STORAGE_KEY,
  type AppData,
} from "./types";

/** Parte mínima de `Storage` usada pelo app (facilita testar com um objeto falso). */
export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type LoadResult =
  | { status: "empty" }
  /** `migrated` é true quando os dados salvos eram de uma versão antiga e foram migrados agora. */
  | { status: "loaded"; data: AppData; migrated?: boolean }
  /**
   * v3 (RF48): a migração falhou. Os dados antigos continuam intactos e recuperáveis no
   * armazenamento, e o app não grava nada por cima enquanto isso (veja `blocked`).
   */
  | { status: "migration-failed" }
  /** RF45: o conteúdo bruto foi copiado para uma chave de segurança e o app começa vazio. */
  | { status: "corrupted" }
  /** RF44: o armazenamento do navegador não pode ser usado. */
  | { status: "unavailable" };

/** RNF02: o app só conhece esta interface; trocar por uma API no futuro não muda as telas. */
export interface StorageRepository {
  isAvailable(): boolean;
  load(): LoadResult;
  /** Devolve false quando não foi possível gravar (RF44). */
  save(data: AppData): boolean;
  clear(): boolean;
}

/** Lê e valida o conteúdo salvo (migrando versões antigas). Lança se estiver incompatível. */
export function parseStoredData(raw: string): AppData {
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("formato inesperado");
  }
  const migrated = migrateToCurrent(parsed as Record<string, unknown>);
  if (!migrated.ok) throw new Error(migrated.reason);
  try {
    return validateAppData(migrated.data, CURRENT_SCHEMA_VERSION);
  } catch (error) {
    throw new Error(describeFailure(error));
  }
}

/** Lê o `schemaVersion` de um texto salvo, ou null se não der para saber. */
function readSchemaVersion(raw: string): number | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    const version = (parsed as Record<string, unknown>).schemaVersion;
    return typeof version === "number" && Number.isInteger(version) ? version : null;
  } catch {
    return null;
  }
}

export class LocalStorageRepository implements StorageRepository {
  /** Depois de uma migração que falhou, nada é gravado por cima dos dados antigos. */
  private blocked = false;

  constructor(private readonly getStore: () => KeyValueStore | null) {}

  private store(): KeyValueStore | null {
    try {
      return this.getStore();
    } catch {
      return null; // acessar localStorage pode lançar erro (cookies bloqueados, modo privado)
    }
  }

  isAvailable(): boolean {
    const store = this.store();
    if (!store) return false;
    try {
      const probe = `${STORAGE_KEY}:probe`;
      store.setItem(probe, "1");
      store.removeItem(probe);
      return true;
    } catch {
      return false;
    }
  }

  load(): LoadResult {
    const store = this.store();
    if (!store || !this.isAvailable()) return { status: "unavailable" };

    let raw: string | null;
    try {
      raw = store.getItem(STORAGE_KEY);
    } catch {
      return { status: "unavailable" };
    }
    if (raw === null) return { status: "empty" };

    // v3 (RNF01): dados de uma versão antiga passam pela migração protegida.
    const version = readSchemaVersion(raw);
    if (version !== null && version >= 1 && version < CURRENT_SCHEMA_VERSION) {
      return this.migrate(store, raw);
    }

    try {
      return { status: "loaded", data: parseStoredData(raw) };
    } catch {
      // RF45: guarda uma cópia do conteúdo bruto, sem apagar o original.
      try {
        store.setItem(CORRUPTED_BACKUP_KEY, raw);
      } catch {
        /* sem espaço para a cópia: o original continua intacto */
      }
      return { status: "corrupted" };
    }
  }

  /**
   * RNF01, na ordem: (1) copia o conteúdo bruto antigo; (2) executa a migração (função pura);
   * (3) valida o resultado; (4) grava; (5) confirma lendo de volta. Se qualquer passo falhar,
   * os dados antigos continuam no lugar (e, se já tinham sido trocados, são restaurados).
   */
  private migrate(store: KeyValueStore, raw: string): LoadResult {
    const fail = (): LoadResult => {
      this.blocked = true;
      return { status: "migration-failed" };
    };

    // (1) cópia de segurança do conteúdo bruto
    try {
      store.setItem(PRE_MIGRATION_BACKUP_KEY, raw);
    } catch {
      return fail();
    }

    let migrated: AppData;
    try {
      // (2) migração pura + (3) validação
      migrated = parseStoredData(raw);
    } catch {
      return fail();
    }

    // (4) gravação
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(migrated));
    } catch {
      return fail();
    }

    // (5) confirmação: o que foi gravado precisa ler e validar de novo
    try {
      const written = store.getItem(STORAGE_KEY);
      if (written === null) throw new Error("vazio");
      parseStoredData(written);
    } catch {
      try {
        store.setItem(STORAGE_KEY, raw); // restaura os dados antigos
      } catch {
        /* a cópia de segurança continua guardada */
      }
      return fail();
    }
    return { status: "loaded", data: migrated, migrated: true };
  }

  save(data: AppData): boolean {
    if (this.blocked) return false;
    const store = this.store();
    if (!store) return false;
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  clear(): boolean {
    if (this.blocked) return false;
    const store = this.store();
    if (!store) return false;
    try {
      store.removeItem(STORAGE_KEY);
      return true;
    } catch {
      return false;
    }
  }
}

export function createDefaultRepository(): StorageRepository {
  return new LocalStorageRepository(() => (typeof window === "undefined" ? null : window.localStorage));
}

/** Repositório só em memória: serve para testes e para o modo sem armazenamento. */
export class MemoryRepository implements StorageRepository {
  private value: string | null = null;
  isAvailable() {
    return true;
  }
  load(): LoadResult {
    if (this.value === null) return { status: "empty" };
    try {
      return { status: "loaded", data: parseStoredData(this.value) };
    } catch {
      return { status: "corrupted" };
    }
  }
  save(data: AppData) {
    this.value = JSON.stringify(data);
    return true;
  }
  clear() {
    this.value = null;
    return true;
  }
}
