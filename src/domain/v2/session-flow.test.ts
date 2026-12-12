import { describe, expect, it } from "vitest";
import {
  advanceChallenge,
  announcementFor,
  challengeScore,
  createChallengeRun,
  currentOperation,
  isTimeOver,
  remainingSeconds,
  submitChallengeAnswer,
} from "./challenge";
import { emptyTally, recordAnswer } from "./tracking";
import { buildChallengeSession, buildPracticeSession } from "./sessions";
import { isSameOperation } from "../operations";

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("contadores e sequência (RF19)", () => {
  it("acerto soma e aumenta a sequência; erro zera a sequência sem pontuar", () => {
    let tally = emptyTally();
    for (const ok of [true, true, true, false, true, true]) tally = recordAnswer(tally, 7, ok);
    expect(tally).toMatchObject({ answered: 6, correct: 5, errors: 1, streak: 2, bestStreak: 3 });
  });

  it("acumula respostas por tabuada (fator)", () => {
    let tally = emptyTally();
    tally = recordAnswer(tally, 3, true);
    tally = recordAnswer(tally, 3, false);
    tally = recordAnswer(tally, 7, true);
    expect(tally.byTable).toEqual({ 3: { answered: 2, correct: 1 }, 7: { answered: 1, correct: 1 } });
  });

  it("não altera o objeto anterior", () => {
    const before = emptyTally();
    recordAnswer(before, 3, true);
    expect(before.answered).toBe(0);
  });
});

describe("tempo do Desafio (RF16, RN06, RNF06)", () => {
  it("segundos restantes arredondam para cima e nunca ficam negativos", () => {
    expect(remainingSeconds(60, 0)).toBe(60);
    expect(remainingSeconds(60, 1)).toBe(60);
    expect(remainingSeconds(60, 999)).toBe(60);
    expect(remainingSeconds(60, 1000)).toBe(59);
    expect(remainingSeconds(60, 59_001)).toBe(1);
    expect(remainingSeconds(60, 60_000)).toBe(0);
    expect(remainingSeconds(60, 90_000)).toBe(0);
  });

  it("aba em segundo plano por 20 s: o tempo já descontou os 20 s", () => {
    expect(remainingSeconds(60, 10_000 + 20_000)).toBe(30);
  });

  it("o tempo acaba exatamente na duração escolhida", () => {
    for (const duration of [30, 60, 90] as const) {
      expect(isTimeOver(duration, duration * 1000 - 1)).toBe(false);
      expect(isTimeOver(duration, duration * 1000)).toBe(true);
    }
  });

  it("anuncia o tempo a leitores de tela só em marcos (RNF08)", () => {
    expect(announcementFor(31, 30)).toBe("30 segundos restantes");
    expect(announcementFor(11, 10)).toBe("10 segundos restantes");
    expect(announcementFor(1, 0)).toBe("Tempo esgotado");
    expect(announcementFor(45, 44)).toBeNull();
    expect(announcementFor(20, 19)).toBeNull();
    expect(announcementFor(0, 0)).toBeNull();
  });
});

describe("respostas do Desafio (RF17–RF20)", () => {
  const answerRight = (run: ReturnType<typeof createChallengeRun>) => {
    const op = currentOperation(run);
    return String(op.factor * op.multiplier);
  };

  it("acerto vale 1 ponto e erro não pontua", () => {
    let run = createChallengeRun([7], seeded(1));
    let result = submitChallengeAnswer(run, answerRight(run), 60, 1000);
    expect(result.outcome).toBe("correct");
    run = advanceChallenge(result.run, seeded(2));
    result = submitChallengeAnswer(run, "0", 60, 2000);
    expect(result.outcome).toBe("incorrect");
    expect(challengeScore(result.run)).toBe(1);
    expect(result.run.tally.errors).toBe(1);
    expect(result.run.tally.streak).toBe(0);
  });

  it("resposta vazia não é enviada", () => {
    const run = createChallengeRun([7], seeded(1));
    const result = submitChallengeAnswer(run, "", 60, 1000);
    expect(result.outcome).toBe("empty");
    expect(result.run.tally.answered).toBe(0);
  });

  it("resposta enviada antes de zero conta; no instante zero ou depois não conta", () => {
    const run = createChallengeRun([7], seeded(1));
    expect(submitChallengeAnswer(run, answerRight(run), 60, 59_999).outcome).toBe("correct");
    const late = submitChallengeAnswer(run, answerRight(run), 60, 60_000);
    expect(late.outcome).toBe("time-over");
    expect(late.run.tally.answered).toBe(0);
  });

  it("continua indefinidamente, sem repetir a última operação na virada do ciclo (RF13)", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const random = seeded(seed);
      let run = createChallengeRun([5], random);
      const seen: string[] = [];
      for (let i = 0; i < 35; i += 1) {
        const op = currentOperation(run);
        seen.push(`${op.factor}x${op.multiplier}`);
        run = advanceChallenge(run, random);
      }
      // primeiro ciclo (10 questões) sem repetição
      expect(new Set(seen.slice(0, 10)).size).toBe(10);
      for (const boundary of [10, 20, 30]) {
        expect(seen[boundary]).not.toBe(seen[boundary - 1]);
      }
    }
  });

  it("só usa as tabuadas escolhidas", () => {
    const run = createChallengeRun([3, 8], seeded(4));
    expect(run.questions.every((op) => op.factor === 3 || op.factor === 8)).toBe(true);
    expect(isSameOperation(run.questions[0], run.questions[0])).toBe(true);
  });
});

describe("registro de sessão sem respostas (RF11, RF22, RN03)", () => {
  it("prática e desafio sem respostas devolvem null", () => {
    expect(
      buildPracticeSession({
        startedAt: "2026-12-12T10:00:00.000Z",
        tally: emptyTally(),
        config: { tables: [2], order: "random", questionCount: "10" },
      }),
    ).toBeNull();
    expect(
      buildChallengeSession({
        startedAt: "2026-12-12T10:00:00.000Z",
        tally: emptyTally(),
        tables: [2],
        durationSeconds: 60,
      }),
    ).toBeNull();
  });
});
