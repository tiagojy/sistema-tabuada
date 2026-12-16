import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { sanitizeAnswer, validateAnswer } from "../domain/answer";
import { COUNTDOWN_FROM, TICK_MS } from "../domain/v2/challenge";
import { buildSpeedSession } from "../domain/v2/sessions";
import { emptyTally } from "../domain/v2/tracking";
import type { AppData } from "../domain/v2/types";
import {
  advanceSpeedRun,
  createSpeedRun,
  currentSpeedOperation,
  speedSetKey,
  SPEED_CORRECT_FLASH_MS,
  SPEED_ERROR_LOCK_MS,
  submitSpeedAnswer,
  toTotalMs,
  type SpeedRun,
} from "../domain/v3/speed";
import { formatDuration } from "../lib/format";
import type { AppStore, RegisteredSession } from "../state/useAppStore";
import { Countdown } from "./challenge/ChallengeScreens";
import { SpeedConfig } from "./speed/SpeedConfig";
import { SpeedActive, SpeedResults } from "./speed/SpeedScreens";

type Phase = "config" | "countdown" | "active" | "results";

/**
 * v3: desafio de Velocidade. Todas as operações das tabuadas escolhidas, uma vez cada,
 * no menor tempo. O cronômetro nunca pausa e o desafio só é registrado se for concluído.
 */
export function SpeedPage({
  data,
  canSave,
  tables,
  onTablesChange,
  registerSession,
  onBack,
  onHome,
  onProgress,
  onBackup,
  onImmersiveChange,
}: {
  data: AppData;
  canSave: boolean;
  tables: number[];
  onTablesChange: (tables: number[]) => void;
  registerSession: AppStore["actions"]["registerSession"];
  onBack: () => void;
  onHome: () => void;
  onProgress: () => void;
  onBackup: () => void;
  onImmersiveChange: (immersive: boolean) => void;
}) {
  const [phase, setPhase] = useState<Phase>("config");
  const [countdown, setCountdown] = useState(COUNTDOWN_FROM);
  const [run, setRun] = useState<SpeedRun>(() => createSpeedRun(tables));
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [lock, setLock] = useState<"incorrect" | null>(null);
  const [flash, setFlash] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const [exitOpen, setExitOpen] = useState(false);
  const [outcome, setOutcome] = useState<RegisteredSession | null>(null);
  const [finalTally, setFinalTally] = useState(emptyTally());
  const [finalMs, setFinalMs] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const runRef = useRef(run);
  const startPerf = useRef(0);
  const startedAtIso = useRef("");
  const tablesRef = useRef(tables);
  const timers = useRef<number[]>([]);
  const doneRef = useRef(false);

  const setRunBoth = useCallback((next: SpeedRun) => {
    runRef.current = next;
    setRun(next);
  }, []);

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current = timers.current.filter((item) => item !== id);
      fn();
    }, ms);
    timers.current.push(id);
  };
  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  useEffect(() => {
    onImmersiveChange(phase === "countdown" || phase === "active");
  }, [phase, onImmersiveChange]);
  useEffect(() => () => onImmersiveChange(false), [onImmersiveChange]);
  useEffect(() => () => clearTimers(), []);

  const start = () => {
    clearTimers();
    doneRef.current = false;
    tablesRef.current = [...tables];
    setRunBoth(createSpeedRun(tables));
    setAnswer("");
    setError("");
    setLock(null);
    setFlash(false);
    setElapsedMs(0);
    setOutcome(null);
    setAnnouncement("");
    setCountdown(COUNTDOWN_FROM);
    setPhase("countdown");
  };

  // RF06: contagem regressiva 3-2-1; o cronômetro só começa depois dela.
  useEffect(() => {
    if (phase !== "countdown") return;
    const timer = window.setTimeout(() => {
      if (countdown > 1) {
        setCountdown((value) => value - 1);
      } else {
        startPerf.current = performance.now(); // RN06: relógio monotônico
        startedAtIso.current = new Date().toISOString();
        setAnnouncement("Desafio iniciado");
        setPhase("active");
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, countdown]);

  // Tempo decorrido exibido em segundos inteiros, atualizado a cada 250 ms (RNF05).
  useEffect(() => {
    if (phase !== "active") return;
    const refresh = () => {
      if (!doneRef.current) setElapsedMs(performance.now() - startPerf.current);
    };
    const interval = window.setInterval(refresh, TICK_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [phase]);

  // O foco volta ao campo a cada questão: dá para responder só com o teclado.
  useEffect(() => {
    if (phase === "active" && lock === null && !exitOpen) inputRef.current?.focus();
  }, [phase, lock, exitOpen, run.index]);

  /** RF10/RF12: a última resposta enviada conclui o desafio; só então a sessão é registrada. */
  const conclude = (finished: SpeedRun, totalMs: number, delayMs: number) => {
    doneRef.current = true;
    setFinalTally(finished.tally);
    setFinalMs(totalMs);
    setElapsedMs(totalMs);
    setAnnouncement(`Desafio concluído. Tempo: ${formatDuration(totalMs)}`);
    const completed = buildSpeedSession({
      startedAt: startedAtIso.current,
      tally: finished.tally,
      tables: tablesRef.current,
      totalMs,
    });
    setOutcome(completed ? registerSession(completed) : null);
    later(() => setPhase("results"), delayMs);
  };

  /** RF07–RF09: acerto avança na hora (com um aviso curto); erro bloqueia o campo e mostra a conta. */
  const submit = () => {
    if (lock || doneRef.current) return;
    const validation = validateAnswer(answer);
    if (validation) {
      setError(validation);
      inputRef.current?.focus();
      return;
    }
    const elapsed = performance.now() - startPerf.current;
    const result = submitSpeedAnswer(runRef.current, answer, new Date().toISOString());
    if (result.outcome === "empty" || result.outcome === "ignored") return;

    setError("");
    setRunBoth(result.run);

    if (result.run.finished) {
      // o cronômetro para no envio da última resposta; o feedback aparece antes dos resultados
      if (result.outcome === "correct") setFlash(true);
      else setLock("incorrect");
      conclude(
        result.run,
        toTotalMs(elapsed),
        result.outcome === "correct" ? SPEED_CORRECT_FLASH_MS : SPEED_ERROR_LOCK_MS,
      );
      return;
    }

    if (result.outcome === "correct") {
      // avança imediatamente; o aviso visual não bloqueia a próxima resposta
      setRunBoth(advanceSpeedRun(result.run));
      setAnswer("");
      setFlash(true);
      later(() => setFlash(false), SPEED_CORRECT_FLASH_MS);
    } else {
      setLock("incorrect");
      later(() => {
        setRunBoth(advanceSpeedRun(runRef.current));
        setAnswer("");
        setLock(null);
      }, SPEED_ERROR_LOCK_MS);
    }
  };

  const leave = () => {
    // RF11: sair descarta o desafio sem registrá-lo.
    doneRef.current = true;
    clearTimers();
    setExitOpen(false);
    setPhase("config");
  };

  if (phase === "config") {
    return (
      <SpeedConfig
        tables={tables}
        onChange={onTablesChange}
        record={data.records.speed[speedSetKey(tables)]}
        canSave={canSave}
        onBack={onBack}
        onStart={start}
      />
    );
  }
  if (phase === "countdown") return <Countdown value={countdown} />;
  if (phase === "results") {
    // depois da sessão, o recorde já está atualizado em `data`; sem registro, vale o que existia
    const key = speedSetKey(tablesRef.current);
    return (
      <SpeedResults
        tally={finalTally}
        totalMs={finalMs}
        outcome={outcome}
        currentRecord={outcome?.data.records.speed[key] ?? data.records.speed[key]}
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
      <SpeedActive
        question={currentSpeedOperation(run)}
        position={run.index + 1}
        total={run.questions.length}
        elapsedMs={elapsedMs}
        correct={run.tally.correct}
        errors={run.tally.errors}
        answer={answer}
        lock={lock}
        flash={flash}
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
        description="O desafio não será registrado. O tempo continua correndo enquanto você decide."
        confirmLabel="Sair do desafio"
        cancelLabel="Cancelar"
        onCancel={() => setExitOpen(false)}
        onConfirm={leave}
      />
    </>
  );
}
