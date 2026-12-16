import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon } from "../components/icons";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { QuestionText } from "../components/QuestionText";
import { sanitizeAnswer, validateAnswer } from "../domain/answer";
import { createQuestions, extendQuestions } from "../domain/operations";
import type { Operation, PracticeConfig, PracticeResult } from "../domain/types";
import { emptyTally, recordAnswer, type Tally } from "../domain/v2/tracking";
import {
  canHideFirstFactor,
  describeFullOperation,
  isCorrectQuestionAnswer,
  presentOperations,
  type Question,
} from "../domain/v3/questions";

/** O que a prática devolve ao terminar: o resultado da tela e os contadores completos. */
export type PracticeFinish = {
  result: PracticeResult;
  tally: Tally;
  startedAt: string;
  /** v3 (RF36): operações erradas na sessão, sem repetição, para "Operações para continuar treinando". */
  missed: Operation[];
};

/**
 * Tela de resolução da Prática e da Revisão (a Revisão usa a mesma tela, RF32).
 * Com `reviewQuestions`, a sessão é uma Revisão de 20 questões já compostas.
 */
export function QuizPage({
  config,
  reviewQuestions,
  onComplete,
  onRequestExit,
}: {
  config: PracticeConfig;
  reviewQuestions?: Question[];
  onComplete: (finish: PracticeFinish) => void;
  onRequestExit: () => void;
}) {
  const isReview = reviewQuestions !== undefined;
  const format = config.format ?? "traditional";
  const hideFirstAllowed = canHideFirstFactor([], config.tables);
  const [questions, setQuestions] = useState<Question[]>(() =>
    reviewQuestions ?? presentOperations(createQuestions(config), format, hideFirstAllowed),
  );
  const [missed, setMissed] = useState<Operation[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [answerError, setAnswerError] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const [tally, setTally] = useState<Tally>(emptyTally);
  const startedAt = useRef(new Date().toISOString());
  const [finishOpen, setFinishOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);

  const question = questions[questionIndex];
  const hasLimit = config.questionCount !== "unlimited";
  const limit = hasLimit ? Number(config.questionCount) : null;
  const { correct, errors, answered } = tally;
  const isLastQuestion = limit !== null && questionIndex + 1 === limit;

  useEffect(() => {
    if (!feedback) inputRef.current?.focus();
  }, [questionIndex, feedback]);

  // Com o campo bloqueado após a correção, o foco vai para o botão: assim o Enter avança (RF28).
  useEffect(() => {
    if (feedback) actionRef.current?.focus();
  }, [feedback]);

  const submitAnswer = () => {
    if (feedback) return; // RN03: cada questão é contabilizada uma única vez

    const validationError = validateAnswer(answer);
    if (validationError) {
      setAnswerError(validationError);
      inputRef.current?.focus();
      return;
    }

    const isCorrect = isCorrectQuestionAnswer(question, answer);
    setFeedback(isCorrect ? "correct" : "incorrect");
    setAnswerError("");
    // v3 (RF26/RF28): cada resposta atualiza a operação (A × B), qualquer que seja o formato mostrado
    setTally((current) =>
      recordAnswer(current, question.factor, isCorrect, {
        multiplier: question.multiplier,
        at: new Date().toISOString(),
      }),
    );
    if (!isCorrect) {
      setMissed((current) =>
        current.some((item) => item.factor === question.factor && item.multiplier === question.multiplier)
          ? current
          : [...current, { factor: question.factor, multiplier: question.multiplier }],
      );
    }
  };

  const nextQuestion = () => {
    if (isLastQuestion) {
      onComplete({ result: { correct, errors, total: answered }, tally, startedAt: startedAt.current, missed });
      return;
    }

    if (!hasLimit && questionIndex + 1 >= questions.length) {
      setQuestions((current) => [
        ...current,
        ...presentOperations(extendQuestions(current, config), format, hideFirstAllowed),
      ]);
    }
    setQuestionIndex((current) => current + 1);
    setAnswer("");
    setFeedback(null);
    setAnswerError("");
  };

  const finishPractice = () => {
    setFinishOpen(false);
    onComplete({ result: { correct, errors, total: answered }, tally, startedAt: startedAt.current, missed });
  };

  return (
    <main className="mx-auto w-full max-w-[1080px] px-4 pb-10 pt-4 sm:px-6 sm:pb-16 sm:pt-10 desk:pb-20">
      <div className="flex items-center justify-between">
        <button
          onClick={onRequestExit}
          className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-sm font-semibold text-slate-600 transition-colors hover:text-indigo-700 max-desk:min-h-11"
        >
          <ArrowLeftIcon />
          {isReview ? "Sair da revisão" : "Sair da prática"}
        </button>
        <button
          onClick={() => setFinishOpen(true)}
          className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 max-desk:min-h-11"
        >
          Finalizar
        </button>
      </div>

      <section className="mt-3 rounded-3xl border border-slate-200 bg-white px-4 py-5 shadow-[0_10px_40px_rgba(30,41,59,0.05)] sm:mt-7 sm:px-8 sm:py-6 desk:px-10 desk:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              {isReview ? "Revisão personalizada" : "Modo prática"}
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              Questão {questionIndex + 1}
              {limit !== null && ` de ${limit}`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
            <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-center text-sm font-bold text-emerald-700 sm:text-left">
              <span className="mr-2 text-emerald-500">✓</span>
              {correct} {correct === 1 ? "acerto" : "acertos"}
            </div>
            <div className="rounded-xl bg-red-50 px-4 py-2.5 text-center text-sm font-bold text-red-700 sm:text-left">
              <span className="mr-2 text-red-500">×</span>
              {errors} {errors === 1 ? "erro" : "erros"}
            </div>
          </div>
        </div>
        {limit !== null && (
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100 sm:mt-7">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${(answered / limit) * 100}%` }}
            />
          </div>
        )}

        <div className="mx-auto flex min-h-[300px] max-w-2xl flex-col items-center justify-center py-6 sm:min-h-[470px] sm:py-12">
          <p className="text-center text-4xl font-bold tracking-[-0.05em] text-slate-950 tabular-nums min-[400px]:text-5xl sm:text-6xl desk:text-7xl">
            <QuestionText question={question} />
          </p>

          <form
            className="mt-8 flex w-full flex-col items-center sm:mt-12"
            onSubmit={(event) => {
              event.preventDefault();
              if (feedback) nextQuestion();
              else submitAnswer();
            }}
          >
            <label htmlFor="practice-answer" className="mb-3 text-sm font-semibold text-slate-600">
              Sua resposta
            </label>
            <input
              ref={inputRef}
              id="practice-answer"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              value={answer}
              disabled={feedback !== null}
              aria-invalid={Boolean(answerError)}
              aria-describedby={answerError ? "answer-error" : undefined}
              onChange={(event) => {
                setAnswer(sanitizeAnswer(event.target.value));
                setAnswerError("");
              }}
              className={`h-16 w-56 rounded-2xl border-2 bg-white text-center text-3xl font-bold sm:h-20 sm:text-4xl tabular-nums outline-none transition-all disabled:opacity-100 ${
                feedback === "correct"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                  : feedback === "incorrect"
                    ? "border-red-500 bg-red-50 text-red-700"
                    : answerError
                      ? "border-red-400 text-slate-900"
                      : "border-slate-200 text-slate-900 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              }`}
            />
            <div className="h-8 pt-2">
              {answerError && (
                <p id="answer-error" role="alert" className="text-sm font-semibold text-red-600">
                  {answerError}
                </p>
              )}
            </div>

            {feedback && (
              <div
                role="status"
                className={`mt-2 flex w-full items-center gap-3 rounded-2xl px-4 py-3 sm:gap-4 sm:px-6 sm:py-4 ${
                  feedback === "correct"
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-red-50 text-red-800"
                }`}
              >
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg font-bold text-white ${
                    feedback === "correct" ? "bg-emerald-500" : "bg-red-500"
                  }`}
                >
                  {feedback === "correct" ? "✓" : "×"}
                </span>
                <div>
                  <p className="font-bold">{feedback === "correct" ? "Correto!" : "Incorreto"}</p>
                  {feedback === "incorrect" && (
                    <p className="mt-0.5 text-sm font-medium text-red-700">
                      {describeFullOperation(question)}
                    </p>
                  )}
                </div>
              </div>
            )}

            <button
              ref={actionRef}
              type="submit"
              className="mt-5 w-full rounded-xl bg-indigo-600 px-8 py-4 text-base font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:bg-indigo-700 hover:shadow-xl sm:mt-6 sm:w-auto sm:min-w-56"
            >
              {feedback ? (isLastQuestion ? "Ver resultado" : "Próxima") : "Responder"}
            </button>
            <p className="mt-3 text-xs font-medium text-slate-500 [@media(pointer:coarse)]:hidden">
              Pressione Enter para {feedback ? "avançar" : "confirmar"}
            </p>
          </form>
        </div>
      </section>

      <ConfirmDialog
        open={finishOpen}
        title={isReview ? "Finalizar revisão?" : "Finalizar prática?"}
        description="Você verá o resultado das questões respondidas até agora."
        confirmLabel={isReview ? "Finalizar revisão" : "Finalizar prática"}
        onCancel={() => setFinishOpen(false)}
        onConfirm={finishPractice}
      />
    </main>
  );
}
