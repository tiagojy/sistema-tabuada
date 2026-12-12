import type { AchievementIconKey } from "../domain/v2/achievements";

const STROKE = {
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  fill: "none",
};

/** Cada conquista tem um ícone próprio (RF34); a medalha do "Mestre do N" mostra o número N. */
export function AchievementIcon({
  icon,
  badge,
  className = "h-7 w-7",
}: {
  icon: AchievementIconKey;
  badge?: number;
  className?: string;
}) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
      {icon === "flag" && <path d="M5 21V4m0 0h11l-2 4 2 4H5" {...STROKE} />}
      {icon === "flame" && (
        <path d="M12 3c1 3.5 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5Z" {...STROKE} />
      )}
      {icon === "bolt" && <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" {...STROKE} />}
      {icon === "target" && (
        <>
          <circle cx="12" cy="12" r="9" {...STROKE} />
          <circle cx="12" cy="12" r="5" {...STROKE} />
          <circle cx="12" cy="12" r="1.2" {...STROKE} />
        </>
      )}
      {icon === "timer" && (
        <>
          <circle cx="12" cy="13.5" r="7.5" {...STROKE} />
          <path d="M12 9.5v4l2.5 1.5M9.5 3h5" {...STROKE} />
        </>
      )}
      {icon === "medal" && (
        <>
          <path d="m8.5 3 3.5 6 3.5-6" {...STROKE} />
          <circle cx="12" cy="15" r="6" {...STROKE} />
          <text
            x="12"
            y="15"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={badge !== undefined && badge >= 10 ? 7 : 8.5}
            fontWeight="700"
            fill="currentColor"
            stroke="none"
          >
            {badge}
          </text>
        </>
      )}
      {icon === "crown" && <path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8Z" {...STROKE} />}
      {icon === "route" && (
        <>
          <circle cx="6" cy="18" r="2" {...STROKE} />
          <circle cx="18" cy="6" r="2" {...STROKE} />
          <path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6" {...STROKE} />
        </>
      )}
      {icon === "calendar-check" && (
        <>
          <rect x="4" y="5" width="16" height="16" rx="3" {...STROKE} />
          <path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" {...STROKE} />
        </>
      )}
      {icon === "calendar-days" && (
        <>
          <rect x="4" y="5" width="16" height="16" rx="3" {...STROKE} />
          <path d="M4 10h16M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" {...STROKE} />
        </>
      )}
    </svg>
  );
}
