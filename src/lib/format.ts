import type { RecordEntry, Session } from "../domain/v2/types";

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

/** RF36: resumo curto do cartão do histórico, como "21 pontos · 88%". */
export function sessionSummary(session: Session): string {
  if (session.mode === "challenge") {
    const score = session.score ?? session.correct;
    return `${plural(score, "ponto", "pontos")} · ${session.percentage}%`;
  }
  return `${plural(session.answered, "resposta", "respostas")} · ${session.percentage}%`;
}

export function modeLabel(mode: "practice" | "challenge"): string {
  return mode === "practice" ? "Prática" : "Desafio";
}

export type RecordLabelInput = Pick<RecordEntry, "mode" | "durationSeconds">;

export function formatPoints(value: number): string {
  return plural(value, "ponto", "pontos");
}
