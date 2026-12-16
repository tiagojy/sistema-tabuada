import type { QuestionFormat } from "../domain/types";
import { QUESTION_FORMAT_LABELS, QUESTION_FORMATS } from "../domain/v3/questions";
import { ChoiceButton } from "./ChoiceButton";

/** v3 (RF39): "Formato das questões" na Prática e na Revisão. O padrão é Tradicional. */
export function FormatChoices({
  value,
  onChange,
}: {
  value: QuestionFormat;
  onChange: (format: QuestionFormat) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" role="group" aria-label="Formato das questões">
      {QUESTION_FORMATS.map((format) => (
        <ChoiceButton key={format} selected={value === format} onClick={() => onChange(format)}>
          {QUESTION_FORMAT_LABELS[format]}
        </ChoiceButton>
      ))}
    </div>
  );
}
