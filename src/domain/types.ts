export type PracticeOrder = "random" | "sequential";
export type QuestionCount = "10" | "20" | "30" | "unlimited";

export type PracticeConfig = {
  tables: number[];
  order: PracticeOrder;
  questionCount: QuestionCount;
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
