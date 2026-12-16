import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "../v2/achievements";
import { createBackup, parseBackup } from "../v2/backup";
import { registerSession } from "../v2/sessions";
import { MAX_DAILY_STATS_DAYS, type AppData } from "../v2/types";
import { newData, practiceOps, reviewOps, speedSession, tableAnswers } from "./testUtils";

const NOW = "2026-12-12T10:30:00.000Z";

const twenty = (correct: number): [number, number, boolean][] =>
  Array.from({ length: 20 }, (_, i) => [7, (i % 10) + 1, i < correct] as [number, number, boolean]);

describe("formato da questão e recordes da Prática (RF44, RF45)", () => {
  it("Prática tradicional: disputa o recorde de aproveitamento e a conquista Perfeccionista", () => {
    const outcome = registerSession(newData(), practiceOps(twenty(20), "traditional"), NOW);
    expect(outcome.data.records.bestPracticePercentage?.value).toBe(100);
    expect(outcome.data.achievements.perfectionist).toBe(NOW);
    expect(outcome.data.bests.practice20Percentage).toBe(100);
    expect(outcome.data.sessions[0].format).toBe("traditional");
  });

  it("'Número que falta' e 'Misto' não disputam o recorde nem o Perfeccionista", () => {
    for (const format of ["missing", "mixed"] as const) {
      const outcome = registerSession(newData(), practiceOps(twenty(20), format), NOW);
      expect(outcome.data.records.bestPracticePercentage, format).toBeNull();
      expect(outcome.data.achievements.perfectionist, format).toBeUndefined();
      expect(outcome.data.bests.practice20Percentage, format).toBe(0);
      expect(outcome.data.sessions[0].format).toBe(format);
      // mas contam para todo o resto
      expect(outcome.data.records.bestStreak?.value).toBe(20);
      expect(outcome.data.tableStats["7"]).toEqual({ answered: 20, correct: 20 });
      expect(outcome.data.totalSessions).toBe(1);
      expect(outcome.data.achievements["first-steps"]).toBe(NOW);
    }
  });

  it("Revisão não disputa o recorde de aproveitamento nem o Perfeccionista", () => {
    const outcome = registerSession(newData(), reviewOps(twenty(20)), NOW);
    expect(outcome.data.records.bestPracticePercentage).toBeNull();
    expect(outcome.data.achievements.perfectionist).toBeUndefined();
    expect(outcome.data.bests.practice20Percentage).toBe(0);
  });

  it("Revisão conta para domínio, totais, maior sequência, dias e conquistas por volume", () => {
    let data = registerSession(newData(), reviewOps(twenty(20)), NOW).data;
    expect(data.sessions[0]).toMatchObject({ mode: "review", format: "traditional", answered: 20, bestStreak: 20 });
    expect(data.sessions[0].order).toBeUndefined();
    expect(data.sessions[0].questionCount).toBeUndefined();
    expect(data.tableStats["7"]).toEqual({ answered: 20, correct: 20 });
    expect(data.records.bestStreak?.value).toBe(20);
    expect(data.practiceDays).toHaveLength(1);
    expect(data.achievements["streak-10"]).toBe(NOW);
    expect(data.achievements["master-7"]).toBe(NOW);
    for (let i = 0; i < 4; i += 1) data = registerSession(data, reviewOps(twenty(20)), NOW).data;
    expect(data.achievements.marathon).toBe(NOW); // 100 questões respondidas
    for (let i = 0; i < 5; i += 1) data = registerSession(data, reviewOps(twenty(20)), NOW).data;
    expect(data.achievements.dedication).toBe(NOW); // 10 sessões
    expect(data.sessions.every((s) => s.mode === "review")).toBe(true);
  });

  it("a Revisão fica registrada com 'Número que falta' como formato", () => {
    const data = registerSession(newData(), reviewOps(twenty(10), "missing"), NOW).data;
    expect(data.sessions[0].format).toBe("missing");
  });

  it("todas as 19 conquistas da v2 continuam funcionando como antes", () => {
    expect(ACHIEVEMENTS.map((a) => a.id)).toEqual([
      "first-steps", "streak-10", "streak-25", "perfectionist", "lightning",
      "master-1", "master-2", "master-3", "master-4", "master-5", "master-6", "master-7", "master-8", "master-9", "master-10",
      "all-tables", "marathon", "dedication", "consistency",
    ]);
  });
});

describe("validação do formato v3", () => {
  function populated(): AppData {
    let data = registerSession(newData(), speedSession([5], 32400), NOW).data;
    data = registerSession(data, practiceOps(twenty(18), "missing"), NOW).data;
    data = registerSession(data, reviewOps(twenty(15)), NOW).data;
    return data;
  }
  const backup = (change: (d: any) => void) => {
    const parsed = JSON.parse(createBackup(populated(), new Date(2026, 11, 12)).content);
    change(parsed);
    return parseBackup(JSON.stringify(parsed));
  };

  it("um backup completo da v3 é importado e volta igual", () => {
    const data = populated();
    const result = parseBackup(createBackup(data, new Date(2026, 11, 12)).content);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual(data);
  });

  it("o formato novo guarda tudo que a v3 acrescentou", () => {
    const data = populated();
    expect(Object.keys(data.records.speed)).toEqual(["5"]);
    expect(Object.keys(data.operationStats).length).toBeGreaterThan(5);
    expect(Object.keys(data.dailyStats)).toEqual(["2026-12-12"]);
    expect(data.achievements["speedster-5"]).toMatchObject({ level: "silver" });
    expect(data.schemaVersion).toBe(3);
  });

  it("recusa valores inválidos nos campos novos (tudo ou nada)", () => {
    const cases: Record<string, (d: any) => void> = {
      "recorde de velocidade com chave que não bate com as tabuadas": (d) => (d.records.speed["9"] = d.records.speed["5"]),
      "recorde de velocidade com erros": (d) => (d.records.speed["5"].errors = 1),
      "tempo do recorde inválido": (d) => (d.records.speed["5"].timeMs = 0),
      "nível Velocista que não bate com as datas": (d) => (d.achievements["speedster-5"].level = "gold"),
      "nível Velocista desconhecido": (d) => (d.achievements["speedster-5"].levels.platina = NOW),
      "Velocista guardada como texto": (d) => (d.achievements["speedster-5"] = NOW),
      "conquista da v2 guardada como objeto": (d) => (d.achievements["first-steps"] = { level: "gold", levels: {} }),
      "chave de operação inválida": (d) => (d.operationStats["11x2"] = d.operationStats["5x1"]),
      "operação com acertos acima das respostas": (d) => (d.operationStats["5x1"].correct = 99),
      "lastWrongAt inconsistente com os acertos": (d) => (d.operationStats["5x1"].lastWrongAt = NOW),
      "dia inválido no resumo": (d) => (d.dailyStats["12/12/2026"] = d.dailyStats["2026-12-12"]),
      "modo desconhecido no resumo do dia": (d) => (d.dailyStats["2026-12-12"].byMode.treino = { sessions: 1, answered: 1, correct: 1 }),
      "mais de 730 dias": (d) => {
        for (let i = 0; i < MAX_DAILY_STATS_DAYS + 1; i += 1) {
          const day = new Date(2020, 0, 1 + i);
          d.dailyStats[`${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`] = d.dailyStats["2026-12-12"];
        }
      },
      "sessão de velocidade sem tempo": (d) => delete d.sessions.find((s: any) => s.mode === "speed").totalMs,
      "sessão de velocidade com número errado de respostas": (d) => (d.sessions.find((s: any) => s.mode === "speed").answered = 11),
      "formato em sessão que não é Prática nem Revisão": (d) => (d.sessions.find((s: any) => s.mode === "speed").format = "missing"),
      "formato desconhecido": (d) => (d.sessions.find((s: any) => s.mode === "practice").format = "difícil"),
      "completedAt inválido": (d) => (d.sessions[0].completedAt = "ontem"),
      "faltam as estatísticas por operação": (d) => delete d.operationStats,
      "faltam os recordes de velocidade": (d) => delete d.records.speed,
    };
    for (const [name, change] of Object.entries(cases)) {
      const result = backup(change);
      expect(result.ok, name).toBe(false);
    }
  });
});
