export type PracticeOrder = "random" | "sequential";
export type QuestionCount = "10" | "20" | "30" | "unlimited";

/** v3 (RF39): como a questão é apresentada. "mixed" sorteia o formato de cada questão. */
export type QuestionFormat = "traditional" | "missing" | "mixed";

export type PracticeConfig = {
  tables: number[];
  order: PracticeOrder;
  questionCount: QuestionCount;
  /** Ausente = tradicional (compatível com a v1 e a v2). */
  format?: QuestionFormat;
};

export type Operation = {
  factor: number;
  multiplier: number;
};

export type PracticeResult = {
  correct: number;
  errors: number;
  total: number;
};
