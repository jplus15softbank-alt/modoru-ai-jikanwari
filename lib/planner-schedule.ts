import type {
  Priority,
  PlannerSettings,
  SavedItem,
  Task,
} from '@/lib/planner-types';
import { toTime } from '@/lib/planner-utils';

export const DEFAULT_SETTINGS: PlannerSettings = {
  dayStart: 510,
  dayEnd: 1290,
};

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function todayKey() {
  return dateKey(new Date());
}

export function previousPlanKey(planDate: string) {
  const [year, month, day] = planDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() - 1);
  return dateKey(date);
}

export function addDaysKey(planDate: string, amount: number) {
  const [year, month, day] = planDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + amount);
  return dateKey(date);
}

export function nextPlanKey(planDate: string) {
  return addDaysKey(planDate, 1);
}

export function planDateKey(settings: PlannerSettings) {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (settings.dayEnd > 1440 && minutes < settings.dayEnd - 1440) {
    now.setDate(now.getDate() - 1);
  }
  return dateKey(now);
}

export function currentWeekKey() {
  const date = new Date();
  const daysFromMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysFromMonday);
  return dateKey(date);
}

export function roundToFive(total: number) {
  return Math.ceil(total / 5) * 5;
}
export function isPlanningDayGap(total: number, settings: PlannerSettings) {
  return (
    settings.dayEnd > 1440 &&
    total >= settings.dayEnd - 1440 &&
    total < settings.dayStart
  );
}
export function toPlanningMinutes(total: number, settings: PlannerSettings) {
  if (total >= 1440) return total;
  return settings.dayEnd > 1440 && total < settings.dayEnd - 1440
    ? total + 1440
    : total;
}
export function cloneTasks(items: Task[]) {
  return items.map((task) => ({ ...task }));
}
export function hasFixedTimeOverlap(items: Task[]) {
  const fixedTasks = items.filter(
    (task) =>
      task.status === 'todo' &&
      !task.tomorrow &&
      task.fixed &&
      task.fixedStart !== undefined,
  );
  return items.some(
    (task) =>
      task.status === 'todo' &&
      !task.tomorrow &&
      !task.fixed &&
      fixedTasks.some((fixed) => {
        const fixedStart = fixed.fixedStart ?? fixed.start;
        const fixedEnd = fixedStart + fixed.originalDuration;
        return task.start < fixedEnd && task.end > fixedStart;
      }),
  );
}
export function priorityFromLine(line: string): Priority {
  return /最優先|重要|優先度高/.test(line)
    ? 'high'
    : /できれば|余裕があれば|優先度低/.test(line)
      ? 'low'
      : 'medium';
}
export function normalizeClockText(line: string) {
  return line.replace(
    /(\d{1,2})時(?!間)(?:(\d{1,2})分)?/g,
    (_, hours: string, minutes?: string) =>
      `${hours}:${minutes?.padStart(2, '0') ?? '00'}`,
  );
}
export function timingFromLine(line: string, settings: PlannerSettings) {
  const normalized = normalizeClockText(line);
  const rangeMatch = normalized.match(
    /(\d{1,2}):(\d{2})\s*\\?\s*[~〜～ー–—-]\s*(\d{1,2}):(\d{2})/,
  );
  const timeMatch = normalized.match(/(\d{1,2}):(\d{2})/);
  const flexibleIntent = /いつでも|ごろ|頃|の間|までに|柔軟/.test(line);
  const namedWindow = [
    { pattern: /昼ごろ|昼頃/, start: 11 * 60, end: 14 * 60 },
    {
      pattern: /(?:^|\s)朝(?=\s|なら|いつでも|ごろ|頃|$)/,
      start: 7 * 60,
      end: 10 * 60,
    },
    {
      pattern: /(?:^|\s)午前(?=\s|なら|いつでも|ごろ|頃|$)/,
      start: 8 * 60,
      end: 12 * 60,
    },
    {
      pattern: /(?:^|\s)昼(?=\s|なら|いつでも|ごろ|頃|$)/,
      start: 11 * 60,
      end: 14 * 60,
    },
    {
      pattern: /(?:^|\s)午後(?=\s|なら|いつでも|ごろ|頃|$)/,
      start: 12 * 60,
      end: 17 * 60,
    },
    {
      pattern: /(?:^|\s)夕方(?=\s|なら|いつでも|ごろ|頃|$)/,
      start: 16 * 60,
      end: 19 * 60,
    },
    {
      pattern: /(?:^|\s)夜(?=\s|なら|いつでも|ごろ|頃|$)/,
      start: 18 * 60,
      end: 22 * 60,
    },
  ].find(({ pattern }) => pattern.test(line));
  const rangeStart = rangeMatch
    ? Number(rangeMatch[1]) * 60 + Number(rangeMatch[2])
    : undefined;
  const rangeEndRaw = rangeMatch
    ? Number(rangeMatch[3]) * 60 + Number(rangeMatch[4])
    : undefined;
  const explicitFlexible = Boolean(rangeMatch && flexibleIntent);
  const flexible = explicitFlexible || Boolean(namedWindow);
  const windowStartRaw = explicitFlexible ? rangeStart : namedWindow?.start;
  const windowEndRaw = explicitFlexible ? rangeEndRaw : namedWindow?.end;
  const windowStart =
    windowStartRaw === undefined
      ? undefined
      : toPlanningMinutes(windowStartRaw, settings);
  let windowEnd =
    windowEndRaw === undefined
      ? undefined
      : toPlanningMinutes(windowEndRaw, settings);
  if (
    windowStart !== undefined &&
    windowEnd !== undefined &&
    windowEnd <= windowStart
  ) {
    windowEnd += 1440;
  }
  const rawFixedStart = flexible
    ? undefined
    : (rangeStart ??
      (timeMatch
        ? Number(timeMatch[1]) * 60 + Number(timeMatch[2])
        : undefined));
  return {
    normalized,
    rangeStart,
    rangeEndRaw,
    fixedStart:
      rawFixedStart === undefined
        ? undefined
        : toPlanningMinutes(rawFixedStart, settings),
    flexible,
    windowStart,
    windowEnd,
  };
}
export function taskTitleFromLine(line: string, index: number) {
  return (
    normalizeClockText(line)
      .replace(/\d{1,2}:\d{2}\s*\\?\s*[~〜～ー–—-]\s*\d{1,2}:\d{2}/, ' ')
      .replace(/\d{1,2}:\d{2}/, ' ')
      .replace(/\d+(?:\.\d+)?\s*時間/, '')
      .replace(/\d+\s*分/, '')
      .replace(
        /最優先|重要|優先度高|できれば|余裕があれば|優先度低|固定|絶対|柔軟/g,
        '',
      )
      .replace(
        /(?:^|\s)(?:昼ごろ|昼頃|朝|午前|昼|午後|夕方|夜)(?=\s|なら|いつでも|ごろ|頃|$)/g,
        ' ',
      )
      .replace(/ならいつでも|いつでも|ごろ|頃|の間に?|までに/g, '')
      .trim() || `タスク ${index + 1}`
  );
}

export function normalizeSavedItem(item: SavedItem): SavedItem {
  const rangeMatch = item.title.match(
    /(\d{1,2}):(\d{2})\s*\\?\s*[~〜～ー–—-]\s*(\d{1,2}):(\d{2})/,
  );
  if (!rangeMatch) return item;
  const start = Number(rangeMatch[1]) * 60 + Number(rangeMatch[2]);
  const rawEnd = Number(rangeMatch[3]) * 60 + Number(rangeMatch[4]);
  const duration = rawEnd <= start ? rawEnd + 1440 - start : rawEnd - start;
  return {
    ...item,
    title: taskTitleFromLine(item.title, 0),
    duration,
    fixedStart: start,
  };
}

export function buildSchedule(
  items: Task[],
  from: number,
  reason?: string,
  dayStart = DEFAULT_SETTINGS.dayStart,
  dayEnd = DEFAULT_SETTINGS.dayEnd,
) {
  let cursor = Math.max(roundToFive(from), dayStart);
  const inProgressFixed = items.find(
    (item) =>
      item.status === 'todo' &&
      item.fixed &&
      item.fixedStart !== undefined &&
      item.fixedStart < from &&
      item.fixedStart + item.originalDuration > from,
  );
  if (inProgressFixed?.fixedStart !== undefined) {
    cursor = Math.max(
      cursor,
      inProgressFixed.fixedStart + inProgressFixed.originalDuration + 10,
    );
  }
  const fixedFuture = items
    .filter(
      (item) =>
        item.status === 'todo' &&
        item.fixed &&
        item.fixedStart !== undefined &&
        item.fixedStart >= from,
    )
    .sort((a, b) => (a.fixedStart ?? 0) - (b.fixedStart ?? 0));
  const learnedFuture: Task[] = [];
  const learnedOccupied = fixedFuture.map((task) => ({
    start: task.fixedStart ?? task.start,
    end: (task.fixedStart ?? task.start) + task.originalDuration + 10,
  }));
  for (const item of items.filter(
    (task) =>
      task.status === 'todo' &&
      !task.fixed &&
      task.learnedPreferredStart !== undefined &&
      task.learnedPreferredEnd !== undefined,
  )) {
    let preferredStart = item.learnedPreferredStart ?? from;
    if (preferredStart < from) continue;
    for (let index = 0; index <= learnedOccupied.length; index += 1) {
      const overlap = learnedOccupied.find(
        (block) =>
          preferredStart < block.end &&
          preferredStart + item.originalDuration + 10 > block.start,
      );
      if (!overlap) break;
      preferredStart = overlap.end;
    }
    if (
      preferredStart + item.originalDuration >
        (item.learnedPreferredEnd ?? dayEnd) ||
      preferredStart + item.originalDuration > dayEnd
    ) {
      continue;
    }
    learnedFuture.push({ ...item, learnedPreferredStart: preferredStart });
    learnedOccupied.push({
      start: preferredStart,
      end: preferredStart + item.originalDuration + 10,
    });
  }
  const learnedFutureIds = new Set(learnedFuture.map((item) => item.id));
  const blockingFuture = [
    ...fixedFuture.map((task) => ({
      start: task.fixedStart ?? task.start,
      end: (task.fixedStart ?? task.start) + task.originalDuration + 10,
    })),
    ...learnedFuture.map((task) => ({
      start: task.learnedPreferredStart ?? task.start,
      end:
        (task.learnedPreferredStart ?? task.start) + task.originalDuration + 10,
    })),
  ].sort((a, b) => a.start - b.start);
  function advancePastFixedBlocks(value: number) {
    let next = value;
    for (let index = 0; index <= blockingFuture.length; index += 1) {
      const blockingFixed = blockingFuture.find((block) => {
        return block.start <= next && next < block.end;
      });
      if (!blockingFixed) break;
      next = blockingFixed.end;
    }
    return next;
  }
  const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
  const orderedItems = [
    ...items.filter((item) => item.status !== 'todo'),
    ...items
      .filter((item) => item.status === 'todo' && !item.fixed)
      .filter((item) => !learnedFutureIds.has(item.id))
      .sort((a, b) => {
        const deadlineA = a.flexible ? (a.windowEnd ?? dayEnd) : Infinity;
        const deadlineB = b.flexible ? (b.windowEnd ?? dayEnd) : Infinity;
        return (
          deadlineA - deadlineB ||
          priorityRank[a.priority] - priorityRank[b.priority]
        );
      }),
    ...learnedFuture.sort(
      (a, b) =>
        (a.learnedPreferredStart ?? dayEnd) -
        (b.learnedPreferredStart ?? dayEnd),
    ),
    ...items
      .filter((item) => item.status === 'todo' && item.fixed)
      .sort((a, b) => (a.fixedStart ?? 0) - (b.fixedStart ?? 0)),
  ];
  const scheduled = orderedItems.map((item) => {
    if (item.status !== 'todo') return item;
    let duration = item.originalDuration;
    let shortened = false;
    let tomorrow = false;
    if (reason === 'tired' && !item.fixed) {
      duration = Math.max(20, Math.round((duration * 0.75) / 5) * 5);
      shortened = duration < item.originalDuration;
    }
    if (
      item.fixed &&
      item.fixedStart !== undefined &&
      item.fixedStart + duration <= from
    ) {
      return {
        ...item,
        duration,
        start: item.fixedStart,
        end: item.fixedStart + duration,
        shortened: false,
        tomorrow: false,
      };
    }
    if (
      item.fixed &&
      item.fixedStart !== undefined &&
      item.fixedStart + duration > from
    ) {
      const start = item.fixedStart;
      const end = start + duration;
      cursor = Math.max(cursor, end + 10);
      return { ...item, duration, start, end, shortened, tomorrow: false };
    }
    if (learnedFutureIds.has(item.id)) {
      const start = item.learnedPreferredStart ?? cursor;
      const end = start + duration;
      cursor = Math.max(cursor, end + 10);
      return { ...item, duration, start, end, shortened, tomorrow: false };
    }
    if (item.flexible && item.windowStart !== undefined) {
      cursor = Math.max(cursor, item.windowStart);
      if (item.windowEnd !== undefined && cursor + duration > item.windowEnd) {
        tomorrow = true;
      }
    }
    if (!tomorrow) {
      cursor = advancePastFixedBlocks(cursor);
      for (let index = 0; index <= blockingFuture.length; index += 1) {
        const nextFixed = blockingFuture.find((block) => block.start >= cursor);
        if (!nextFixed || cursor + duration + 10 <= nextFixed.start) {
          break;
        }
        const available = nextFixed.start - cursor - 10;
        if (available >= 20 && item.priority !== 'high') {
          duration = available;
          shortened = true;
          break;
        }
        cursor = advancePastFixedBlocks(nextFixed.end);
      }
      if (
        item.flexible &&
        item.windowEnd !== undefined &&
        cursor + duration > item.windowEnd
      ) {
        tomorrow = true;
      }
    }
    if (!tomorrow && cursor + duration > dayEnd) {
      const available = dayEnd - cursor;
      if (available >= 20 && item.priority === 'high') {
        duration = available;
        shortened = true;
      } else tomorrow = true;
    }
    const start = tomorrow ? dayStart : cursor;
    const end = start + duration;
    if (!tomorrow) cursor = end + 10;
    return { ...item, duration, start, end, shortened, tomorrow };
  });
  return scheduled.sort((a, b) =>
    a.tomorrow !== b.tomorrow ? (a.tomorrow ? 1 : -1) : a.start - b.start,
  );
}

export function addReplanReasons(
  before: Task[],
  after: Task[],
  reason?: string,
) {
  return after.map((task) => {
    const previous = before.find((item) => item.id === task.id);
    if (!previous || task.status !== 'todo') {
      return { ...task, changeReason: undefined };
    }
    const changes: string[] = [];
    if (task.duration < previous.duration) {
      changes.push(
        `${task.duration}分に短縮（${reason === 'tired' ? '疲れを考慮' : '固定予定と残り時間を守るため'}）`,
      );
    }
    if (task.tomorrow && !previous.tomorrow) {
      changes.push(
        task.flexible
          ? '希望の時間帯に収まらないため明日へ移動'
          : '今日の残り時間に入りきらないため明日へ移動',
      );
    } else if (!task.fixed && task.start !== previous.start) {
      changes.push(
        task.flexible
          ? `柔軟な時間帯の中で${toTime(task.start)}へ移動`
          : `現在時刻から${toTime(task.start)}へ移動`,
      );
    }
    return {
      ...task,
      changeReason: changes.length > 0 ? changes.join('・') : undefined,
    };
  });
}

export function parseTasks(
  text: string,
  now: number,
  settings: PlannerSettings,
  priorityOverrides: Record<number, Priority> = {},
  durationOverrides: Record<number, number> = {},
): Task[] {
  const planningNow = toPlanningMinutes(now, settings);
  const lines = text
    .split(/\n|、/)
    .map((line) => line.trim())
    .filter(Boolean);
  const parsed = lines.map((line, index) => {
    const timing = timingFromLine(line, settings);
    const durationText = timing.normalized
      .replace(/\d{1,2}:\d{2}\s*\\?\s*[~〜～ー–—-]\s*\d{1,2}:\d{2}/, ' ')
      .replace(/\d{1,2}:\d{2}/, ' ');
    const hoursMatch = durationText.match(/(\d+(?:\.\d+)?)\s*時間/);
    const minutesMatch = durationText.match(/(\d+)\s*分/);
    const rangeDuration =
      !timing.flexible &&
      timing.rangeStart !== undefined &&
      timing.rangeEndRaw !== undefined
        ? timing.rangeEndRaw <= timing.rangeStart
          ? timing.rangeEndRaw + 1440 - timing.rangeStart
          : timing.rangeEndRaw - timing.rangeStart
        : undefined;
    const inferredDuration = hoursMatch
      ? Math.round(Number(hoursMatch[1]) * 60)
      : minutesMatch
        ? Number(minutesMatch[1])
        : (rangeDuration ?? 45);
    const duration = Math.max(
      5,
      Math.min(720, durationOverrides[index] ?? inferredDuration),
    );
    const priority = priorityOverrides[index] ?? priorityFromLine(line);
    const fixedStart = timing.fixedStart;
    const fixed = !timing.flexible && fixedStart !== undefined;
    const title = taskTitleFromLine(line, index);
    const start = fixedStart ?? 0;
    return {
      id: Date.now() + index,
      title,
      duration,
      originalDuration: duration,
      priority,
      fixed,
      flexible: timing.flexible,
      fixedStart,
      windowStart: timing.windowStart,
      windowEnd: timing.windowEnd,
      start,
      end: start + duration,
      status: 'todo' as Task['status'],
    };
  });
  return buildSchedule(
    parsed,
    planningNow,
    undefined,
    settings.dayStart,
    settings.dayEnd,
  ).map((task) => ({
    ...task,
    instanceId: task.instanceId ?? String(task.id),
    originalStart: task.originalStart ?? task.start,
    requestedDuration: task.requestedDuration ?? task.originalDuration,
    rescheduleCount: task.rescheduleCount ?? 0,
    segmentIndex: task.segmentIndex ?? 1,
    segmentCount: task.segmentCount ?? 1,
  }));
}
export function appliesToday(item: SavedItem) {
  return appliesOnDate(item, todayKey());
}

export function appliesOnDate(item: SavedItem, planDate: string) {
  const [year, month, date] = planDate.split('-').map(Number);
  const day = new Date(year, month - 1, date).getDay();
  if (item.recurrence === 'daily') return true;
  if (item.recurrence === 'weekdays') return day >= 1 && day <= 5;
  return item.recurrence === 'custom' && item.recurrenceDays.includes(day);
}
export function savedLine(item: SavedItem) {
  const time = item.fixedStart === null ? '' : `${toTime(item.fixedStart)} `;
  const fixed = item.fixedStart === null ? '' : ' 固定';
  const priority =
    item.priority === 'high'
      ? ' 最優先'
      : item.priority === 'low'
        ? ' できれば'
        : '';
  return `${time}${item.title} ${item.duration}分${fixed}${priority}`;
}
