import { describe, expect, it } from "vitest";
import {
  arrangeWithoutAdjacentRepeats,
  buildListA,
  buildListB,
  composeReview,
  getReviewAvailability,
  lowestDomainTables,
  REVIEW_SIZE,
  smoothedErrorRate,
  suggestReinforcement,
} from "./review";
import { dataWithStats, op, seeded, stat } from "./testUtils";
import type { Operation } from "../types";

const T = (d: number) => `2026-12-${String(d).padStart(2, "0")}T10:00:00.000Z`;
const key = (o: Operation) => `${o.factor}x${o.multiplier}`;

describe("liberação da Revisão (RF33)", () => {
  it("com menos de 30 respostas: diz quantas faltam", () => {
    const data = dataWithStats({ "7x8": stat(18, 10, T(5)) });
    const result = getReviewAvailability(data);
    expect(result).toMatchObject({ available: false, reason: "needs-answers", answers: 18 });
    expect((result as { message: string }).message).toBe("Responda mais 12 questões para liberar a revisão");
  });

  it("singular quando falta uma questão", () => {
    const result = getReviewAvailability(dataWithStats({ "7x8": stat(29, 20, T(5)) }));
    expect((result as { message: string }).message).toBe("Responda mais 1 questão para liberar a revisão");
  });

  it("com 30 respostas ou mais e nenhuma operação errada: mensagem de que libera com operações erradas", () => {
    const result = getReviewAvailability(dataWithStats({ "7x8": stat(20, 20), "2x2": stat(15, 15) }));
    expect(result).toMatchObject({ available: false, reason: "needs-errors" });
    expect((result as { message: string }).message).toBe(
      "A revisão será liberada quando houver operações respondidas incorretamente",
    );
  });

  it("libera com 30 respostas e pelo menos uma operação errada", () => {
    expect(getReviewAvailability(dataWithStats({ "7x8": stat(30, 29, T(3)) }))).toEqual({ available: true, answers: 30 });
    expect(getReviewAvailability(dataWithStats({ "7x8": stat(29, 28, T(3)) })).available).toBe(false);
  });

  it("a mensagem acompanha a situação (atualiza quando os dados mudam)", () => {
    const a = getReviewAvailability(dataWithStats({ "7x8": stat(10, 9, T(3)) }));
    const b = getReviewAvailability(dataWithStats({ "7x8": stat(20, 18, T(3)), "2x2": stat(10, 10) }));
    expect(a.available).toBe(false);
    expect(b.available).toBe(true);
  });
});

describe("lista A (RF34)", () => {
  it("ordena pela taxa de erro suavizada (erros + 1) ÷ (respostas + 2), da maior para a menor", () => {
    expect(smoothedErrorRate(stat(10, 4))).toBeCloseTo(7 / 12);
    const a = buildListA({
      "1x1": stat(10, 9, T(1)), //  (1+1)/12 = 0,167
      "2x2": stat(10, 4, T(1)), //  7/12 = 0,583
      "3x3": stat(2, 0, T(1)), //   3/4 = 0,75
      "4x4": stat(10, 10), //       sem erro: fora
    });
    expect(a.map(key)).toEqual(["3x3", "2x2", "1x1"]);
  });

  it("empate: vem primeiro a operação com erro mais recente", () => {
    const a = buildListA({ "1x1": stat(8, 6, T(2)), "2x2": stat(8, 6, T(9)), "3x3": stat(8, 6, T(5)) });
    expect(a.map(key)).toEqual(["2x2", "3x3", "1x1"]);
  });

  it("limita a 12 operações", () => {
    const stats = Object.fromEntries(
      Array.from({ length: 15 }, (_, i) => [`${(i % 10) + 1}x${Math.floor(i / 10) + 1}`, stat(10, 5, T(1 + i))]),
    );
    expect(buildListA(stats)).toHaveLength(12);
  });
});

describe("lista B (RF34)", () => {
  const tableStats = {
    "6": { answered: 30, correct: 15 }, // 50%
    "8": { answered: 20, correct: 12 }, // 60%
    "2": { answered: 40, correct: 38 },
  };

  it("primeiro entram os pares comutativos das operações da A, mesmo nunca respondidos", () => {
    const listA = [op(7, 8), op(6, 9)];
    const b = buildListB(listA, {}, seeded(1));
    expect(b.slice(0, 2).map(key)).toEqual(["8x7", "9x6"]);
  });

  it("nenhuma operação da B está na A; operações com fatores iguais não geram par", () => {
    const listA = [op(7, 7), op(7, 8), op(8, 7)];
    const b = buildListB(listA, tableStats, seeded(2));
    const inA = new Set(listA.map(key));
    expect(b.every((o) => !inA.has(key(o)))).toBe(true);
    // 7x7 é o próprio par; 8x7 já está na A; 7x8 é par de 8x7 mas já está na A
    expect(b.map(key)).not.toContain("7x7");
    expect(b.map(key)).not.toContain("8x7");
    expect(b.map(key)).not.toContain("7x8");
  });

  it("se os pares passam de 8, ficam os pares das operações mais bem colocadas na A", () => {
    const listA = Array.from({ length: 12 }, (_, i) => op(i < 10 ? i + 1 : 1, i < 10 ? 10 : 2 + (i - 10)));
    const b = buildListB(listA, tableStats, seeded(3));
    expect(b).toHaveLength(8);
    const pairs = listA.slice(0, 8).map((o) => `${o.multiplier}x${o.factor}`);
    expect(b.map(key)).toEqual(pairs);
  });

  it("vagas restantes: sorteio nas duas tabuadas de menor domínio, sem repetir nem pegar da A", () => {
    const listA = [op(7, 8)];
    const b = buildListB(listA, tableStats, seeded(4));
    expect(b).toHaveLength(8);
    expect(b[0]).toEqual(op(8, 7));
    const filler = b.slice(1);
    expect(filler.every((o) => o.factor === 6 || o.factor === 8)).toBe(true);
    expect(new Set(b.map(key)).size).toBe(8);
    expect(b.map(key)).not.toContain("7x8");
  });

  it("as sorteadas podem nunca ter sido respondidas", () => {
    const b = buildListB([op(7, 8)], { "6": { answered: 5, correct: 1 } }, seeded(5));
    expect(b.slice(1).every((o) => o.factor === 6)).toBe(true);
    expect(b).toHaveLength(8);
  });

  it("sem nenhuma tabuada respondida, não há preenchimento", () => {
    expect(buildListB([op(7, 8)], {}, seeded(1))).toEqual([op(8, 7)]);
  });

  it("domínio: menor domínio primeiro; empate pela tabuada com menos respostas e depois a de menor número", () => {
    expect(lowestDomainTables({ "3": { answered: 10, correct: 5 }, "4": { answered: 10, correct: 8 }, "5": { answered: 10, correct: 9 } }, 2)).toEqual([3, 4]);
    expect(lowestDomainTables({ "3": { answered: 20, correct: 10 }, "4": { answered: 10, correct: 5 } }, 1)).toEqual([4]);
    expect(lowestDomainTables({ "9": { answered: 10, correct: 5 }, "2": { answered: 10, correct: 5 } }, 1)).toEqual([2]);
    expect(lowestDomainTables({ "9": { answered: 0, correct: 0 } }, 2)).toEqual([]);
  });
});

describe("composição da sessão (RF34, RNF03)", () => {
  const richStats = () => ({
    operationStats: {
      "7x8": stat(10, 4, T(9)),
      "6x9": stat(10, 5, T(8)),
      "8x9": stat(10, 6, T(7)),
      "4x6": stat(10, 7, T(6)),
      "3x7": stat(10, 8, T(5)),
    },
    tableStats: {
      "7": { answered: 40, correct: 20 },
      "6": { answered: 40, correct: 24 },
      "2": { answered: 40, correct: 39 },
    },
  });

  it("sempre tem exatamente 20 questões", () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      expect(composeReview(richStats(), seeded(seed))).toHaveLength(REVIEW_SIZE);
    }
  });

  it("nunca repete a mesma operação em questões consecutivas quando é possível evitar", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const questions = composeReview(richStats(), seeded(seed)).map(key);
      for (let i = 1; i < questions.length; i += 1) expect(questions[i]).not.toBe(questions[i - 1]);
    }
  });

  it("é determinística quando o gerador aleatório é fixo", () => {
    const a = composeReview(richStats(), seeded(123)).map(key);
    const b = composeReview(richStats(), seeded(123)).map(key);
    expect(a).toEqual(b);
    expect(composeReview(richStats(), seeded(124)).map(key)).not.toEqual(a);
  });

  it("inclui todas as operações da lista A e os pares comutativos", () => {
    const questions = composeReview(richStats(), seeded(11)).map(key);
    for (const k of ["7x8", "6x9", "8x9", "4x6", "3x7"]) expect(questions).toContain(k);
    for (const k of ["8x7", "9x6", "9x8", "6x4", "7x3"]) expect(questions).toContain(k);
  });

  it("com poucas operações difíceis, completa com a lista B e repete as da A se faltar", () => {
    const poor = {
      operationStats: { "7x8": stat(30, 20, T(9)) },
      tableStats: { "7": { answered: 30, correct: 20 } },
    };
    const questions = composeReview(poor, seeded(5)).map(key);
    expect(questions).toHaveLength(20);
    expect(questions).toContain("7x8");
    expect(questions).toContain("8x7");
    // só 9 operações distintas disponíveis (1 da A + 8 da B): a lista A se repete para chegar a 20
    expect(new Set(questions).size).toBeLessThanOrEqual(9);
    expect(questions.filter((k) => k === "7x8").length).toBeGreaterThan(1);
  });

  it("quando é impossível evitar repetição consecutiva, repete o mínimo possível", () => {
    const poor = {
      operationStats: { "7x8": stat(30, 20, T(9)) },
      tableStats: { "7": { answered: 30, correct: 20 } },
    };
    const questions = composeReview(poor, seeded(6)).map(key);
    let adjacent = 0;
    for (let i = 1; i < questions.length; i += 1) if (questions[i] === questions[i - 1]) adjacent += 1;
    const most = Math.max(...Object.values(questions.reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {})));
    // mínimo teórico: com `most` cópias e `outros` itens para separá-las (formam outros + 1 grupos),
    // sobram most − (outros + 1) pares seguidos
    const others = 20 - most;
    const minimum = Math.max(0, most - (others + 1));
    expect(minimum).toBeGreaterThan(0); // o caso é realmente inevitável
    expect(adjacent).toBe(minimum);
  });

  it("com uma única operação distinta, a repetição consecutiva é permitida", () => {
    const arranged = arrangeWithoutAdjacentRepeats(Array.from({ length: 20 }, () => op(5, 5)), seeded(1));
    expect(arranged).toHaveLength(20);
    expect(new Set(arranged.map(key)).size).toBe(1);
  });

  it("o arranjo mistura sem perder nem criar operações", () => {
    const items = [op(1, 2), op(1, 2), op(3, 4), op(5, 6), op(5, 6), op(7, 8)];
    const out = arrangeWithoutAdjacentRepeats(items, seeded(9));
    expect(out.map(key).sort()).toEqual(items.map(key).sort());
  });
});

describe("sugestão de reforço (RF38)", () => {
  it("as duas tabuadas de menor domínio entre as que têm pelo menos 20 respostas", () => {
    expect(
      suggestReinforcement({
        "6": { answered: 25, correct: 15 },
        "7": { answered: 40, correct: 24 },
        "8": { answered: 30, correct: 29 },
        "3": { answered: 10, correct: 0 }, // poucas respostas: fora
      }),
    ).toEqual([6, 7]);
  });

  it("só aparece com pelo menos duas tabuadas com 20 respostas ou mais", () => {
    expect(suggestReinforcement({ "6": { answered: 25, correct: 15 } })).toBeNull();
    expect(suggestReinforcement({ "6": { answered: 25, correct: 15 }, "7": { answered: 19, correct: 0 } })).toBeNull();
    expect(suggestReinforcement({})).toBeNull();
  });

  it("não depende da liberação da Revisão (usa o histórico da v2)", () => {
    const data = dataWithStats({}, { "2": { answered: 22, correct: 11 }, "5": { answered: 30, correct: 30 } });
    expect(getReviewAvailability(data).available).toBe(false);
    expect(suggestReinforcement(data.tableStats)).toEqual([2, 5]);
  });
});
