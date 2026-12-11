export type PerformanceBand = "none" | "excellent" | "good" | "needsPractice";

/** RF35: aproveitamento = acertos ÷ respondidas × 100, arredondado. Sem respostas → null (RF36). */
export function calculatePercentage(correct: number, errors: number): number | null {
  const total = correct + errors;
  if (total === 0) return null;
  return Math.round((correct / total) * 100);
}

/** RF38: faixas 90–100, 60–89 e abaixo de 60. */
export function getPerformanceBand(percentage: number | null): PerformanceBand {
  if (percentage === null) return "none";
  if (percentage >= 90) return "excellent";
  if (percentage >= 60) return "good";
  return "needsPractice";
}
