import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { sanitizeAnswer, validateAnswer } from "../domain/answer";
import {
  advanceChallenge,
  announcementFor,
  challengeScore,
  COUNTDOWN_FROM,
  createChallengeRun,
  currentOperation,
  FEEDBACK_MS,
  isTimeOver,
  remainingSeconds,
  submitChallengeAnswer,
  TICK_MS,
  TIMES_UP_MS,
  type ChallengeRun,
} from "../domain/v2/challenge";
import { buildChallengeSession } from "../domain/v2/sessions";
import { emptyTally } from "../domain/v2/tracking";
import type { AppData } from "../domain/v2/types";
import type { AppStore, RegisteredSession } from "../state/useAppStore";
import { ChallengeConfig, type ChallengeConfigValue } from "./challenge/ChallengeConfig";
import { ActiveScreen, ChallengeResults, Countdown, TimesUp } from "./challenge/ChallengeScreens";

type Phase = "config" | "countdown" | "active" | "timesup" | "results";

/**
 * Modo Desafio. Estados (seção 5 do documento): configurando → contagem regressiva →
 * em andamento (aguardando resposta / feedback) → finalizado.
 */
export function ChallengePage({
  data,
  canSave,
  config,
  onConfigChange,
  registerSession,
  onBack,
  onHome,
  onProgress,
  onBackup,
  onImmersiveChange,
}: {
  data: AppData;
  canSave: boolean;
  config: ChallengeConfigValue;
  onConfigChange: (value: ChallengeConfigValue) => void;
  registerSession: AppStore["actions"]["registerSession"];
  /** v3: a configuração volta para a escolha do desafio. */
  onBack: () => void;
  onHome: () => void;
  onProgress: () => void;
  onBackup: () => void;
  /** Contagem, partida e "Tempo esgotado!" ocupam a tela inteira, sem o cabeçalho. */
  onImmersiveChange: (immersive: boolean) => void;
}) {
  const [phase, setPhase] = useState<Phase>("config");
  const [countdown, setCountdown] = useState(COUNTDOWN_FROM);
  const [run, setRun] = useState<ChallengeRun>(() => createChallengeRun(config.tables));
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const [seconds, setSeconds] = useState<number>(config.duration);
  const [announcement, setAnnouncement] = useState("");
  const [exitOpen, setExitOpen] = useState(false);
  const [outcome, setOutcome] = useState<RegisteredSession | null>(null);
  const [finalTally, setFinalTally] = useState(emptyTally());

  const inputRef = useRef<HTMLInputElement>(null);
  const runRef = useRef(run);
  const startPerf = useRef(0);
  const startedAtIso = useRef("");
  const durationRef = useRef(config.duration);
  const tablesRef = useRef(config.tables);
  const feedbackTimer = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const lastSecondsRef = useRef<number>(config.duration);

  const setRunBoth = useCallback((next: ChallengeRun) => {
    runRef.current = next;
    setRun(next);
  }, []);

  const clearFeedbackTimer = () => {
    if (feedbackTimer.current !== null) {
      window.clearTimeout(feedbackTimer.current);
      feedbackTimer.current = null;
    }
  };

  useEffect(() => {
    onImmersiveChange(phase === "countdown" || phase === "active" || phase === "timesup");
  }, [phase, onImmersiveChange]);
  useEffect(() => () => onImmersiveChange(false), [onImmersiveChange]);
  useEffect(() => () => clearFeedbackTimer(), []);

  /** RF20/RF22: encerra, registra se houve resposta enviada e mostra "Tempo esgotado!". */
  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearFeedbackTimer();
    setExitOpen(false);
    setSeconds(0);
    setAnnouncement((prev) => announcementFor(1, 0) ?? prev);

    const tally = runRef.current.tally;
    setFinalTally(tally);
    const completed = buildChallengeSession({
      startedAt: startedAtIso.current,
      tally,
      tables: tablesRef.current,
      durationSeconds: durationRef.current,
    });
    setOutcome(completed ? registerSession(completed) : null);
    setPhase("timesup");
  }, [registerSession]);

  const start = () => {
    clearFeedbackTimer();
    finishedRef.current = false;
    durationRef.current = config.duration;
    tablesRef.current = [...config.tables];
    setRunBoth(createChallengeRun(config.tables));
    setAnswer("");
    setError("");
    setFeedback(null);
    setOutcome(null);
    setSeconds(config.duration);
    lastSecondsRef.current = config.duration;
    setAnnouncement("");
    setCountdown(COUNTDOWN_FROM);
    setPhase("countdown");
  };

  // RF14: contagem regressiva; o cronômetro só inicia depois dela.
  useEffect(() => {
    if (phase !== "countdown") return;
    const timer = window.setTimeout(() => {
      if (countdown > 1) {
        setCountdown((value) => value - 1);
      } else {
        startPerf.current = performance.now(); // RN06: relógio monotônico
        startedAtIso.current = new Date().toISOString();
        setPhase("active");
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, countdown]);

  // Partida: atualização da tela a cada 250 ms + um aviso exato no instante final (RNF06).
  useEffect(() => {
    if (phase !== "active") return;
    inputRef.current?.focus();
    const duration = durationRef.current;

    const refresh = () => {
      const elapsed = performance.now() - startPerf.current;
      if (isTimeOver(duration, elapsed)) {
        finish();
        return;
      }
      const current = remainingSeconds(duration, elapsed);
      const message = announcementFor(lastSecondsRef.current, current);
      lastSecondsRef.current = current;
      setSeconds(current);
      if (message) setAnnouncement(message);
    };

    const interval = window.setInterval(refresh, TICK_MS);
    const exactEnd = window.setTimeout(
      finish,
      Math.max(0, duration * 1000 - (performance.now() - startPerf.current)),
    );
    // RF16: ao voltar de uma aba em segundo plano, o tempo é recalculado na hora.
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(exactEnd);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [phase, finish]);

  // O foco volta ao campo a cada questão, para responder só com o teclado (digitar, Enter, digitar...).
  useEffect(() => {
    if (phase === "active" && feedback === null && !exitOpen) inputRef.current?.focus();
  }, [phase, feedback, exitOpen, run.index]);

  // RF20: "Tempo esgotado!" fica cerca de 1 s e depois vêm os resultados.
  useEffect(() => {
    if (phase !== "timesup") return;
    const timer = window.setTimeout(() => setPhase("results"), TIMES_UP_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const goNext = () => {
    feedbackTimer.current = null;
    if (finishedRef.current) return;
    setRunBoth(advanceChallenge(runRef.current));
    setAnswer("");
    setFeedback(null);
    setError("");
  };

  /** RF17–RF19: valida, corrige, mostra o feedback e passa sozinho para a próxima questão. */
  const submit = () => {
    if (feedback || finishedRef.current) return;
    const validation = validateAnswer(answer);
    if (validation) {
      setError(validation);
      inputRef.current?.focus();
      return;
    }
    const elapsed = performance.now() - startPerf.current;
    const result = submitChallengeAnswer(
      runRef.current,
      answer,
      durationRef.current,
      elapsed,
      new Date().toISOString(),
    );
    if (result.outcome === "time-over") {
      finish();
      return;
    }
    if (result.outcome === "empty") return;
    setRunBoth(result.run);
    setError("");
    setFeedback(result.outcome);
    feedbackTimer.current = window.setTimeout(goNext, FEEDBACK_MS[result.outcome]);
  };

  const leave = () => {
    // RF21: sair descarta o desafio sem registrá-lo.
    finishedRef.current = true;
    clearFeedbackTimer();
    setExitOpen(false);
    setPhase("config");
  };

  const previousRecord =
    outcome?.previousRecords.challenge[String(durationRef.current) as "30" | "60" | "90"] ??
    (outcome ? null : data.records.challenge[String(durationRef.current) as "30" | "60" | "90"]);

  if (phase === "config") {
    return (
      <ChallengeConfig
        value={config}
        onChange={onConfigChange}
        onStart={start}
        onHome={onBack}
        canSave={canSave}
      />
    );
  }
  if (phase === "countdown") return <Countdown value={countdown} />;
  if (phase === "timesup") return <TimesUp />;
  if (phase === "results") {
    return (
      <ChallengeResults
        duration={durationRef.current}
        tally={finalTally}
        previousRecord={previousRecord}
        outcome={outcome}
        canSave={canSave}
        onReplay={start}
        onReconfigure={() => setPhase("config")}
        onHome={onHome}
        onProgress={onProgress}
        onBackup={onBackup}
      />
    );
  }

  return (
    <>
      <ActiveScreen
        question={currentOperation(run)}
        seconds={seconds}
        score={challengeScore(run)}
        streak={run.tally.streak}
        answer={answer}
        feedback={feedback}
        error={error}
        announcement={announcement}
        inputRef={inputRef}
        onChange={(value) => {
          setAnswer(sanitizeAnswer(value));
          setError("");
        }}
        onSubmit={submit}
        onExit={() => setExitOpen(true)}
      />
      <ConfirmDialog
        open={exitOpen}
        title="Sair do desafio?"
        description="A pontuação desta sessão será perdida e o desafio não será registrado. O tempo continua correndo enquanto você decide."
        confirmLabel="Sair do desafio"
        cancelLabel="Cancelar"
        onCancel={() => setExitOpen(false)}
        onConfirm={leave}
      />
    </>
  );
}
