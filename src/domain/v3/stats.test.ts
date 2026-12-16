import { describe, expect, it } from "vitest";
import { registerSession } from "../v2/sessions";
import { operationKey } from "../v2/tracking";
import { MAX_DAILY_STATS_DAYS, type DailyStat } from "../v2/types";
import { getHardestOperations, mergeDailyStats, mergeOperationStats, pruneDailyStats, totalOperationAnswers } from "./stats";
import { dataWithStats, newData, practiceOps, reviewOps, speedSession, stat, tableAnswers, tallyOps } from "./testUtils";

const NOW = "2026-12-12T10:30:00.000Z";

describe("estatísticas por operação (RF26, RN08, RF28)", () => {
  it("errar 7 × 8 aumenta a estatística de 7x8; 8x7 não muda", () => {
    const completed = practiceOps([[7, 8, false], [7, 8, true], [8, 7, true]]);
    const data = registerSession(newData(), completed, NOW).data;
    expect(data.operationStats["7x8"]).toMatchObject({ answered: 2, correct: 1 });
    expect(data.operationStats["8x7"]).toMatchObject({ answered: 1, correct: 1, lastWrongAt: null });
  });

  it("guarda a data da última resposta e do último erro (nulo se nunca errou)", () => {
    const tally = tallyOps([[3, 4, true], [3, 4, false], [3, 4, true], [5, 5, true]], "2026-12-12T10:00:00.000Z");
    expect(tally.byOperation["3x4"]).toEqual({
      answered: 3,
      correct: 2,
      lastAnsweredAt: "2026-12-12T10:00:02.000Z",
      lastWrongAt: "2026-12-12T10:00:01.000Z",
    });
    expect(tally.byOperation["5x5"].lastWrongAt).toBeNull();
    // o número de erros não é guardado
    expect(Object.keys(tally.byOperation["3x4"])).not.toContain("errors");
  });

  it("soma sessões: contadores acumulam e as datas ficam com a mais recente", () => {
    const a = tallyOps([[7, 8, false]], "2026-12-10T10:00:00.000Z").byOperation;
    const b = tallyOps([[7, 8, true], [2, 2, true]], "2026-12-11T10:00:00.000Z").byOperation;
    const merged = mergeOperationStats(mergeOperationStats({}, a), b);
    expect(merged["7x8"]).toEqual({
      answered: 2,
      correct: 1,
      lastAnsweredAt: "2026-12-11T10:00:00.000Z",
      lastWrongAt: "2026-12-10T10:00:00.000Z",
    });
    expect(merged["2x2"].answered).toBe(1);
  });

  it("mesclar não altera os objetos originais", () => {
    const current = { "7x8": stat(2, 1, "2026-12-10T10:00:00.000Z") };
    const copy = JSON.parse(JSON.stringify(current));
    mergeOperationStats(current, tallyOps([[7, 8, false]]).byOperation);
    expect(current).toEqual(copy);
  });

  it("no máximo 100 operações (10 × 10) e o total acumulado é a soma das respostas", () => {
    let data = newData();
    for (let t = 1; t <= 10; t += 1) data = registerSession(data, practiceOps(tableAnswers(t)), NOW).data;
    expect(Object.keys(data.operationStats)).toHaveLength(100);
    expect(totalOperationAnswers(data)).toBe(100);
  });

  it("respostas contam para a tabuada do primeiro fator, inclusive com número que falta", () => {
    // 8 × 7 com o fator A escondido continua sendo a operação 8x7, da tabuada do 8
    const completed = practiceOps([[8, 7, true]], "missing");
    const data = registerSession(newData(), completed, NOW).data;
    expect(data.tableStats["8"]).toEqual({ answered: 1, correct: 1 });
    expect(data.tableStats["7"]).toBeUndefined();
    expect(data.operationStats["8x7"].answered).toBe(1);
  });
});

describe("resumo por dia (RF27, RF28, RF30)", () => {
  const day = (d: number, h = 10, min = 0) => new Date(2026, 11, d, h, min).toISOString();

  it("agrupa por dia local, por modo e por tabuada (só respostas e acertos)", () => {
    let data = registerSession(newData(), practiceOps([[7, 8, true], [7, 9, false], [3, 3, true]], "traditional", undefined, day(12)), NOW).data;
    data = registerSession(data, speedSession([5], 30000, [], day(12, 18)), NOW).data;
    const today = data.dailyStats["2026-12-12"];
    expect(today.sessions).toBe(2);
    expect(today.answered).toBe(13);
    expect(today.correct).toBe(12);
    expect(today.byMode.practice).toEqual({ sessions: 1, answered: 3, correct: 2 });
    expect(today.byMode.speed).toEqual({ sessions: 1, answered: 10, correct: 10 });
    expect(today.byTable["7"]).toEqual({ answered: 2, correct: 1 });
    expect(today.byTable["3"]).toEqual({ answered: 1, correct: 1 });
    expect(today.byTable["5"]).toEqual({ answered: 10, correct: 10 });
    expect(Object.keys(today.byTable["7"])).toEqual(["answered", "correct"]);
  });

  it("a sessão pertence ao dia local em que começou, mesmo terminando depois da meia-noite", () => {
    const started = new Date(2026, 11, 12, 23, 58).toISOString();
    const completed = practiceOps([[2, 2, true]], "traditional", undefined, started);
    const data = registerSession(newData(), completed, new Date(2026, 11, 13, 0, 4).toISOString()).data;
    expect(Object.keys(data.dailyStats)).toEqual(["2026-12-12"]);
    expect(data.sessions[0].startedAt).toBe(started);
    expect(data.sessions[0].completedAt).toBe(new Date(2026, 11, 13, 0, 4).toISOString());
  });

  it("revisão e desafio por tempo também entram no resumo", () => {
    let data = registerSession(newData(), reviewOps([[7, 8, true]], "traditional", day(12)), NOW).data;
    expect(data.dailyStats["2026-12-12"].byMode.review?.sessions).toBe(1);
    expect(data.dailyStats["2026-12-12"].byMode.practice).toBeUndefined();
    data = registerSession(data, { ...practiceOps([[2, 2, true]], "traditional", undefined, day(12)) }, NOW).data;
    expect(data.dailyStats["2026-12-12"].sessions).toBe(2);
  });

  it("guarda no máximo 730 dias: os mais antigos saem", () => {
    const stats: Record<string, DailyStat> = {};
    const base = new Date(2020, 0, 1);
    for (let i = 0; i < MAX_DAILY_STATS_DAYS + 5; i += 1) {
      const d = new Date(base.getTime() + i * 86400000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      stats[key] = { sessions: 1, answered: 1, correct: 1, byMode: {}, byTable: {} };
    }
    const pruned = pruneDailyStats(stats);
    const keys = Object.keys(pruned).sort();
    expect(keys).toHaveLength(MAX_DAILY_STATS_DAYS);
    expect(keys[0]).toBe(Object.keys(stats).sort()[5]);
    expect(keys.at(-1)).toBe(Object.keys(stats).sort().at(-1));
  });

  it("registrar uma nova sessão nunca passa de 730 dias", () => {
    const stats: Record<string, DailyStat> = {};
    for (let i = 0; i < MAX_DAILY_STATS_DAYS; i += 1) {
      const d = new Date(2022, 0, 1 + i);
      stats[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`] = {
        sessions: 1, answered: 1, correct: 1, byMode: {}, byTable: {},
      };
    }
    const completed = practiceOps([[2, 2, true]], "traditional", undefined, new Date(2026, 11, 12, 10).toISOString());
    const next = mergeDailyStats(stats, completed.session, completed.byTable);
    expect(Object.keys(next)).toHaveLength(MAX_DAILY_STATS_DAYS);
    expect(next["2026-12-12"]).toBeDefined();
    expect(next["2022-01-01"]).toBeUndefined();
  });
});

describe("operações mais difíceis (RF31)", () => {
  const T = (d: number) => `2026-12-${String(d).padStart(2, "0")}T10:00:00.000Z`;

  it("só entram operações com pelo menos 3 respostas e pelo menos um erro, pela maior taxa de erro", () => {
    const data = dataWithStats({
      "7x8": stat(10, 4, T(5)), // 60%
      "6x9": stat(13, 8, T(4)), // 38%
      "2x2": stat(2, 0, T(3)), //  poucas respostas: fora
      "3x3": stat(10, 10), //      nunca errou: fora
    });
    expect(getHardestOperations(data).map((h) => h.key)).toEqual(["7x8", "6x9"]);
    expect(getHardestOperations(data)[0]).toMatchObject({ factor: 7, multiplier: 8, errorRate: 60, answered: 10, errors: 6 });
  });

  it("empate na taxa: vem primeiro o erro mais recente", () => {
    const data = dataWithStats({
      "4x4": stat(10, 5, T(2)),
      "5x5": stat(10, 5, T(9)),
      "6x6": stat(4, 2, T(5)),
    });
    expect(getHardestOperations(data).map((h) => h.key)).toEqual(["5x5", "6x6", "4x4"]);
  });

  it("7 × 8 e 8 × 7 aparecem separadas, cada uma com a sua taxa", () => {
    const data = dataWithStats({ "7x8": stat(10, 4, T(5)), "8x7": stat(8, 4, T(5)) });
    const list = getHardestOperations(data);
    expect(list.map((h) => [h.key, h.errorRate])).toEqual([["7x8", 60], ["8x7", 50]]);
  });

  it("mostra no máximo 5 e fica vazia sem dados", () => {
    const stats = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`${i + 1}x${i + 1}`, stat(10, 9 - i, T(1 + i))]));
    expect(getHardestOperations(dataWithStats(stats))).toHaveLength(5);
    expect(getHardestOperations(dataWithStats({}))).toEqual([]);
  });

  it("a chave segue a ordem dos fatores", () => {
    expect(operationKey(7, 8)).toBe("7x8");
    expect(operationKey(8, 7)).toBe("8x7");
  });
});
