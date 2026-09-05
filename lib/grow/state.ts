import { ruleIdsFor } from '@/lib/grow/analysis';
import { addXp, applyStats } from '@/lib/grow/leveling';
import {
  STAT_KEYS,
  initialStats,
  type Activity,
  type AnalysisResult,
  type AnalysisSource,
  type GrowState,
  type Memory,
  type StatKey,
  type Title,
} from '@/lib/grow/types';

export const STORAGE_KEY = 'modoru.grow.v1';

export function dateKeyOf(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  if (!year || !month || !day) return dateKey;
  return `${year}/${month}/${day}`;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createInitialState(now = new Date()): GrowState {
  return {
    version: 1,
    startedAt: now.toISOString(),
    characterName: '',
    onboarded: false,
    level: 1,
    totalXp: 0,
    levelXp: 0,
    stats: initialStats(),
    currentTitleId: null,
    titles: [],
    memories: [],
    activities: [],
  };
}

type Milestone = {
  id: string;
  name: string;
  reached: (state: GrowState) => boolean;
};

const STAT_MILESTONES: { key: StatKey; name: string }[] = [
  { key: 'intelligence', name: '知の探究者' },
  { key: 'vitality', name: '鍛え上げた人' },
  { key: 'creativity', name: '発想の泉' },
  { key: 'social', name: '人をつなぐ人' },
  { key: 'courage', name: '恐れを越えた人' },
  { key: 'discipline', name: '積み重ねの人' },
];

const MILESTONES: Milestone[] = [
  {
    id: 'first-step',
    name: '最初の一歩',
    reached: (state) => state.activities.length >= 1,
  },
  {
    id: 'streak-3',
    name: '三日続いた人',
    reached: (state) => streakDays(state) >= 3,
  },
  {
    id: 'streak-7',
    name: '一週間の継続者',
    reached: (state) => streakDays(state) >= 7,
  },
  {
    id: 'records-10',
    name: '記録を残す人',
    reached: (state) => state.activities.length >= 10,
  },
  { id: 'level-5', name: '目覚めた相棒', reached: (state) => state.level >= 5 },
  { id: 'level-10', name: '輝く相棒', reached: (state) => state.level >= 10 },
  ...STAT_MILESTONES.map(({ key, name }) => ({
    id: `stat-${key}-40`,
    name,
    reached: (state: GrowState) => state.stats[key] >= 40,
  })),
];

/** 直近から遡った連続記録日数。 */
export function streakDays(state: GrowState): number {
  const keys = new Set(state.activities.map((activity) => activity.dateKey));
  if (keys.size === 0) return 0;

  const today = new Date();
  const todayKey = dateKeyOf(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  let cursor = new Date(today);
  if (!keys.has(todayKey)) {
    if (!keys.has(dateKeyOf(yesterday))) return 0;
    cursor = yesterday;
  }

  let count = 0;
  while (keys.has(dateKeyOf(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
    if (count > 3650) break;
  }
  return count;
}

/** 直近30日で同じルールIDの行動を記録した回数。 */
export function repeatCountsFor(
  state: GrowState,
  ruleIds: string[],
): Record<string, number> {
  const limit = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const counts: Record<string, number> = {};
  for (const id of ruleIds) counts[id] = 0;

  for (const activity of state.activities) {
    if (new Date(activity.createdAt).getTime() < limit) continue;
    // ルールIDは保存していないため、本文から再判定する。
    const past = ruleIdsFor(activity.text);
    for (const id of ruleIds) {
      if (past.includes(id)) counts[id] += 1;
    }
  }
  return counts;
}

export type ApplyOutcome = {
  state: GrowState;
  activity: Activity;
  before: GrowState;
  levelUps: number;
  newTitles: Title[];
  newMemory: Memory | null;
};

/** 解析結果を状態に反映し、演出に必要な差分を返す。 */
export function applyAnalysis(
  state: GrowState,
  input: string,
  result: AnalysisResult,
  source: AnalysisSource,
  now = new Date(),
): ApplyOutcome {
  const dateKey = dateKeyOf(now);
  const activity: Activity = {
    id: createId(),
    createdAt: now.toISOString(),
    dateKey,
    text: input.trim(),
    summary: result.summary,
    xp: result.xp,
    stats: result.stats,
    rarity: result.rarity,
    memory: result.memory,
    titleUnlocked: result.titleUnlocked,
    message: result.message,
    source,
  };

  const progress = addXp(state.level, state.levelXp, result.xp);
  const newMemory: Memory | null = result.memory
    ? {
        id: createId(),
        text: result.memory,
        createdAt: activity.createdAt,
        dateKey,
        rarity: result.rarity,
      }
    : null;

  let next: GrowState = {
    ...state,
    stats: applyStats(state.stats, result.stats),
    level: progress.level,
    levelXp: progress.levelXp,
    totalXp: state.totalXp + result.xp,
    activities: [activity, ...state.activities].slice(0, 500),
    memories: newMemory
      ? [newMemory, ...state.memories].slice(0, 200)
      : state.memories,
  };

  const newTitles: Title[] = [];
  const owned = new Set(next.titles.map((title) => title.name));

  if (result.titleUnlocked && !owned.has(result.titleUnlocked)) {
    const title: Title = {
      id: createId(),
      name: result.titleUnlocked,
      unlockedAt: activity.createdAt,
    };
    newTitles.push(title);
    owned.add(title.name);
    next = { ...next, titles: [title, ...next.titles] };
  }

  for (const milestone of MILESTONES) {
    if (owned.has(milestone.name)) continue;
    if (!milestone.reached(next)) continue;
    const title: Title = {
      id: milestone.id,
      name: milestone.name,
      unlockedAt: activity.createdAt,
    };
    newTitles.push(title);
    owned.add(title.name);
    next = { ...next, titles: [title, ...next.titles] };
  }

  if (newTitles.length > 0) {
    next = { ...next, currentTitleId: newTitles[0].id };
  }

  return {
    state: next,
    activity,
    before: state,
    levelUps: progress.levelUps,
    newTitles,
    newMemory,
  };
}

export function currentTitleName(state: GrowState): string | null {
  const found = state.titles.find((title) => title.id === state.currentTitleId);
  return found?.name ?? state.titles[0]?.name ?? null;
}

function isStats(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return STAT_KEYS.every((key) => typeof record[key] === 'number');
}

/** localStorageの内容を検証して復元する。壊れていれば初期状態に戻す。 */
export function parseState(raw: string | null): GrowState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    if (record.version !== 1) return null;
    if (!isStats(record.stats)) return null;

    const base = createInitialState();
    return {
      ...base,
      ...(record as Partial<GrowState>),
      version: 1,
      stats: { ...base.stats, ...(record.stats as GrowState['stats']) },
      titles: Array.isArray(record.titles) ? (record.titles as Title[]) : [],
      memories: Array.isArray(record.memories)
        ? (record.memories as Memory[])
        : [],
      activities: Array.isArray(record.activities)
        ? (record.activities as Activity[])
        : [],
    };
  } catch {
    return null;
  }
}

export function loadState(): GrowState | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveState(state: GrowState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 保存できない環境でも操作は継続させる。
  }
}
