import type { Question } from "../domain/v3/questions";
import { getResult } from "../domain/operations";

/**
 * v3 (RF40): mostra a conta com o número que falta trocado por "?".
 *  tradicional: A × B = ?    primeiro fator escondido: ? × B = R    segundo: A × ? = R
 */
export function QuestionText({ question }: { question: Question }) {
  const result = getResult(question);
  const hideFirst = question.presentation === "missing-first";
  const hideSecond = question.presentation === "missing-second";
  const hideResult = question.presentation === "traditional";
  const spoken = `${hideFirst ? "número que falta" : question.factor} vezes ${hideSecond ? "número que falta" : question.multiplier} igual a ${hideResult ? "?" : result}`;
  return (
    <span aria-label={spoken}>
      <span aria-hidden="true">
        {hideFirst ? "?" : question.factor} <span className="text-indigo-500">×</span>{" "}
        {hideSecond ? "?" : question.multiplier} = {hideResult ? "?" : result}
      </span>
    </span>
  );
}
