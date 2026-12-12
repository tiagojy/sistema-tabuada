import { describe, expect, it } from "vitest";
import {
  AVATAR_COLORS,
  contrastWithWhite,
  createProfile,
  getInitial,
  nicknameLength,
  normalizeNickname,
  updateProfile,
  validateNickname,
} from "./profile";
import { AVATAR_COLOR_IDS } from "./types";

describe("apelido (RF02)", () => {
  it("aceita de 1 a 20 caracteres", () => {
    expect(validateNickname("A")).toBeNull();
    expect(validateNickname("a".repeat(20))).toBeNull();
    expect(validateNickname("a".repeat(21))).toMatch(/no máximo 20/);
  });

  it("não aceita vazio nem só espaços", () => {
    expect(validateNickname("")).toBe("Digite um apelido.");
    expect(validateNickname("     ")).toBe("Digite um apelido.");
  });

  it("remove espaços das pontas e junta espaços repetidos", () => {
    expect(normalizeNickname("  Ana   Maria  ")).toBe("Ana Maria");
    // 20 caracteres úteis cercados por espaços continuam válidos
    expect(validateNickname(`  ${"a".repeat(20)}  `)).toBeNull();
  });

  it("aceita letras acentuadas, números, espaço, hífen, ponto, apóstrofo e sublinhado", () => {
    for (const nickname of ["João", "Zoë", "Ana-Clara", "Dr. Silva", "D'Ávila", "o_neto", "Ana 2", "Ana’s"]) {
      expect(validateNickname(nickname), nickname).toBeNull();
    }
  });

  it("não aceita emojis nem outros símbolos", () => {
    for (const nickname of ["Ana 😀", "Ana!", "Ana@", "a/b", "😀", "Ana#1", "<b>"]) {
      expect(validateNickname(nickname), nickname).not.toBeNull();
    }
  });

  it("conta caracteres e não bytes (acentos e letras compostas)", () => {
    expect(nicknameLength("ação")).toBe(4);
    expect(validateNickname("é".repeat(20))).toBeNull();
    // "e" + acento combinante vira um caractere só depois da normalização
    expect(nicknameLength("e\u0301")).toBe(1);
  });

  it("a inicial vai em maiúscula", () => {
    expect(getInitial("ana")).toBe("A");
    expect(getInitial("  élio")).toBe("É");
  });
});

describe("cores do avatar (RF02)", () => {
  it("são 8 opções fixas, com Índigo como padrão", () => {
    expect(AVATAR_COLORS).toHaveLength(8);
    expect(AVATAR_COLORS.map((c) => c.id)).toEqual([...AVATAR_COLOR_IDS]);
    expect(AVATAR_COLORS[0].name).toBe("Índigo");
  });

  it("todas têm contraste mínimo de 4,5:1 com a inicial em branco", () => {
    for (const color of AVATAR_COLORS) {
      expect(contrastWithWhite(color.hex), `${color.name} ${color.hex}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("perfil (RF04, RF06)", () => {
  it("cria com id e data de criação gerados pelo sistema", () => {
    const profile = createProfile("  Ana  ", "blue", "2026-12-12T10:00:00.000Z", () => "uuid-1");
    expect(profile).toEqual({
      id: "uuid-1",
      nickname: "Ana",
      color: "blue",
      createdAt: "2026-12-12T10:00:00.000Z",
    });
  });

  it("editar apelido e cor mantém id e data de criação", () => {
    const profile = createProfile("Ana", "blue", "2026-12-12T10:00:00.000Z", () => "uuid-1");
    const edited = updateProfile(profile, "Ana Clara", "pink");
    expect(edited.id).toBe("uuid-1");
    expect(edited.createdAt).toBe(profile.createdAt);
    expect(edited.nickname).toBe("Ana Clara");
    expect(edited.color).toBe("pink");
  });
});
