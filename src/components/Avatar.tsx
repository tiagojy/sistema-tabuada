import { getAvatarHex, getInitial } from "../domain/v2/profile";
import type { AvatarColorId } from "../domain/v2/types";

type Size = "small" | "medium" | "large";

const SIZES: Record<Size, string> = {
  small: "h-9 w-9 text-sm",
  medium: "h-12 w-12 text-lg",
  large: "h-24 w-24 text-4xl",
};

/** RF02: o avatar mostra a inicial do apelido sobre a cor escolhida. */
export function Avatar({
  nickname,
  color,
  size = "medium",
}: {
  nickname: string;
  color: AvatarColorId;
  size?: Size;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-bold text-white shadow-sm ${SIZES[size]}`}
      style={{ backgroundColor: getAvatarHex(color) }}
    >
      {getInitial(nickname)}
    </span>
  );
}
