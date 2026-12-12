import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, findNewlyUnlocked, sortAchievementsForDisplay } from "./achievements";
import { countMastered, getTableMastery, getTotals } from "./mastery";
import { clearHistory, registerSession } from "./sessions";
import { MAX_SESSIONS } from "./types";
import { answersFor, challenge, newData, practice } from "./testUtils";
import { localDateKey } from "./dates";

const NOW = "2026-12-12T10:30:00.000Z";

describe("recordes (RF27, RF28)", () => {
  it("desafio de 60 s com 21 acertos e 3 erros: pontuação 21, 88%, sequência calculada", () => {
    // 9 acertos, 1 erro, 12 acertos, 2 erros
    const answers: [number, boolean][] = [
      ...answersFor(7, 9, 9),
      [7, false],
      ...answersFor(7, 12, 12),
      [7, false],
      [7, false],
    ];
    const completed = challenge(answers);
    expect(completed.session).toMatchObject({ score: 21, correct: 21, errors: 3, percentage: 88, bestStreak: 12 });
  });

  it("primeiro desafio com pontuação > 0 vira recorde e guarda as estatísticas da sessão", () => {
    const outcome = registerSession(newData(), challenge(answersFor(7, 10, 8), { tables: [3, 7], durationSeconds: 30 }), NOW);
    const record = outcome.data.records.challenge["30"];
    expect(record).toMatchObject({
      value: 8,
      date: NOW,
      mode: "challenge",
      tables: [3, 7],
      answered: 10,
      correct: 8,
      errors: 2,
      percentage: 80,
      bestStreak: 8,
      durationSeconds: 30,
    });
    expect(outcome.newRecords.map((r) => r.kind)).toContain("challenge");
  });

  it("pontuação igual ao recorde não é novo recorde; maior é", () => {
    const first = registerSession(newData(), challenge(answersFor(7, 10, 10)), NOW).data;
    const tie = registerSession(first, challenge(answersFor(7, 10, 10)), NOW);
    expect(tie.newRecords.filter((r) => r.kind === "challenge")).toHaveLength(0);
    expect(tie.data.records.challenge["60"]?.value).toBe(10);

    const better = registerSession(first, challenge(answersFor(7, 12, 11)), NOW);
    const record = better.newRecords.find((r) => r.kind === "challenge");
    expect(record?.entry.value).toBe(11);
    expect(record?.previous?.value).toBe(10);
  });

  it("pontuação 0 nunca vira recorde", () => {
    const outcome = registerSession(newData(), challenge(answersFor(7, 5, 0)), NOW);
    expect(outcome.newRecords).toHaveLength(0);
    expect(outcome.data.records.challenge["60"]).toBeNull();
    expect(outcome.data.records.bestStreak).toBeNull();
  });

  it("recordes do desafio são separados por duração, para qualquer conjunto de tabuadas", () => {
    let data = registerSession(newData(), challenge(answersFor(7, 10, 10), { durationSeconds: 30 }), NOW).data;
    data = registerSession(data, challenge(answersFor(2, 4, 4), { durationSeconds: 90, tables: [2] }), NOW).data;
    expect(data.records.challenge["30"]?.value).toBe(10);
    expect(data.records.challenge["60"]).toBeNull();
    expect(data.records.challenge["90"]?.value).toBe(4);
  });

  it("maior sequência vale para qualquer modo e guarda as estatísticas", () => {
    const outcome = registerSession(newData(), practice(answersFor(7, 12, 9)), NOW);
    expect(outcome.data.records.bestStreak).toMatchObject({
      value: 9,
      mode: "practice",
      answered: 12,
      correct: 9,
      errors: 3,
      percentage: 75,
      bestStreak: 9,
      questionCount: "20",
    });
  });

  it("melhor aproveitamento da prática exige pelo menos 10 respostas", () => {
    const small = registerSession(newData(), practice(answersFor(7, 9, 9)), NOW);
    expect(small.data.records.bestPracticePercentage).toBeNull();
    const enough = registerSession(newData(), practice(answersFor(7, 10, 9)), NOW);
    expect(enough.data.records.bestPracticePercentage?.value).toBe(90);
    // desafio nunca entra nesse recorde
    const viaChallenge = registerSession(newData(), challenge(answersFor(7, 20, 20)), NOW);
    expect(viaChallenge.data.records.bestPracticePercentage).toBeNull();
  });

  it("devolve os recordes anteriores para comparação na tela de resultados", () => {
    const first = registerSession(newData(), challenge(answersFor(7, 10, 10)), NOW).data;
    const next = registerSession(first, challenge(answersFor(7, 15, 15)), NOW);
    expect(next.previousRecords.challenge["60"]?.value).toBe(10);
  });
});

describe("domínio por tabuada (RF29, RF30)", () => {
  it("acumula respostas e acertos por tabuada ao longo das sessões", () => {
    let data = registerSession(newData(), practice(answersFor(7, 10, 8)), NOW).data;
    data = registerSession(data, practice(answersFor(7, 5, 5)), NOW).data;
    expect(data.tableStats["7"]).toEqual({ answered: 15, correct: 13 });
  });

  it("dominada: pelo menos 20 respostas e 90% ou mais", () => {
    expect(getTableMastery(7, { answered: 19, correct: 19 }).mastered).toBe(false);
    expect(getTableMastery(7, { answered: 20, correct: 18 }).mastered).toBe(true);
    expect(getTableMastery(7, { answered: 20, correct: 17 }).mastered).toBe(false);
    // 89,6% arredonda para 90%, mas ainda não é 90%
    expect(getTableMastery(7, { answered: 250, correct: 224 }).mastered).toBe(false);
    expect(getTableMastery(7, undefined)).toMatchObject({ answered: 0, percentage: null, mastered: false });
  });

  it("totais gerais: sessões, respondidas e aproveitamento", () => {
    let data = registerSession(newData(), practice(answersFor(7, 10, 8)), NOW).data;
    data = registerSession(data, challenge(answersFor(3, 10, 10), { tables: [3] }), NOW).data;
    expect(getTotals(data)).toEqual({ sessions: 2, answered: 20, correct: 18, percentage: 90 });
    expect(getTotals(newData())).toMatchObject({ sessions: 0, answered: 0, percentage: null });
  });
});

describe("histórico (RF35–RF38)", () => {
  it("lista da mais recente para a mais antiga e guarda os campos do RF35", () => {
    let data = registerSession(newData(), practice(answersFor(7, 10, 8), { startedAt: "2026-12-10T10:00:00.000Z" }), NOW).data;
    data = registerSession(data, challenge(answersFor(7, 10, 9), { startedAt: "2026-12-11T10:00:00.000Z" }), NOW).data;
    expect(data.sessions.map((s) => s.mode)).toEqual(["challenge", "practice"]);
    expect(data.sessions[0]).toMatchObject({ mode: "challenge", durationSeconds: 30 + 30, score: 9, bestStreak: 9 });
    expect(data.sessions[1]).toMatchObject({ mode: "practice", order: "random", questionCount: "20", tables: [7] });
    expect(data.sessions[0].id).not.toBe(data.sessions[1].id);
  });

  it("101ª sessão: a mais antiga sai; recordes, domínio e conquistas permanecem", () => {
    let data = registerSession(newData(), challenge(answersFor(7, 30, 30)), NOW).data;
    const oldestId = data.sessions[0].id;
    for (let i = 0; i < MAX_SESSIONS; i += 1) {
      data = registerSession(data, practice(answersFor(2, 3, 1), { tables: [2] }), NOW).data;
    }
    expect(data.sessions).toHaveLength(MAX_SESSIONS);
    expect(data.sessions.some((s) => s.id === oldestId)).toBe(false);
    expect(data.totalSessions).toBe(MAX_SESSIONS + 1);
    expect(data.records.challenge["60"]?.value).toBe(30);
    expect(data.tableStats["7"]).toEqual({ answered: 30, correct: 30 });
    expect(data.achievements["first-steps"]).toBeDefined();
    expect(data.achievements["lightning"]).toBeDefined();
  });

  it("limpar histórico apaga só a lista de sessões", () => {
    const data = registerSession(newData(), challenge(answersFor(7, 10, 10)), NOW).data;
    const cleared = clearHistory(data);
    expect(cleared.sessions).toEqual([]);
    expect(cleared.records).toEqual(data.records);
    expect(cleared.tableStats).toEqual(data.tableStats);
    expect(cleared.achievements).toEqual(data.achievements);
    expect(cleared.profile).toEqual(data.profile);
    expect(cleared.totalSessions).toBe(data.totalSessions);
  });
});

describe("dias praticados e fuso local (RN08, RN09)", () => {
  it("usa o dia de calendário local da sessão", () => {
    const iso = new Date(2026, 11, 12, 23, 30).toISOString();
    expect(localDateKey(iso)).toBe("2026-12-12");
    const next = new Date(2026, 11, 13, 0, 5).toISOString();
    expect(localDateKey(next)).toBe("2026-12-13");
  });

  it("sessões no mesmo dia contam uma vez; dias diferentes somam", () => {
    const day = (d: number, h = 10) => new Date(2026, 11, d, h).toISOString();
    let data = registerSession(newData(), practice(answersFor(7, 3, 3), { startedAt: day(12, 9) }), NOW).data;
    data = registerSession(data, practice(answersFor(7, 3, 3), { startedAt: day(12, 18) }), NOW).data;
    expect(data.practiceDays).toEqual(["2026-12-12"]);
    data = registerSession(data, practice(answersFor(7, 3, 3), { startedAt: day(13) }), NOW).data;
    expect(data.practiceDays).toEqual(["2026-12-12", "2026-12-13"]);
  });
});

describe("conquistas (RF31–RF34)", () => {
  const unlockedIds = (data: ReturnType<typeof newData>) => Object.keys(data.achievements).sort();

  it("o catálogo tem 19 conquistas com ids únicos e ícones", () => {
    expect(ACHIEVEMENTS).toHaveLength(19);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(19);
    expect(ACHIEVEMENTS.every((a) => a.icon && a.name && a.description)).toBe(true);
    expect(ACHIEVEMENTS.filter((a) => a.id.startsWith("master-"))).toHaveLength(10);
  });

  it("Primeiros passos: ao concluir a primeira sessão registrada", () => {
    const outcome = registerSession(newData(), practice(answersFor(7, 1, 0)), NOW);
    expect(outcome.unlocked.map((a) => a.id)).toEqual(["first-steps"]);
    expect(outcome.data.achievements["first-steps"]).toBe(NOW);
  });

  it("cada conquista é desbloqueada uma única vez e mantém a data original", () => {
    const first = registerSession(newData(), practice(answersFor(7, 1, 1)), "2026-12-12T10:00:00.000Z");
    const second = registerSession(first.data, practice(answersFor(7, 1, 1)), "2026-12-13T10:00:00.000Z");
    expect(second.unlocked).toEqual([]);
    expect(second.data.achievements["first-steps"]).toBe("2026-12-12T10:00:00.000Z");
  });

  it("Em sequência (10) e Imparável (25) usam a melhor sequência", () => {
    const ten = registerSession(newData(), practice(answersFor(7, 10, 10)), NOW);
    expect(unlockedIds(ten.data)).toEqual(["first-steps", "streak-10"]);
    const twentyFive = registerSession(ten.data, practice(answersFor(7, 25, 25)), NOW);
    const ids = twentyFive.unlocked.map((a) => a.id);
    expect(ids).toContain("streak-25");
    expect(ids).not.toContain("streak-10"); // já tinha sido desbloqueada antes
  });

  it("Perfeccionista: 100% em prática com 20 ou mais respostas", () => {
    expect(registerSession(newData(), practice(answersFor(7, 19, 19)), NOW).data.achievements.perfectionist).toBeUndefined();
    expect(registerSession(newData(), practice(answersFor(7, 20, 19)), NOW).data.achievements.perfectionist).toBeUndefined();
    expect(registerSession(newData(), practice(answersFor(7, 20, 20)), NOW).data.achievements.perfectionist).toBe(NOW);
    // não vale no desafio
    expect(registerSession(newData(), challenge(answersFor(7, 20, 20)), NOW).data.achievements.perfectionist).toBeUndefined();
  });

  it("Perfeccionista guarda o melhor aproveitamento já alcançado (para o progresso)", () => {
    const data = registerSession(newData(), practice(answersFor(7, 20, 17)), NOW).data;
    expect(data.bests.practice20Percentage).toBe(85);
    const worse = registerSession(data, practice(answersFor(7, 20, 10)), NOW).data;
    expect(worse.bests.practice20Percentage).toBe(85);
  });

  it("Relâmpago: 20 pontos ou mais em um Desafio de 60 s (não vale em 30 ou 90 s)", () => {
    expect(registerSession(newData(), challenge(answersFor(7, 25, 19)), NOW).data.achievements.lightning).toBeUndefined();
    expect(registerSession(newData(), challenge(answersFor(7, 25, 20), { durationSeconds: 90 }), NOW).data.achievements.lightning).toBeUndefined();
    expect(registerSession(newData(), challenge(answersFor(7, 25, 20)), NOW).data.achievements.lightning).toBe(NOW);
  });

  it("Mestre do 7: só com 20 respostas e 90% acumulados na tabuada do 7", () => {
    let data = registerSession(newData(), practice(answersFor(7, 10, 10)), NOW).data;
    expect(data.achievements["master-7"]).toBeUndefined();
    // 20 respostas, mas só 80% → ainda não
    data = registerSession(data, practice(answersFor(7, 10, 6)), NOW).data;
    expect(data.achievements["master-7"]).toBeUndefined();
    data = registerSession(data, practice(answersFor(7, 10, 10)), NOW).data;
    // 30 respostas, 26 acertos = 86,7% → ainda não
    expect(data.achievements["master-7"]).toBeUndefined();
    data = registerSession(data, practice(answersFor(7, 20, 20)), NOW).data;
    // 50 respostas, 46 acertos = 92% → sim
    expect(data.achievements["master-7"]).toBe(NOW);
    expect(data.achievements["master-3"]).toBeUndefined();
  });

  it("Tabuada completa: domine as 10 tabuadas (e cada Mestre do N junto)", () => {
    let data = newData();
    for (let table = 1; table <= 10; table += 1) {
      const outcome = registerSession(data, practice(answersFor(table, 20, 20), { tables: [table] }), NOW);
      data = outcome.data;
      if (table < 10) expect(data.achievements["all-tables"]).toBeUndefined();
    }
    expect(countMastered(data)).toBe(10);
    expect(data.achievements["all-tables"]).toBe(NOW);
  });

  it("Maratonista: 100 questões respondidas no total; Dedicação: 10 sessões", () => {
    let data = newData();
    for (let i = 0; i < 9; i += 1) data = registerSession(data, practice(answersFor(2, 11, 5), { tables: [2] }), NOW).data;
    // 99 respostas e 9 sessões
    expect(data.achievements.marathon).toBeUndefined();
    expect(data.achievements.dedication).toBeUndefined();
    data = registerSession(data, practice(answersFor(2, 1, 1), { tables: [2] }), NOW).data;
    expect(data.achievements.marathon).toBe(NOW);
    expect(data.achievements.dedication).toBe(NOW);
  });

  it("Constância: praticar em 3 dias diferentes", () => {
    const at = (d: number) => new Date(2026, 11, d, 12).toISOString();
    let data = registerSession(newData(), practice(answersFor(7, 2, 2), { startedAt: at(1) }), NOW).data;
    data = registerSession(data, practice(answersFor(7, 2, 2), { startedAt: at(2) }), NOW).data;
    expect(data.achievements.consistency).toBeUndefined();
    data = registerSession(data, practice(answersFor(7, 2, 2), { startedAt: at(2) }), NOW).data;
    expect(data.achievements.consistency).toBeUndefined();
    data = registerSession(data, practice(answersFor(7, 2, 2), { startedAt: at(3) }), NOW).data;
    expect(data.achievements.consistency).toBe(NOW);
  });

  it("duas conquistas no mesmo fim de sessão aparecem juntas", () => {
    const outcome = registerSession(newData(), practice(answersFor(7, 20, 20)), NOW);
    const ids = outcome.unlocked.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["first-steps", "streak-10", "perfectionist", "master-7"]));
  });

  it("nunca perde conquistas, mesmo depois de limpar o histórico", () => {
    const data = registerSession(newData(), practice(answersFor(7, 10, 10)), NOW).data;
    expect(Object.keys(clearHistory(data).achievements).length).toBe(Object.keys(data.achievements).length);
    expect(findNewlyUnlocked(clearHistory(data))).toEqual([]);
  });

  it("mostra o progresso das bloqueadas, com a condição sempre visível", () => {
    const data = registerSession(newData(), practice(answersFor(7, 12, 6)), NOW).data;
    const byId = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!;
    expect(byId("streak-10").progress(data)).toEqual({ current: 6, goal: 10 });
    expect(byId("marathon").progress(data)).toEqual({ current: 12, goal: 100 });
    expect(byId("dedication").progress(data)).toEqual({ current: 1, goal: 10 });
    expect(byId("consistency").progress(data)).toEqual({ current: 1, goal: 3 });
    expect(byId("all-tables").progress(data)).toEqual({ current: 0, goal: 10 });
    expect(byId("master-7").progress(data)).toMatchObject({ current: 12, goal: 20, detail: "Aproveitamento atual: 50%" });
    expect(byId("master-3").progress(data).detail).toBe("Aproveitamento atual: sem respostas");
    expect(ACHIEVEMENTS.every((a) => a.description.length > 0)).toBe(true);
  });

  it("desbloqueadas vêm primeiro na lista", () => {
    const data = registerSession(newData(), practice(answersFor(7, 10, 10)), NOW).data;
    const order = sortAchievementsForDisplay(data).map((a) => a.id);
    expect(order.slice(0, 2).sort()).toEqual(["first-steps", "streak-10"]);
    expect(order).toHaveLength(19);
  });
});
