import { useCallback, useMemo, useRef, useState } from "react";
import { createProfile, updateProfile } from "../domain/v2/profile";
import { clearHistory, registerSession, type CompletedSession, type SessionOutcome } from "../domain/v2/sessions";
import { createDefaultRepository, type StorageRepository } from "../domain/v2/storage";
import { createEmptyData, type AppData, type AvatarColorId } from "../domain/v2/types";

export type StorageStatus = {
  /** RF44: false quando o navegador não permite salvar (bloqueado, modo privado ou cheio). */
  canSave: boolean;
  /** RF45: os dados salvos estavam corrompidos; uma cópia foi guardada e o app começou vazio. */
  recoveredFromCorruption: boolean;
  /** v3 (RF48): a migração dos dados da v2 falhou; os dados antigos continuam guardados e intactos. */
  migrationFailed: boolean;
};

export type RegisteredSession = SessionOutcome & {
  /** RNF14: true só no primeiro resultado registrado (aviso de dados locais). */
  showFirstResultNotice: boolean;
};

type State = { data: AppData | null; status: StorageStatus };

function initialState(repository: StorageRepository): State {
  const loaded = repository.load();
  switch (loaded.status) {
    case "loaded":
      return { data: loaded.data, status: { canSave: true, recoveredFromCorruption: false, migrationFailed: false } };
    case "corrupted":
      return { data: null, status: { canSave: true, recoveredFromCorruption: true, migrationFailed: false } };
    case "unavailable":
      return { data: null, status: { canSave: false, recoveredFromCorruption: false, migrationFailed: false } };
    case "migration-failed":
      // nada é gravado por cima dos dados antigos (o repositório fica bloqueado)
      return { data: null, status: { canSave: false, recoveredFromCorruption: false, migrationFailed: true } };
    default:
      return { data: null, status: { canSave: true, recoveredFromCorruption: false, migrationFailed: false } };
  }
}

/**
 * Guarda os dados do app e os salva a cada alteração (RF40). Nada é gravado
 * durante a resolução das questões: só quando uma sessão termina, o perfil muda,
 * um backup é importado ou o histórico é limpo.
 */
export function useAppStore(repositoryOverride?: StorageRepository) {
  const repositoryRef = useRef<StorageRepository>(repositoryOverride ?? createDefaultRepository());
  const [state, setState] = useState<State>(() => initialState(repositoryRef.current));
  // Cópia síncrona dos dados: várias ações seguidas no mesmo evento não se perdem.
  const dataRef = useRef<AppData | null>(state.data);

  const commit = useCallback((next: AppData | null, canSaveOverride?: boolean) => {
    dataRef.current = next;
    setState((current) => ({
      data: next,
      status: {
        ...current.status,
        canSave: canSaveOverride ?? current.status.canSave,
      },
    }));
  }, []);

  /** RF40: grava e registra a data do último salvamento (lastSavedAt). */
  const persist = useCallback(
    (next: AppData): AppData => {
      const stamped: AppData = { ...next, lastSavedAt: new Date().toISOString() };
      const saved = repositoryRef.current.save(stamped);
      commit(stamped, saved);
      return stamped;
    },
    [commit],
  );

  const actions = useMemo(
    () => ({
      /** RF01/RF06: cria o perfil (temporário em memória se o armazenamento estiver bloqueado). */
      createProfile(nickname: string, color: AvatarColorId) {
        const now = new Date().toISOString();
        persist(createEmptyData(createProfile(nickname, color, now)));
      },

      /** RF04: troca apelido e cor sem perder nenhum dado. */
      updateProfile(nickname: string, color: AvatarColorId) {
        const data = dataRef.current;
        if (!data) return;
        persist({ ...data, profile: updateProfile(data.profile, nickname, color) });
      },

      /** RF10/RF32/RF40: registra uma sessão concluída e devolve o que mudou. */
      registerSession(completed: CompletedSession): RegisteredSession | null {
        const data = dataRef.current;
        if (!data) return null;
        const now = new Date().toISOString();
        const outcome = registerSession(data, completed, now);
        const showFirstResultNotice = !data.flags.firstResultNoticeShown;
        const next = showFirstResultNotice
          ? { ...outcome.data, flags: { ...outcome.data.flags, firstResultNoticeShown: true } }
          : outcome.data;
        const saved = persist(next);
        return { ...outcome, data: saved, showFirstResultNotice };
      },

      /** RF38: apaga só a lista de sessões. */
      clearHistory() {
        const data = dataRef.current;
        if (!data) return;
        persist(clearHistory(data));
      },

      /** RF43: substitui todos os dados por um backup já validado. */
      importData(imported: AppData) {
        persist(imported);
      },

      /** RF05/RF46: remove tudo e volta ao estado de primeira abertura. */
      deleteAll() {
        const removed = repositoryRef.current.clear();
        commit(null, removed ? true : undefined);
      },

      dismissRecoveryNotice() {
        setState((current) => ({
          ...current,
          status: { ...current.status, recoveredFromCorruption: false },
        }));
      },
    }),
    [commit, persist],
  );

  return { data: state.data, status: state.status, actions };
}

export type AppStore = ReturnType<typeof useAppStore>;
