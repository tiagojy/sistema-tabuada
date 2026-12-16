import { ACHIEVEMENTS, isKnownAchievementId as isV2AchievementId } from "../v2/achievements";
import { SPEEDSTER_ACHIEVEMENTS, isSpeedsterId } from "./speedster";

/** RF24: o catálogo da v3 tem 29 conquistas = as 19 da v2 (intactas) + 10 Velocista. */
export const TOTAL_ACHIEVEMENTS = ACHIEVEMENTS.length + SPEEDSTER_ACHIEVEMENTS.length;

/** Qualquer id do catálogo (v2 ou Velocista). */
export function isKnownAchievementId(id: string): boolean {
  return isV2AchievementId(id) || isSpeedsterId(id);
}
