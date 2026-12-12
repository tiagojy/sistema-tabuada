import { generateId } from "./ids";
import { AVATAR_COLOR_IDS, type AvatarColorId, type Profile } from "./types";

export const NICKNAME_MAX_LENGTH = 20;

/**
 * RF02: cores fixas, todas com contraste mínimo de 4,5:1 com a inicial em branco
 * (conferido em teste). Verde e Verde-azulado são mais escuros que no protótipo
 * do Figma, que ficava abaixo de 4,5:1.
 */
export const AVATAR_COLORS: readonly { id: AvatarColorId; name: string; hex: string }[] = [
  { id: "indigo", name: "Índigo", hex: "#4f46e5" },
  { id: "blue", name: "Azul", hex: "#2563eb" },
  { id: "green", name: "Verde", hex: "#15803d" },
  { id: "teal", name: "Verde-azulado", hex: "#0f766e" },
  { id: "purple", name: "Roxo", hex: "#9333ea" },
  { id: "pink", name: "Rosa", hex: "#db2777" },
  { id: "red", name: "Vermelho", hex: "#dc2626" },
  { id: "slate", name: "Grafite", hex: "#334155" },
];

export const DEFAULT_AVATAR_COLOR: AvatarColorId = "indigo";

export function isAvatarColorId(value: unknown): value is AvatarColorId {
  return typeof value === "string" && (AVATAR_COLOR_IDS as readonly string[]).includes(value);
}

export function getAvatarHex(color: AvatarColorId): string {
  return AVATAR_COLORS.find((item) => item.id === color)?.hex ?? AVATAR_COLORS[0].hex;
}

/** RF02: remove espaços das pontas e transforma espaços repetidos em um só. */
export function normalizeNickname(raw: string): string {
  return raw.normalize("NFC").replace(/\s+/g, " ").trim();
}

/** Letras (inclusive acentuadas), números, espaço, hífen, ponto, apóstrofo e sublinhado. */
const ALLOWED_NICKNAME = /^[\p{L}\p{M}\p{N} .'’_-]+$/u;

export function nicknameLength(raw: string): number {
  return [...normalizeNickname(raw)].length;
}

/** RF02: devolve a mensagem de erro, ou null quando o apelido é válido. */
export function validateNickname(raw: string): string | null {
  const nickname = normalizeNickname(raw);
  if (nickname.length === 0) return "Digite um apelido.";
  if ([...nickname].length > NICKNAME_MAX_LENGTH) {
    return `O apelido deve ter no máximo ${NICKNAME_MAX_LENGTH} caracteres.`;
  }
  if (!ALLOWED_NICKNAME.test(nickname)) {
    return "Use apenas letras, números, espaços e - . ' _ (sem emojis ou outros símbolos).";
  }
  return null;
}

/** Inicial exibida no avatar (primeira letra, em maiúscula). */
export function getInitial(nickname: string): string {
  const first = [...normalizeNickname(nickname)][0];
  return first ? first.toLocaleUpperCase("pt-BR") : "?";
}

/** RF06: o identificador e a data de criação são gerados aqui e nunca mudam. */
export function createProfile(
  nickname: string,
  color: AvatarColorId,
  now: string,
  makeId: () => string = generateId,
): Profile {
  return { id: makeId(), nickname: normalizeNickname(nickname), color, createdAt: now };
}

/** RF04: troca apelido e cor mantendo identificador e data de criação. */
export function updateProfile(profile: Profile, nickname: string, color: AvatarColorId): Profile {
  return { ...profile, nickname: normalizeNickname(nickname), color };
}

/** Contraste WCAG entre a cor (hex) e branco, para o teste do RF02. */
export function contrastWithWhite(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return 1.05 / (luminance + 0.05);
}
