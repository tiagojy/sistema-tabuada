import type { QuestionFormat } from "../domain/types";
import { QUESTION_FORMAT_LABELS } from "../domain/v3/questions";
import type { RecordEntry, Session, SessionMode } from "../domain/v2/types";

/** RN08: datas guardadas em ISO 8601 e exibidas no fuso horário local. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} às ${formatTime(iso)}`;
}

/** "6, 7 e 8" / "5" / "1, 2, 3, 4, 5, 6, 7, 8, 9 e 10". */
export function formatTables(tables: readonly number[]): string {
  const sorted = [...tables].sort((a, b) => a - b).map(String);
  if (sorted.length <= 1) return sorted.join("");
  return `${sorted.slice(0, -1).join(", ")} e ${sorted[sorted.length - 1]}`;
}

export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

const QUESTION_COUNT_LABEL = { "10": "10 questões", "20": "20 questões", "30": "30 questões", unlimited: "Sem limite" } as const;

export function describeQuestionCount(count: keyof typeof QUESTION_COUNT_LABEL): string {
  return QUESTION_COUNT_LABEL[count];
}

/**
 * Tempo como mm:ss,d (RF11). `tenths` mostra a casa decimal dos resultados e dos recordes
 * (00:34,2); sem ela, a tela da partida mostra só segundos inteiros (00:34).
 */
export function formatDuration(ms: number, tenths = true): string {
  const safe = Math.max(0, ms);
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  if (!tenths) return `${minutes}:${seconds}`;
  const decimal = Math.floor((safe % 1000) / 100);
  return `${minutes}:${seconds},${decimal}`;
}

/** RF46: resumo curto do cartão do histórico, como "21 pontos · 88%" ou "00:34,2 · 10 de 10". */
export function sessionSummary(session: Session): string {
  if (session.mode === "challenge") {
    const score = session.score ?? session.correct;
    return `${plural(score, "ponto", "pontos")} · ${session.percentage}%`;
  }
  if (session.mode === "speed") {
    return `${formatDuration(session.totalMs ?? 0)} · ${session.correct} de ${session.answered}`;
  }
  // Prática e Revisão: "20 questões · 80%"
  return `${plural(session.answered, "questão", "questões")} · ${session.percentage}%`;
}

export const MODE_LABELS: Record<SessionMode, string> = {
  practice: "Prática",
  review: "Revisão",
  challenge: "Desafio por tempo",
  speed: "Velocidade",
};

export function modeLabel(mode: SessionMode): string {
  return MODE_LABELS[mode];
}

/** Sessões da v2 não guardam o formato: eram todas tradicionais. */
export function formatFormat(format: QuestionFormat | undefined): string {
  return QUESTION_FORMAT_LABELS[format ?? "traditional"];
}

/** "Tabuada do 5" / "Tabuadas 3 e 7" (rótulo do conjunto nos recordes de velocidade). */
export function describeTableSet(tables: readonly number[]): string {
  return tables.length === 1 ? `Tabuada do ${tables[0]}` : `Tabuadas ${formatTables(tables)}`;
}

export type RecordLabelInput = Pick<RecordEntry, "mode" | "durationSeconds">;

export function formatPoints(value: number): string {
  return plural(value, "ponto", "pontos");
}
