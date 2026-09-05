import { MAX_STAT, STAT_KEYS, type Stats } from '@/lib/grow/types';

/** Lv1→100XP、Lv2→120XP、Lv3→140XP…。 */
export function requiredXpFor(level: number): number {
  return 80 + Math.max(1, level) * 20;
}

export type CharacterStage = 1 | 2 | 3;

export function stageForLevel(level: number): CharacterStage {
  if (level >= 10) return 3;
  if (level >= 5) return 2;
  return 1;
}

export const STAGE_LABELS: Record<CharacterStage, string> = {
  1: 'めばえ',
  2: 'あゆみ',
  3: 'きらめき',
};

export type LevelProgress = {
  level: number;
  levelXp: number;
  levelUps: number;
};

/** 現在のレベル・レベル内XPにXPを加算し、繰り上がりを解決する。 */
export function addXp(
  level: number,
  levelXp: number,
  gainedXp: number,
): LevelProgress {
  let nextLevel = level;
  let nextLevelXp = levelXp + Math.max(0, gainedXp);
  let levelUps = 0;

  while (nextLevelXp >= requiredXpFor(nextLevel)) {
    nextLevelXp -= requiredXpFor(nextLevel);
    nextLevel += 1;
    levelUps += 1;
    if (levelUps > 99) break;
  }

  return { level: nextLevel, levelXp: nextLevelXp, levelUps };
}

/** 能力値に増分を足し、0〜100に収める。 */
export function applyStats(current: Stats, delta: Stats): Stats {
  const next = { ...current };
  for (const key of STAT_KEYS) {
    next[key] = Math.max(0, Math.min(MAX_STAT, current[key] + delta[key]));
  }
  return next;
}
