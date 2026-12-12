import { CURRENT_SCHEMA_VERSION } from "./types";

/**
 * RNF03: cada função leva os dados da versão N para a N+1.
 * A v2 é a primeira versão com persistência, então ainda não há migrações reais;
 * a estrutura existe (e é testada) para as próximas mudanças de formato.
 */
export type Migration = (data: Record<string, unknown>) => Record<string, unknown>;
export const MIGRATIONS: Record<number, Migration> = {};

export type MigrationResult =
  | { ok: true; data: Record<string, unknown>; version: number }
  | { ok: false; reason: "newer-version" | "missing-fields" | "invalid-values" };

/** Aplica as migrações em cadeia até a versão alvo. */
export function migrateToCurrent(
  raw: Record<string, unknown>,
  migrations: Record<number, Migration> = MIGRATIONS,
  target: number = CURRENT_SCHEMA_VERSION,
): MigrationResult {
  const version = raw.schemaVersion;
  if (version === undefined || version === null) return { ok: false, reason: "missing-fields" };
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, reason: "invalid-values" };
  }
  if (version > target) return { ok: false, reason: "newer-version" };

  let data = raw;
  for (let step = version; step < target; step += 1) {
    const migrate = migrations[step];
    if (!migrate) return { ok: false, reason: "invalid-values" };
    data = { ...migrate(data), schemaVersion: step + 1 };
  }
  return { ok: true, data, version: target };
}
