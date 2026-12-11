import { describe, expect, it } from "vitest";
import { isCorrectAnswer, sanitizeAnswer, validateAnswer } from "./answer";
import {
  buildOperationBank,
  createCycle,
  createQuestions,
  extendQuestions,
  getResult,
  isSameOperation,
  shuffle,
} from "./operations";
import { calculatePercentage, getPerformanceBand } from "./scoring";
import type { Operation, PracticeConfig } from "./types";

// Gerador pseudoaleatório com semente, para testes repetíveis.
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (op: Operation) => `${op.factor}x${op.multiplier}`;
const config = (over: Partial<PracticeConfig> = {}): PracticeConfig => ({
  tables: [5],
  order: "random",
  questionCount: "10",
  ...over,
});

describe("banco de operações (RF15, RF21, RN02)", () => {
  it("tem 10 operações com uma tabuada e 100 com todas", () => {
    expect(buildOperationBank([5])).toHaveLength(10);
    expect(buildOperationBank([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toHaveLength(100);
  });

  it("ignora tabuadas repetidas", () => {
    expect(buildOperationBank([3, 3])).toHaveLength(10);
  });

  it("trata 3 × 7 e 7 × 3 como operações distintas", () => {
    const bank = buildOperationBank([3, 7]);
    expect(bank.some((op) => isSameOperation(op, { factor: 3, multiplier: 7 }))).toBe(true);
    expect(bank.some((op) => isSameOperation(op, { factor: 7, multiplier: 3 }))).toBe(true);
  });

  it("calcula o resultado pelo sistema", () => {
    expect(getResult({ factor: 7, multiplier: 8 })).toBe(56);
  });
});

describe("modo sequencial (RF16)", () => {
  it("tabuada 5, 10 questões: 5×1 até 5×10", () => {
    const questions = createQuestions(config({ order: "sequential" }));
    expect(questions.map(key)).toEqual(
      Array.from({ length: 10 }, (_, i) => `5x${i + 1}`),
    );
  });

  it("tabuadas 3 e 7, 20 questões: 3×1…3×10 e 7×1…7×10, mesmo se informadas fora de ordem", () => {
    const questions = createQuestions(
      config({ tables: [7, 3], order: "sequential", questionCount: "20" }),
    );
    expect(questions).toHaveLength(20);
    expect(key(questions[0])).toBe("3x1");
    expect(key(questions[9])).toBe("3x10");
    expect(key(questions[10])).toBe("7x1");
    expect(key(questions[19])).toBe("7x10");
  });

  it("quantidade maior que o banco repete a mesma ordem (RF18)", () => {
    const questions = createQuestions(config({ order: "sequential", questionCount: "20" }));
    expect(questions.slice(0, 10).map(key)).toEqual(questions.slice(10).map(key));
  });

  it("quantidade menor que o banco usa as primeiras N operações (RF19)", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const questions = createQuestions(config({ tables: all, order: "sequential" }));
    expect(questions.map(key)).toEqual(buildOperationBank(all).slice(0, 10).map(key));
  });
});

describe("modo aleatório (RF17, RF18, RF19)", () => {
  it("embaralha sem perder nem duplicar operações", () => {
    const bank = buildOperationBank([2, 4]);
    const shuffled = shuffle(bank, seeded(1));
    expect(shuffled.map(key).sort()).toEqual(bank.map(key).sort());
  });

  it("tabuada 5, 20 questões: dois ciclos completos, sem repetição dentro de cada um", () => {
    const questions = createQuestions(config({ questionCount: "20" }), seeded(7));
    const bank = buildOperationBank([5]).map(key).sort();
    expect(questions.slice(0, 10).map(key).sort()).toEqual(bank);
    expect(questions.slice(10).map(key).sort()).toEqual(bank);
  });

  it("todas as tabuadas, 30 questões: 30 operações distintas", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const questions = createQuestions(
      config({ tables: all, questionCount: "30" }),
      seeded(3),
    );
    expect(questions).toHaveLength(30);
    expect(new Set(questions.map(key)).size).toBe(30);
  });

  it("a primeira questão de um novo ciclo nunca repete a última do anterior", () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      const questions = createQuestions(config({ questionCount: "30" }), seeded(seed));
      for (const boundary of [10, 20]) {
        expect(isSameOperation(questions[boundary - 1], questions[boundary])).toBe(false);
      }
    }
  });

  it("extendQuestions evita repetir a última questão existente (sem limite, RF20)", () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      const cfg = config({ questionCount: "unlimited" });
      const first = createQuestions(cfg, seeded(seed));
      expect(first).toHaveLength(10);
      const next = extendQuestions(first, cfg, seeded(seed + 1000));
      expect(isSameOperation(first[first.length - 1], next[0])).toBe(false);
    }
  });

  it("gera uma nova sequência a cada prática (RN05)", () => {
    const a = createCycle({ tables: [1, 2, 3], order: "random" }, seeded(1));
    const b = createCycle({ tables: [1, 2, 3], order: "random" }, seeded(2));
    expect(a.map(key)).not.toEqual(b.map(key));
  });
});

describe("resposta do usuário (RF25, RF26)", () => {
  it("mantém só dígitos, com no máximo 3 caracteres", () => {
    expect(sanitizeAnswer("12a3")).toBe("123");
    expect(sanitizeAnswer("1234")).toBe("123");
    expect(sanitizeAnswer("-5")).toBe("5");
    expect(sanitizeAnswer("abc")).toBe("");
  });

  it("rejeita resposta vazia", () => {
    expect(validateAnswer("")).toBe("Digite uma resposta");
    expect(validateAnswer("   ")).toBe("Digite uma resposta");
    expect(validateAnswer("56")).toBeNull();
  });

  it("corrige a resposta", () => {
    const op = { factor: 7, multiplier: 8 };
    expect(isCorrectAnswer(op, "56")).toBe(true);
    expect(isCorrectAnswer(op, "54")).toBe(false);
    expect(isCorrectAnswer(op, "")).toBe(false);
  });
});

describe("pontuação (RF35, RF36, RF38)", () => {
  it("7 acertos e 3 erros = 70%", () => expect(calculatePercentage(7, 3)).toBe(70));
  it("2 acertos e 1 erro = 67%", () => expect(calculatePercentage(2, 1)).toBe(67));
  it("sem respostas não calcula porcentagem", () => expect(calculatePercentage(0, 0)).toBeNull());
  it("0 acertos = 0%", () => expect(calculatePercentage(0, 5)).toBe(0));

  it("faixas de desempenho", () => {
    expect(getPerformanceBand(null)).toBe("none");
    expect(getPerformanceBand(100)).toBe("excellent");
    expect(getPerformanceBand(90)).toBe("excellent");
    expect(getPerformanceBand(89)).toBe("good");
    expect(getPerformanceBand(60)).toBe("good");
    expect(getPerformanceBand(59)).toBe("needsPractice");
  });
});
