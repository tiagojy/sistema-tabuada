import { describe, expect, it } from "vitest";
import {
  canHideFirstFactor,
  describeFullOperation,
  expectedAnswer,
  isCorrectQuestionAnswer,
  presentOperation,
  presentOperations,
  type Question,
} from "./questions";
import { op, seeded } from "./testUtils";

const ops = [op(7, 8), op(3, 4), op(9, 6)];

describe("questões com número que falta (RF39–RF42)", () => {
  it("tradicional: A × B = ?, resposta A × B", () => {
    const q = presentOperation(op(7, 8), "traditional", true, seeded(1));
    expect(q.presentation).toBe("traditional");
    expect(expectedAnswer(q)).toBe(56);
  });

  it("com uma só tabuada, esconde apenas o multiplicador (7 × ? = 56)", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const q = presentOperation(op(7, 8), "missing", false, seeded(seed));
      expect(q.presentation).toBe("missing-second");
      expect(expectedAnswer(q)).toBe(8);
    }
  });

  it("com duas ou mais tabuadas, esconde A ou B com a mesma chance", () => {
    const random = seeded(7);
    const results = Array.from({ length: 2000 }, () => presentOperation(op(7, 8), "missing", true, random));
    const first = results.filter((q) => q.presentation === "missing-first").length;
    const second = results.filter((q) => q.presentation === "missing-second").length;
    expect(first + second).toBe(2000);
    expect(first).toBeGreaterThan(850);
    expect(first).toBeLessThan(1150);
    const hiddenA = results.find((q) => q.presentation === "missing-first")!;
    expect(expectedAnswer(hiddenA)).toBe(7); // ? × 8 = 56 → 7
  });

  it("misto sorteia o formato de cada questão individualmente", () => {
    const questions = presentOperations(Array.from({ length: 400 }, () => op(6, 7)), "mixed", true, seeded(3));
    const missing = questions.filter((q) => q.presentation !== "traditional").length;
    expect(missing).toBeGreaterThan(130);
    expect(missing).toBeLessThan(270);
    // formatos misturados na mesma sessão
    expect(new Set(questions.map((q) => q.presentation)).size).toBeGreaterThanOrEqual(2);
  });

  it("misto com uma só tabuada nunca esconde o primeiro fator", () => {
    const questions = presentOperations(Array.from({ length: 300 }, () => op(6, 7)), "mixed", false, seeded(9));
    expect(questions.some((q) => q.presentation === "missing-first")).toBe(false);
  });

  it("Prática: o número de tabuadas selecionadas decide; Revisão: o de primeiros fatores distintos", () => {
    expect(canHideFirstFactor([], [7])).toBe(false);
    expect(canHideFirstFactor([], [7, 7])).toBe(false);
    expect(canHideFirstFactor([], [3, 7])).toBe(true);
    // Revisão (sem seleção): olha os primeiros fatores das 20 operações
    expect(canHideFirstFactor([op(7, 8), op(7, 3), op(7, 9)])).toBe(false);
    expect(canHideFirstFactor([op(7, 8), op(8, 7)])).toBe(true);
  });

  it("a resposta é corrigida contra o número escondido, com as validações da v1", () => {
    const missingFirst: Question = { ...op(7, 8), presentation: "missing-first" };
    const missingSecond: Question = { ...op(7, 8), presentation: "missing-second" };
    expect(isCorrectQuestionAnswer(missingFirst, "7")).toBe(true);
    expect(isCorrectQuestionAnswer(missingFirst, "56")).toBe(false);
    expect(isCorrectQuestionAnswer(missingSecond, "8")).toBe(true);
    expect(isCorrectQuestionAnswer(missingSecond, "7")).toBe(false);
    expect(isCorrectQuestionAnswer(missingSecond, "")).toBe(false);
    expect(isCorrectQuestionAnswer(missingSecond, "08")).toBe(true);
    // 3 caracteres no máximo: 8888 vira 888
    expect(isCorrectQuestionAnswer(missingSecond, "8888")).toBe(false);
  });

  it("em caso de erro, mostra a conta completa A × B = R", () => {
    expect(describeFullOperation(op(7, 8))).toBe("7 × 8 = 56");
    expect(describeFullOperation(op(10, 10))).toBe("10 × 10 = 100");
  });

  it("só a apresentação muda: a operação (e a estatística) é a mesma", () => {
    const q = presentOperation(op(8, 7), "missing", true, seeded(2));
    expect({ factor: q.factor, multiplier: q.multiplier }).toEqual({ factor: 8, multiplier: 7 });
    expect(ops).toHaveLength(3);
  });
});
