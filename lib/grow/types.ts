export const STAT_KEYS = [
  'intelligence',
  'vitality',
  'creativity',
  'social',
  'courage',
  'discipline',
] as const;

export type StatKey = (typeof STAT_KEYS)[number];

export type Stats = Record<StatKey, number>;

export type StatDelta = Partial<Stats>;

export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';

export const STAT_LABELS: Record<StatKey, string> = {
  intelligence: '知性',
  vitality: '体力',
  creativity: '創造性',
  social: '社交性',
  courage: '勇気',
  discipline: '継続力',
};

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'いつもの一歩',
  uncommon: 'いい調子',
  rare: 'レアな一日',
  legendary: '忘れられない一日',
};

/** AI（またはローカル解析）が返す1回分の解析結果。 */
export type AnalysisResult = {
  summary: string;
  xp: number;
  stats: Stats;
  rarity: Rarity;
  memory: string | null;
  titleUnlocked: string | null;
  message: string;
};

export type AnalysisSource = 'ai' | 'local';

export type Activity = {
  id: string;
  createdAt: string;
  dateKey: string;
  text: string;
  summary: string;
  xp: number;
  stats: Stats;
  rarity: Rarity;
  memory: string | null;
  titleUnlocked: string | null;
  message: string;
  source: AnalysisSource;
};

export type Memory = {
  id: string;
  text: string;
  createdAt: string;
  dateKey: string;
  rarity: Rarity;
};

export type Title = {
  id: string;
  name: string;
  unlockedAt: string;
};

export type GrowState = {
  version: 1;
  startedAt: string;
  characterName: string;
  onboarded: boolean;
  level: number;
  totalXp: number;
  levelXp: number;
  stats: Stats;
  currentTitleId: string | null;
  titles: Title[];
  memories: Memory[];
  activities: Activity[];
};

export const MAX_STAT = 100;
export const INITIAL_STAT = 10;
/** 1回の入力で増やせる能力値の合計上限。 */
export const MAX_TOTAL_STAT_GAIN = 40;
/** 1回の入力で1能力に加算できる上限。 */
export const MAX_SINGLE_STAT_GAIN = 15;
export const MAX_XP_PER_ACTIVITY = 60;

export function emptyStats(): Stats {
  return {
    intelligence: 0,
    vitality: 0,
    creativity: 0,
    social: 0,
    courage: 0,
    discipline: 0,
  };
}

export function initialStats(): Stats {
  return {
    intelligence: INITIAL_STAT,
    vitality: INITIAL_STAT,
    creativity: INITIAL_STAT,
    social: INITIAL_STAT,
    courage: INITIAL_STAT,
    discipline: INITIAL_STAT,
  };
}

export function totalStatGain(stats: Stats): number {
  return STAT_KEYS.reduce((sum, key) => sum + Math.max(0, stats[key]), 0);
}
