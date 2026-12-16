import { describe, expect, it } from "vitest";
import { registerSession } from "../v2/sessions";
import { ACHIEVEMENTS } from "../v2/achievements";
import type { Session } from "../v2/types";
import {
  advanceSpeedRun,
  compareWithSpeedRecord,
  createSpeedRun,
  currentSpeedOperation,
  isErrorFree,
  levelsReached,
  nextLevelGoal,
  SPEED_BANDS_MS,
  speedQuestionTotal,
  speedSetKey,
  submitSpeedAnswer,
  toTotalMs,
} from "./speed";
import { applySpeedsterLevels, getSpeedsterLevel, SPEEDSTER_ACHIEVEMENTS } from "./speedster";
import { TOTAL_ACHIEVEMENTS } from "./catalog";
import { newData, seeded, speedSession } from "./testUtils";

const NOW = "2026-12-12T10:30:00.000Z";
const T = "2026-12-12T10:00:00.000Z";

describe("desafio de velocidade: as questões (RF04, RF05, RF09)", () => {
  it("10 questões por tabuada; a ordem de seleção não importa", () => {
    expect(speedQuestionTotal([3])).toBe(10);
    expect(speedQuestionTotal([3, 7])).toBe(20);
    expect(speedQuestionTotal([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toBe(100);
    expect(speedSetKey([7, 3])).toBe("3+7");
    expect(speedSetKey([3, 7])).toBe("3+7");
    expect(speedSetKey([5])).toBe("5");
  });

  it("cada operação aparece exatamente uma vez, em ordem aleatória (e não sequencial)", () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const run = createSpeedRun([3, 7], seeded(seed));
      const keys = run.questions.map((q) => `${q.factor}x${q.multiplier}`);
      expect(keys).toHaveLength(20);
      expect(new Set(keys).size).toBe(20);
      expect(run.questions.every((q) => q.factor === 3 || q.factor === 7)).toBe(true);
    }
    const orders = new Set(Array.from({ length: 30 }, (_, i) => createSpeedRun([5], seeded(i + 1)).questions.map((q) => q.multiplier).join(",")));
    expect(orders.size).toBeGreaterThan(20); // não é a ordem 1..10
    const sequential = "1,2,3,4,5,6,7,8,9,10";
    expect([...orders].includes(sequential) && orders.size === 1).toBe(false);
  });

  it("é determinístico com o mesmo gerador aleatório", () => {
    const a = createSpeedRun([2, 9], seeded(42)).questions;
    const b = createSpeedRun([2, 9], seeded(42)).questions;
    expect(a).toEqual(b);
  });
});

describe("desafio de velocidade: respostas (RF07–RF10, RF12)", () => {
  const right = (run: ReturnType<typeof createSpeedRun>) => {
    const q = currentSpeedOperation(run);
    return String(q.factor * q.multiplier);
  };

  it("uma operação errada não é repetida e conta como erro", () => {
    let run = createSpeedRun([4], seeded(3));
    const firstOp = currentSpeedOperation(run);
    const wrong = submitSpeedAnswer(run, "999", T);
    expect(wrong.outcome).toBe("incorrect");
    run = advanceSpeedRun(wrong.run);
    expect(run.tally.errors).toBe(1);
    expect(run.questions.filter((q) => q.multiplier === firstOp.multiplier)).toHaveLength(1);
    expect(currentSpeedOperation(run)).not.toEqual(firstOp);
  });

  it("termina quando a resposta da última questão é enviada, certa ou errada", () => {
    for (const lastRight of [true, false]) {
      let run = createSpeedRun([6], seeded(5));
      for (let i = 0; i < 9; i += 1) {
        const r = submitSpeedAnswer(run, right(run), T);
        expect(r.run.finished).toBe(false);
        run = advanceSpeedRun(r.run);
      }
      const last = submitSpeedAnswer(run, lastRight ? right(run) : "1", T);
      expect(last.run.finished).toBe(true);
      expect(last.outcome).toBe(lastRight ? "correct" : "incorrect");
      expect(last.run.tally.answered).toBe(10);
      expect(isErrorFree(last.run.tally)).toBe(lastRight);
      // depois de terminar, mais envios são ignorados
      expect(submitSpeedAnswer(last.run, "1", T).outcome).toBe("ignored");
      expect(advanceSpeedRun(last.run)).toBe(last.run);
    }
  });

  it("resposta vazia não é enviada", () => {
    const run = createSpeedRun([6], seeded(5));
    const r = submitSpeedAnswer(run, "", T);
    expect(r.outcome).toBe("empty");
    expect(r.run.tally.answered).toBe(0);
  });

  it("guarda a estatística por operação e conta a sequência", () => {
    let run = createSpeedRun([2], seeded(8));
    const outcomes = [true, true, false, true];
    for (const ok of outcomes) {
      const r = submitSpeedAnswer(run, ok ? right(run) : "99", T);
      run = advanceSpeedRun(r.run);
    }
    expect(run.tally).toMatchObject({ answered: 4, correct: 3, errors: 1, bestStreak: 2, streak: 1 });
    expect(Object.keys(run.tally.byOperation)).toHaveLength(4);
  });

  it("o tempo é guardado em milissegundos inteiros", () => {
    expect(toTotalMs(34200.4)).toBe(34200);
    expect(toTotalMs(34200.6)).toBe(34201);
    expect(toTotalMs(-5)).toBe(0);
  });

  it("sessão de velocidade só é registrada se for concluída (quem chama só constrói ao concluir)", () => {
    const completed = speedSession([5], 32400);
    expect(completed.session).toMatchObject({ mode: "speed", totalMs: 32400, answered: 10, correct: 10, errors: 0, tables: [5] });
    expect(completed.session.format).toBeUndefined(); // RF45: formato só em Prática e Revisão
  });
});

describe("recorde de velocidade (RF14, RF16, RF17, RN03, RN04)", () => {
  const record = (timeMs: number) => ({ timeMs, date: T, tables: [5], answered: 10, correct: 10, errors: 0, bestStreak: 10 });

  it("a primeira conclusão sem erros de um conjunto é um recorde", () => {
    const outcome = registerSession(newData(), speedSession([5], 32400), NOW);
    expect(outcome.speed?.record.kind).toBe("first");
    expect(outcome.data.records.speed["5"]).toMatchObject({ timeMs: 32400, date: NOW, tables: [5], answered: 10, correct: 10, errors: 0, bestStreak: 10 });
  });

  it("novo recorde exige tempo estritamente menor; empate e tempo maior não contam", () => {
    expect(compareWithSpeedRecord(record(50000), 49999, 0).kind).toBe("new");
    expect(compareWithSpeedRecord(record(50000), 50000, 0).kind).toBe("tie");
    expect(compareWithSpeedRecord(record(50000), 50001, 0).kind).toBe("slower");
    expect(compareWithSpeedRecord(undefined, 50000, 0).kind).toBe("first");
  });

  it("com qualquer erro não é elegível, nem com tempo igual ou menor que o recorde", () => {
    expect(compareWithSpeedRecord(record(50000), 20000, 1).kind).toBe("ineligible");
    expect(compareWithSpeedRecord(undefined, 20000, 3).kind).toBe("ineligible");
    expect(compareWithSpeedRecord(record(50000), 50000, 1).kind).toBe("ineligible");
  });

  it("9 acertos e 1 erro: sem recorde e sem nível", () => {
    const outcome = registerSession(newData(), speedSession([5], 32400, [[5, 3]]), NOW);
    expect(outcome.data.records.speed).toEqual({});
    expect(outcome.speed?.record.kind).toBe("ineligible");
    expect(outcome.speed?.speedster).toBeNull();
    expect(outcome.data.achievements["speedster-5"]).toBeUndefined();
    // mas a sessão é registrada normalmente
    expect(outcome.data.sessions[0]).toMatchObject({ mode: "speed", errors: 1, correct: 9 });
    expect(outcome.data.totalSessions).toBe(1);
  });

  it("mesmo conjunto em outra ordem é o mesmo recorde", () => {
    let data = registerSession(newData(), speedSession([7, 3], 60000), NOW).data;
    expect(Object.keys(data.records.speed)).toEqual(["3+7"]);
    const second = registerSession(data, speedSession([3, 7], 55000), NOW);
    expect(second.speed?.record.kind).toBe("new");
    expect(Object.keys(second.data.records.speed)).toEqual(["3+7"]);
    expect(second.data.records.speed["3+7"].timeMs).toBe(55000);
    data = second.data;
  });

  it("recordes são separados por conjunto exato de tabuadas", () => {
    let data = registerSession(newData(), speedSession([3], 30000), NOW).data;
    data = registerSession(data, speedSession([3, 7], 70000), NOW).data;
    data = registerSession(data, speedSession([7], 31000), NOW).data;
    expect(Object.keys(data.records.speed).sort()).toEqual(["3", "3+7", "7"]);
  });

  it("tentativa pior não altera o recorde nem a data", () => {
    const first = registerSession(newData(), speedSession([5], 32400), "2026-12-10T10:00:00.000Z").data;
    const worse = registerSession(first, speedSession([5], 40000), NOW);
    expect(worse.speed?.record.kind).toBe("slower");
    expect(worse.data.records.speed["5"]).toEqual(first.records.speed["5"]);
    const tie = registerSession(first, speedSession([5], 32400), NOW);
    expect(tie.speed?.record.kind).toBe("tie");
    expect(tie.data.records.speed["5"].date).toBe("2026-12-10T10:00:00.000Z");
  });

  it("a Velocidade concluída conta para domínio, totais, sequência e dias, mas não para o recorde do Desafio por Tempo", () => {
    const data = registerSession(newData(), speedSession([5], 32400), NOW).data;
    expect(data.tableStats["5"]).toEqual({ answered: 10, correct: 10 });
    expect(data.totalSessions).toBe(1);
    expect(data.records.bestStreak?.value).toBe(10);
    expect(data.practiceDays).toHaveLength(1);
    expect(data.records.challenge).toEqual({ "30": null, "60": null, "90": null });
    expect(data.records.bestPracticePercentage).toBeNull();
    expect(data.achievements["first-steps"]).toBeDefined();
    expect(data.achievements["lightning"]).toBeUndefined(); // Relâmpago é do Desafio por Tempo
    expect(data.bests.practice20Percentage).toBe(0);
  });
});

describe("conquistas Velocista do N (RF19–RF24, RN03–RN05)", () => {
  it("as faixas provisórias são Bronze até 60 s, Prata até 40 s e Ouro até 25 s", () => {
    expect(SPEED_BANDS_MS).toEqual({ bronze: 60000, silver: 40000, gold: 25000 });
  });

  it("os limites valem 'até': exatamente na faixa conta", () => {
    expect(levelsReached(60001)).toEqual([]);
    expect(levelsReached(60000)).toEqual(["bronze"]);
    expect(levelsReached(40001)).toEqual(["bronze"]);
    expect(levelsReached(40000)).toEqual(["bronze", "silver"]);
    expect(levelsReached(25001)).toEqual(["bronze", "silver"]);
    expect(levelsReached(25000)).toEqual(["bronze", "silver", "gold"]);
  });

  it("10 tabuada 5 em 32,4 s: Primeiro recorde e Velocista do 5 chega a Prata (a faixa de 40 s)", () => {
    const outcome = registerSession(newData(), speedSession([5], 32400), NOW);
    expect(outcome.data.achievements["speedster-5"]).toEqual({
      level: "silver",
      levels: { bronze: NOW, silver: NOW },
    });
    expect(outcome.speed?.speedster).toEqual({ table: 5, reachedLevel: "silver", newLevels: ["bronze", "silver"] });
  });

  it("Bronze com 50 s", () => {
    const data = registerSession(newData(), speedSession([5], 50000), NOW).data;
    expect(getSpeedsterLevel(data, 5)).toBe("bronze");
  });

  it("primeira sessão da tabuada do 7 em 20 s: Bronze, Prata e Ouro com a mesma data", () => {
    const data = registerSession(newData(), speedSession([7], 20000), NOW).data;
    expect(data.achievements["speedster-7"]).toEqual({
      level: "gold",
      levels: { bronze: NOW, silver: NOW, gold: NOW },
    });
  });

  it("cada nível guarda a sua própria data quando conquistado em sessões diferentes", () => {
    let data = registerSession(newData(), speedSession([5], 55000), "2026-12-10T10:00:00.000Z").data;
    data = registerSession(data, speedSession([5], 38000), "2026-12-11T10:00:00.000Z").data;
    data = registerSession(data, speedSession([5], 24000), "2026-12-12T10:00:00.000Z").data;
    expect(data.achievements["speedster-5"]).toEqual({
      level: "gold",
      levels: { bronze: "2026-12-10T10:00:00.000Z", silver: "2026-12-11T10:00:00.000Z", gold: "2026-12-12T10:00:00.000Z" },
    });
  });

  it("o nível só sobe, nunca desce: Prata (35 s) e depois 55 s continua Prata", () => {
    let data = registerSession(newData(), speedSession([5], 35000), "2026-12-10T10:00:00.000Z").data;
    const before = data.achievements["speedster-5"];
    const worse = registerSession(data, speedSession([5], 55000), NOW);
    expect(worse.data.achievements["speedster-5"]).toEqual(before);
    expect(worse.speed?.speedster).toBeNull();
    expect(getSpeedsterLevel(worse.data, 5)).toBe("silver");
  });

  it("alterar as faixas no código não rebaixa níveis já conquistados", () => {
    // um nível já guardado permanece, mesmo que um tempo novo não alcance a faixa antiga
    const existing = { "speedster-5": { level: "gold" as const, levels: { bronze: T, silver: T, gold: T } } };
    const result = applySpeedsterLevels(existing, 5, 59000, NOW);
    expect(result.achievements["speedster-5"]).toEqual(existing["speedster-5"]);
    expect(result.newLevels).toEqual([]);
  });

  it("sessões com duas ou mais tabuadas, ou com erros, não alteram os níveis", () => {
    const multi = registerSession(newData(), speedSession([3, 7], 20000), NOW);
    expect(multi.data.achievements["speedster-3"]).toBeUndefined();
    expect(multi.data.achievements["speedster-7"]).toBeUndefined();
    expect(multi.speed?.speedster).toBeNull();
    const withError = registerSession(newData(), speedSession([5], 20000, [[5, 1]]), NOW);
    expect(withError.data.achievements["speedster-5"]).toBeUndefined();
  });

  it("não alteram o nível de outra tabuada", () => {
    const data = registerSession(newData(), speedSession([5], 20000), NOW).data;
    expect(data.achievements["speedster-6"]).toBeUndefined();
    expect(getSpeedsterLevel(data, 6)).toBeNull();
  });

  it("metas do próximo nível (RF24)", () => {
    expect(nextLevelGoal(null)).toBe("Bronze com 60 s ou menos");
    expect(nextLevelGoal("bronze")).toBe("Prata com 40 s ou menos");
    expect(nextLevelGoal("silver")).toBe("Ouro com 25 s ou menos");
    expect(nextLevelGoal("gold")).toBe("Nível máximo alcançado!");
  });

  it("o catálogo passa de 19 para 29 conquistas, mantendo as 19 da v2 intactas", () => {
    expect(ACHIEVEMENTS).toHaveLength(19);
    expect(SPEEDSTER_ACHIEVEMENTS).toHaveLength(10);
    expect(TOTAL_ACHIEVEMENTS).toBe(29);
    expect(SPEEDSTER_ACHIEVEMENTS.map((a) => a.name)).toEqual(Array.from({ length: 10 }, (_, i) => `Velocista do ${i + 1}`));
    // RF25: a descrição deixa clara a diferença para "Mestre do N"
    expect(SPEEDSTER_ACHIEVEMENTS[6].description).toMatch(/velocidade/i);
    expect(ACHIEVEMENTS.find((a) => a.id === "master-7")?.description).toMatch(/90%/);
  });

  it("conquistas da v2 mantêm exatamente a mesma estrutura (só a data de desbloqueio)", () => {
    const data = registerSession(newData(), speedSession([5], 32400), NOW).data;
    expect(data.achievements["first-steps"]).toBe(NOW);
    expect(typeof data.achievements["first-steps"]).toBe("string");
  });

  it("a sessão guarda o tipo certo", () => {
    const s: Session = registerSession(newData(), speedSession([5], 32400), NOW).data.sessions[0];
    expect(s.mode).toBe("speed");
    expect(s.completedAt).toBe(NOW);
  });
});
