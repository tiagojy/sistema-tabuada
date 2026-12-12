import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { AlertIcon, CheckIcon } from "../components/icons";
import { BackButton } from "../components/Layout";
import { UnsavedProgressWarning } from "../components/Notices";
import {
  AVATAR_COLORS,
  DEFAULT_AVATAR_COLOR,
  NICKNAME_MAX_LENGTH,
  nicknameLength,
  normalizeNickname,
  validateNickname,
} from "../domain/v2/profile";
import type { AvatarColorId } from "../domain/v2/types";

/** Formulário usado para criar e para editar o perfil (RF02, RF04). */
export function ProfileForm({
  initialNickname = "",
  initialColor = DEFAULT_AVATAR_COLOR,
  submitLabel,
  onSubmit,
  onCancel,
  showStorageNotice = false,
}: {
  initialNickname?: string;
  initialColor?: AvatarColorId;
  submitLabel: string;
  onSubmit: (nickname: string, color: AvatarColorId) => void;
  onCancel?: () => void;
  showStorageNotice?: boolean;
}) {
  const [nickname, setNickname] = useState(initialNickname);
  const [color, setColor] = useState<AvatarColorId>(initialColor);
  const [touched, setTouched] = useState(false);

  const error = validateNickname(nickname);
  const visibleError = touched || nickname.length > 0 ? error : null;
  const length = nicknameLength(nickname);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (!error) onSubmit(normalizeNickname(nickname), color);
      }}
    >
      <div className="flex flex-col items-center">
        <Avatar nickname={nickname || "?"} color={color} size="large" />
        <p className="mt-3 text-sm font-semibold text-slate-500">Prévia do avatar</p>
      </div>

      <div className="mt-7">
        <div className="flex items-center justify-between">
          <label htmlFor="nickname" className="text-sm font-bold text-slate-700">
            Apelido
          </label>
          <span
            className={`text-xs font-semibold ${length > NICKNAME_MAX_LENGTH ? "text-red-700" : "text-slate-500"}`}
          >
            {length}/{NICKNAME_MAX_LENGTH}
          </span>
        </div>
        <input
          id="nickname"
          autoFocus
          autoComplete="off"
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="Como podemos chamar você?"
          aria-invalid={visibleError !== null}
          aria-describedby="nickname-error"
          className={`mt-2 h-12 w-full rounded-xl border bg-white px-4 text-base text-slate-900 outline-none transition-all placeholder:text-slate-500 ${visibleError ? "border-red-400 focus:border-red-600 focus:ring-4 focus:ring-red-50" : "border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"}`}
        />
        <div id="nickname-error" role="alert" className="mt-1.5 min-h-6">
          {visibleError && (
            <p className="flex items-start gap-1.5 text-sm font-medium text-red-700">
              <span className="mt-0.5 shrink-0">
                <AlertIcon />
              </span>
              {visibleError}
            </p>
          )}
        </div>
      </div>

      <fieldset className="mt-4">
        <legend className="text-sm font-bold text-slate-700">Cor do avatar</legend>
        <div className="mt-3 grid grid-cols-4 gap-3 min-[400px]:flex min-[400px]:flex-wrap">
          {AVATAR_COLORS.map((option) => {
            const selected = color === option.id;
            return (
              <button
                key={option.id}
                type="button"
                title={option.name}
                aria-label={option.name}
                aria-pressed={selected}
                onClick={() => setColor(option.id)}
                className={`mx-auto grid h-11 w-11 place-items-center rounded-full border-4 border-white shadow-sm ring-2 transition-transform hover:scale-110 ${selected ? "ring-slate-900" : "ring-slate-200"}`}
                style={{ backgroundColor: option.hex }}
              >
                {selected && (
                  <span className="text-white">
                    <CheckIcon />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>

      {showStorageNotice && (
        <div className="mt-7 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          Seu progresso fica salvo só neste aparelho e pode ser perdido ao limpar os dados do
          navegador ou ao trocar de aparelho. Não use dados pessoais sensíveis no apelido.
        </div>
      )}

      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200 px-6 py-3.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
          >
            Cancelar
          </button>
        )}
        <button
          disabled={error !== null}
          className="rounded-xl bg-indigo-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

/** RF01: aparece antes de liberar Prática e Desafio quando ainda não há perfil. */
export function CreateProfilePage({
  onCreate,
  onBack,
  canSave,
}: {
  onCreate: (nickname: string, color: AvatarColorId) => void;
  onBack: () => void;
  canSave: boolean;
}) {
  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-10 pt-4 sm:px-6 sm:pb-16 sm:pt-8">
      <BackButton onClick={onBack} />
      <section className="mt-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_10px_40px_rgba(30,41,59,0.06)] sm:p-9">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Boas-vindas</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Crie seu perfil</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Escolha como você quer aparecer na Tabuada Clara. Seu perfil guarda recordes, conquistas e
            histórico.
          </p>
        </div>
        {!canSave && <UnsavedProgressWarning className="mt-6" />}
        <div className="mt-7">
          <ProfileForm submitLabel="Criar perfil" onSubmit={onCreate} showStorageNotice />
        </div>
      </section>
    </main>
  );
}
