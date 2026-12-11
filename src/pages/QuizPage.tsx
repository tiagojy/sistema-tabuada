import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon } from "../components/icons";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { isCorrectAnswer, sanitizeAnswer, validateAnswer } from "../domain/answer";
import { createQuestions, extendQuestions, getResult } from "../domain/operations";
import type { PracticeConfig, PracticeResult } from "../domain/types";

export function QuizPage({
  config,
  onComplete,
  onRequestExit,
}: {
  config: PracticeConfig;
  onComplete: (result: PracticeResult) => void;
  onRequestExit: () => void;
}) {
  const [questions, setQuestions] = useState(() => createQuestions(config));
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [answerError, setAnswerError] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const [correct, setCorrect] = useState(0);
  const [errors, setErrors] = useState(0);
  const [finishOpen, setFinishOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);

  const question = questions[questionIndex];
  const hasLimit = config.questionCount !== "unlimited";
  const limit = hasLimit ? Number(config.questionCount) : null;
  const answered = correct + errors;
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

    const isCorrect = isCorrectAnswer(question, answer);
    setFeedback(isCorrect ? "correct" : "incorrect");
    setAnswerError("");
    if (isCorrect) setCorrect((current) => current + 1);
    else setErrors((current) => current + 1);
  };

  const nextQuestion = () => {
    if (isLastQuestion) {
      onComplete({ correct, errors, total: correct + errors });
      return;
    }

    if (!hasLimit && questionIndex + 1 >= questions.length) {
      setQuestions((current) => [...current, ...extendQuestions(current, config)]);
    }
    setQuestionIndex((current) => current + 1);
    setAnswer("");
    setFeedback(null);
    setAnswerError("");
  };

  const finishPractice = () => {
    setFinishOpen(false);
    onComplete({ correct, errors, total: answered });
  };

  return (
    <main className="mx-auto w-full max-w-[1080px] px-6 pb-20 pt-10">
      <div className="flex items-center justify-between">
        <button
          onClick={onRequestExit}
          className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-sm font-semibold text-slate-600 transition-colors hover:text-indigo-700"
        >
          <ArrowLeftIcon />
          Sair da prática
        </button>
        <button
          onClick={() => setFinishOpen(true)}
          className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
        >
          Finalizar
        </button>
      </div>

      <section className="mt-7 rounded-3xl border border-slate-200 bg-white px-10 py-8 shadow-[0_10px_40px_rgba(30,41,59,0.05)]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              Modo prática
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              Questão {questionIndex + 1}
              {limit !== null && ` de ${limit}`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-700">
              <span className="mr-2 text-emerald-500">✓</span>
              {correct} {correct === 1 ? "acerto" : "acertos"}
            </div>
            <div className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700">
              <span className="mr-2 text-red-500">×</span>
              {errors} {errors === 1 ? "erro" : "erros"}
            </div>
          </div>
        </div>
        {limit !== null && (
          <div className="mt-7 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${(answered / limit) * 100}%` }}
            />
          </div>
        )}

        <div className="mx-auto flex min-h-[470px] max-w-2xl flex-col items-center justify-center py-12">
          <p className="text-7xl font-bold tracking-[-0.05em] text-slate-950 tabular-nums">
            {question.factor} <span className="text-indigo-500">×</span> {question.multiplier} = ?
          </p>

          <form
            className="mt-12 flex w-full flex-col items-center"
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
              className={`h-20 w-56 rounded-2xl border-2 bg-white text-center text-4xl font-bold tabular-nums outline-none transition-all disabled:opacity-100 ${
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
                className={`mt-2 flex w-full items-center gap-4 rounded-2xl px-6 py-4 ${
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
                      {question.factor} × {question.multiplier} ={" "}
                      {getResult(question)}
                    </p>
                  )}
                </div>
              </div>
            )}

            <button
              ref={actionRef}
              type="submit"
              className="mt-6 min-w-56 rounded-xl bg-indigo-600 px-8 py-4 text-base font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:bg-indigo-700 hover:shadow-xl"
            >
              {feedback ? (isLastQuestion ? "Ver resultado" : "Próxima") : "Responder"}
            </button>
            <p className="mt-3 text-xs font-medium text-slate-500">
              Pressione Enter para {feedback ? "avançar" : "confirmar"}
            </p>
          </form>
        </div>
      </section>

      <ConfirmDialog
        open={finishOpen}
        title="Finalizar prática?"
        description="Você verá o resultado das questões respondidas até agora."
        confirmLabel="Finalizar prática"
        onCancel={() => setFinishOpen(false)}
        onConfirm={finishPractice}
      />
    </main>
  );
}
