'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Coffee,
  FastForward,
  Flag,
  Heart,
  Inbox,
  Moon,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Repeat2,
  RotateCcw,
  Settings2,
  Sparkles,
  Star,
  Timer,
  Trash2,
  Undo2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type Priority = 'high' | 'medium' | 'low';
type TaskStatus = 'todo' | 'done' | 'skipped';
type Recurrence = 'none' | 'daily' | 'weekdays' | 'custom';
type Task = {
  id: number;
  title: string;
  duration: number;
  originalDuration: number;
  priority: Priority;
  fixed: boolean;
  flexible?: boolean;
  fixedStart?: number;
  windowStart?: number;
  windowEnd?: number;
  start: number;
  end: number;
  status: TaskStatus;
  shortened?: boolean;
  tomorrow?: boolean;
  changeReason?: string;
};
type WeeklyTask = {
  id: number;
  week_key: string;
  title: string;
  duration: number;
  priority: Priority;
  created_at: string;
};
type SavedItem = {
  id: number;
  title: string;
  duration: number;
  priority: Priority;
  fixedStart: number | null;
  recurrence: Recurrence;
  recurrenceDays: number[];
  favorite: boolean;
  useCount: number;
};
type PlannerSettings = { dayStart: number; dayEnd: number };
type PlannerPayload = {
  items: Array<{
    id: number;
    title: string;
    duration: number;
    priority: Priority;
    fixed_start: number | null;
    recurrence: Recurrence;
    recurrence_days: string;
    favorite: number;
    use_count: number;
  }>;
  settings: { day_start: number; day_end: number };
  daily_plan: {
    plan_date: string;
    tasks_json: string;
    input_text: string;
    updated_at: string;
  } | null;
  previous_plan: {
    plan_date: string;
    tasks_json: string;
    input_text: string;
    updated_at: string;
  } | null;
  weekly_tasks: WeeklyTask[];
};

const DEFAULT_SETTINGS: PlannerSettings = { dayStart: 510, dayEnd: 1290 };
const reasons = [
  { id: 'overslept', label: '寝坊した', note: '今から始め直す', icon: Moon },
  { id: 'overrun', label: '長引いた', note: '遅れを吸収する', icon: Timer },
  { id: 'tired', label: '疲れた', note: '負荷を軽くする', icon: Heart },
  {
    id: 'urgent',
    label: '急用が入った',
    note: '固定予定を守る',
    icon: Briefcase,
  },
  {
    id: 'procrastinated',
    label: 'サボった',
    note: '大丈夫、戻ろう',
    icon: Coffee,
  },
  {
    id: 'other',
    label: 'その他',
    note: '残りだけ整える',
    icon: MoreHorizontal,
  },
] as const;
const weekdays = ['日', '月', '火', '水', '木', '金', '土'];

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function todayKey() {
  return dateKey(new Date());
}

function previousPlanKey(planDate: string) {
  const [year, month, day] = planDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() - 1);
  return dateKey(date);
}

function planDateKey(settings: PlannerSettings) {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (settings.dayEnd > 1440 && minutes < settings.dayEnd - 1440) {
    now.setDate(now.getDate() - 1);
  }
  return dateKey(now);
}

function currentWeekKey() {
  const date = new Date();
  const daysFromMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysFromMonday);
  return dateKey(date);
}

function toTime(total: number) {
  const normalized = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`;
}
function fromTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}
function roundToFive(total: number) {
  return Math.ceil(total / 5) * 5;
}
function toPlanningMinutes(total: number, settings: PlannerSettings) {
  if (total >= 1440) return total;
  return settings.dayEnd > 1440 && total < settings.dayStart
    ? total + 1440
    : total;
}
function cloneTasks(items: Task[]) {
  return items.map((task) => ({ ...task }));
}
function dateLabel() {
  return new Intl.DateTimeFormat('ja-JP', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date());
}
function priorityFromLine(line: string): Priority {
  return /最優先|重要|優先度高/.test(line)
    ? 'high'
    : /できれば|余裕があれば|優先度低/.test(line)
      ? 'low'
      : 'medium';
}
function normalizeClockText(line: string) {
  return line.replace(
    /(\d{1,2})時(?!間)(?:(\d{1,2})分)?/g,
    (_, hours: string, minutes?: string) =>
      `${hours}:${minutes?.padStart(2, '0') ?? '00'}`,
  );
}
function timingFromLine(line: string, settings: PlannerSettings) {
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
function taskTitleFromLine(line: string, index: number) {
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

function normalizeSavedItem(item: SavedItem): SavedItem {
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

function buildSchedule(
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
  const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
  const orderedItems = [
    ...items.filter((item) => item.status !== 'todo'),
    ...items
      .filter((item) => item.status === 'todo' && !item.fixed)
      .sort((a, b) => {
        const deadlineA = a.flexible ? (a.windowEnd ?? dayEnd) : Infinity;
        const deadlineB = b.flexible ? (b.windowEnd ?? dayEnd) : Infinity;
        return (
          deadlineA - deadlineB ||
          priorityRank[a.priority] - priorityRank[b.priority]
        );
      }),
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
      item.fixedStart + duration > from
    ) {
      const start = item.fixedStart;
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
      const nextFixed = fixedFuture.find(
        (fixed) => (fixed.fixedStart ?? 0) > cursor,
      );
      if (nextFixed && cursor + duration > (nextFixed.fixedStart ?? dayEnd)) {
        const available = (nextFixed.fixedStart ?? dayEnd) - cursor - 10;
        if (available >= 20 && item.priority !== 'high') {
          duration = available;
          shortened = true;
        } else {
          cursor = (nextFixed.fixedStart ?? cursor) + nextFixed.duration + 10;
        }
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

function addReplanReasons(before: Task[], after: Task[], reason?: string) {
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

function parseTasks(
  text: string,
  now: number,
  settings: PlannerSettings,
  priorityOverrides: Record<number, Priority> = {},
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
    const duration = hoursMatch
      ? Math.round(Number(hoursMatch[1]) * 60)
      : minutesMatch
        ? Number(minutesMatch[1])
        : (rangeDuration ?? 45);
    const priority = priorityOverrides[index] ?? priorityFromLine(line);
    const fixedStart = timing.fixedStart;
    const fixed = !timing.flexible && fixedStart !== undefined;
    const title = taskTitleFromLine(line, index);
    const alreadyCompleted =
      fixedStart !== undefined && fixedStart + duration <= planningNow;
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
      status: (alreadyCompleted ? 'done' : 'todo') as TaskStatus,
    };
  });
  return buildSchedule(
    parsed,
    planningNow,
    undefined,
    settings.dayStart,
    settings.dayEnd,
  );
}
function appliesToday(item: SavedItem) {
  const day = new Date().getDay();
  if (item.recurrence === 'daily') return true;
  if (item.recurrence === 'weekdays') return day >= 1 && day <= 5;
  return item.recurrence === 'custom' && item.recurrenceDays.includes(day);
}
function savedLine(item: SavedItem) {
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

function TaskCard({
  task,
  active = false,
  favorite = false,
  onEdit,
  onFavorite,
  onOpenNow,
}: {
  task: Task;
  active?: boolean;
  favorite?: boolean;
  onEdit: () => void;
  onFavorite: () => void;
  onOpenNow?: () => void;
}) {
  const priorityLabel =
    task.priority === 'high'
      ? '大事'
      : task.priority === 'low'
        ? '余裕があれば'
        : '通常';
  return (
    <article
      className={cn(
        'group relative grid min-w-0 max-w-full grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-2xl border border-ink/8 bg-white px-3 py-3.5 transition-all sm:grid-cols-[74px_minmax(0,1fr)_auto] sm:gap-3 sm:px-4',
        active &&
          'border-coral/35 bg-coral-soft shadow-[0_12px_34px_rgba(238,111,87,0.12)]',
        task.status !== 'todo' && 'opacity-55',
        onOpenNow && 'cursor-pointer hover:border-coral/55 hover:shadow-md',
      )}
    >
      {onOpenNow && (
        <button
          aria-label={`${task.title}をNOW画面で開く`}
          onClick={onOpenNow}
          className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2"
        />
      )}
      <div className="pointer-events-none relative z-20 font-mono text-[12px] leading-tight text-ink/55 sm:text-[13px]">
        <strong className="block text-[14px] font-semibold text-ink sm:text-[15px]">
          {task.tomorrow ? '明日' : toTime(task.start)}
        </strong>
        <span>{task.tomorrow ? toTime(task.start) : toTime(task.end)}</span>
      </div>
      <div className="pointer-events-none relative z-20 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3
            className={cn(
              'truncate text-[14px] font-semibold sm:text-[15px]',
              task.status === 'done' && 'line-through',
            )}
          >
            {task.title}
          </h3>
          {task.fixed && (
            <Badge
              variant="outline"
              className="h-5 border-ink/10 bg-paper text-[10px] text-ink/60"
            >
              固定
            </Badge>
          )}
          {task.flexible && (
            <Badge
              variant="outline"
              className="h-5 border-mint/25 bg-mint-soft text-[10px] text-mint-dark"
            >
              柔軟{' '}
              {task.windowStart !== undefined && task.windowEnd !== undefined
                ? `${toTime(task.windowStart)}〜${toTime(task.windowEnd)}`
                : ''}
            </Badge>
          )}
          {onOpenNow && (
            <Badge className="h-5 bg-coral text-[9px] text-white">NOW</Badge>
          )}
          {task.shortened && (
            <Badge className="h-5 bg-sun/20 text-[10px] text-ink">短縮</Badge>
          )}
        </div>
        <p className="mt-1 flex items-center gap-2 text-xs text-ink/45">
          <span>{task.duration}分</span>
          <span className="size-0.5 rounded-full bg-ink/30" />
          <span>{priorityLabel}</span>
        </p>
      </div>
      <div className="pointer-events-none relative z-20 flex items-center gap-0.5">
        <button
          aria-label="所要時間を編集"
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          className="pointer-events-auto grid size-7 place-items-center rounded-full text-ink/28 transition hover:bg-ink/5 hover:text-ink"
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          aria-label={favorite ? '定番から外す' : '定番に保存'}
          onClick={(event) => {
            event.stopPropagation();
            onFavorite();
          }}
          className={cn(
            'pointer-events-auto grid size-7 place-items-center rounded-full transition hover:bg-sun/15',
            favorite ? 'text-sun-dark' : 'text-ink/25 hover:text-sun-dark',
          )}
        >
          <Star className={cn('size-3.5', favorite && 'fill-current')} />
        </button>
        <div
          className={cn(
            'ml-1 grid size-8 place-items-center rounded-full border',
            task.status === 'done'
              ? 'border-mint bg-mint text-white'
              : active
                ? 'border-coral bg-coral text-white'
                : 'border-ink/10 text-ink/30',
          )}
        >
          {task.status === 'done' ? (
            <Check className="size-4" />
          ) : active ? (
            <Play className="ml-0.5 size-3.5 fill-current" />
          ) : (
            <ChevronRight className="size-4" />
          )}
        </div>
      </div>
    </article>
  );
}

export default function Home() {
  const scheduleRef = useRef<HTMLElement>(null);
  const planDateRef = useRef(todayKey());
  const settingsRef = useRef(DEFAULT_SETTINGS);
  const [input, setInput] = useState('');
  const [priorityChoices, setPriorityChoices] = useState<
    Record<string, Priority>
  >({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [carryoverTasks, setCarryoverTasks] = useState<Task[]>([]);
  const [isPlanLoaded, setIsPlanLoaded] = useState(false);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [weeklyTasks, setWeeklyTasks] = useState<WeeklyTask[]>([]);
  const [settings, setSettings] = useState<PlannerSettings>(DEFAULT_SETTINGS);
  const [view, setView] = useState<'plan' | 'now'>('plan');
  const [minutesNow, setMinutesNow] = useState(() => {
    const date = new Date();
    return date.getHours() * 60 + date.getMinutes();
  });
  const [isReplanOpen, setIsReplanOpen] = useState(false);
  const [isRoutineOpen, setIsRoutineOpen] = useState(false);
  const [isWeeklyOpen, setIsWeeklyOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editDuration, setEditDuration] = useState('45');
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [notice, setNotice] = useState('無理のないペースで組んでいます');
  const [undoSnapshot, setUndoSnapshot] = useState<Task[] | null>(null);
  const [undoLabel, setUndoLabel] = useState('直前の操作を取り消せます');
  const [routineTitle, setRoutineTitle] = useState('');
  const [routineTime, setRoutineTime] = useState('07:30');
  const [routineDuration, setRoutineDuration] = useState('30');
  const [routineRecurrence, setRoutineRecurrence] =
    useState<Recurrence>('daily');
  const [routineDays, setRoutineDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [weeklyTitle, setWeeklyTitle] = useState('');
  const [weeklyDuration, setWeeklyDuration] = useState('45');
  const [weeklyPriority, setWeeklyPriority] = useState<Priority>('medium');
  const [settingsStart, setSettingsStart] = useState(
    toTime(DEFAULT_SETTINGS.dayStart),
  );
  const [settingsEnd, setSettingsEnd] = useState(
    toTime(DEFAULT_SETTINGS.dayEnd),
  );
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsSaveMessage, setSettingsSaveMessage] = useState('');

  async function loadPlanner({ restorePlan = true } = {}) {
    try {
      const response = await fetch(
        `/api/planner?date=${encodeURIComponent(planDateRef.current)}&previousDate=${encodeURIComponent(previousPlanKey(planDateRef.current))}&weekKey=${encodeURIComponent(currentWeekKey())}`,
        { cache: 'no-store' },
      );
      if (!response.ok) return;
      const data = (await response.json()) as PlannerPayload;
      setSavedItems(
        data.items.map((item) =>
          normalizeSavedItem({
            id: item.id,
            title: item.title,
            duration: item.duration,
            priority: item.priority,
            fixedStart: item.fixed_start,
            recurrence: item.recurrence,
            recurrenceDays: JSON.parse(item.recurrence_days || '[]'),
            favorite: Boolean(item.favorite),
            useCount: item.use_count,
          }),
        ),
      );
      setWeeklyTasks(data.weekly_tasks ?? []);
      const nextSettings = {
        dayStart: data.settings.day_start,
        dayEnd: data.settings.day_end,
      };
      setSettings(nextSettings);
      settingsRef.current = nextSettings;
      setSettingsStart(toTime(nextSettings.dayStart));
      setSettingsEnd(toTime(nextSettings.dayEnd));
      if (restorePlan) {
        const resolvedPlanDate = planDateKey(nextSettings);
        if (resolvedPlanDate !== planDateRef.current) {
          planDateRef.current = resolvedPlanDate;
          await loadPlanner();
          return;
        }
        const restoredTasks = data.daily_plan
          ? (JSON.parse(data.daily_plan.tasks_json) as unknown)
          : [];
        const validTasks = Array.isArray(restoredTasks)
          ? (restoredTasks as Task[])
          : [];
        const previousTasks = data.previous_plan
          ? (JSON.parse(data.previous_plan.tasks_json) as unknown)
          : [];
        const unfinishedPreviousTasks = Array.isArray(previousTasks)
          ? (previousTasks as Task[]).filter(
              (task) => task.status === 'todo' || task.tomorrow,
            )
          : [];
        setTasks(validTasks);
        setCarryoverTasks(
          validTasks.length === 0 ? unfinishedPreviousTasks : [],
        );
        setInput(data.daily_plan?.input_text ?? '');
        setUndoSnapshot(null);
        setView('plan');
        setNotice(
          validTasks.length > 0
            ? '保存していた今日の時間割を復元しました'
            : '今日やることを書いて、時間割をつくりましょう',
        );
      }
    } catch {
      /* 保存なしでも時間割は利用可能 */
    } finally {
      if (restorePlan) setIsPlanLoaded(true);
    }
  }
  async function postPlanner(body: Record<string, unknown>) {
    const response = await fetch('/api/planner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error('save failed');
    await loadPlanner({ restorePlan: false });
  }
  function saveTodayPlan(nextTasks: Task[], nextInput = input) {
    void fetch('/api/planner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_plan',
        date: planDateRef.current,
        tasks: nextTasks,
        inputText: nextInput,
      }),
    })
      .then((response) => {
        if (!response.ok) throw new Error('save failed');
      })
      .catch(() =>
        setNotice(
          '時間割を保存できませんでした。通信を確認してもう一度操作してください',
        ),
      );
  }
  useEffect(() => {
    const update = () => {
      const date = new Date();
      setMinutesNow(date.getHours() * 60 + date.getMinutes());
      const nextPlanDate = planDateKey(settingsRef.current);
      if (nextPlanDate !== planDateRef.current) {
        planDateRef.current = nextPlanDate;
        setIsPlanLoaded(false);
        void loadPlanner();
      }
    };
    const initialLoad = window.setTimeout(() => void loadPlanner(), 0);
    const timer = window.setInterval(update, 60_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, []);

  const remaining = tasks.filter(
    (task) => task.status === 'todo' && !task.tomorrow,
  );
  const planningNow = toPlanningMinutes(minutesNow, settings);
  const currentTask = useMemo(
    () =>
      remaining.find(
        (task) => planningNow >= task.start && planningNow < task.end,
      ),
    [remaining, planningNow],
  );
  const activeTask = useMemo(
    () => currentTask ?? remaining[0],
    [currentTask, remaining],
  );
  const draftTasks = useMemo(
    () =>
      input
        .split(/\n|、/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, index) => {
          const title = taskTitleFromLine(line, index);
          const timing = timingFromLine(line, settings);
          return {
            index,
            title,
            priority: priorityChoices[title] ?? priorityFromLine(line),
            timingLabel:
              timing.fixedStart !== undefined
                ? `固定 ${toTime(timing.fixedStart)}`
                : timing.flexible &&
                    timing.windowStart !== undefined &&
                    timing.windowEnd !== undefined
                  ? `柔軟 ${toTime(timing.windowStart)}〜${toTime(timing.windowEnd)}`
                  : 'おまかせ',
          };
        }),
    [input, priorityChoices, settings],
  );
  const completed = tasks.filter((task) => task.status === 'done').length;
  const progress = tasks.length
    ? Math.round((completed / tasks.length) * 100)
    : 0;
  const replanChanges = tasks.filter((task) => task.changeReason);
  const recurringItems = savedItems.filter(
    (item) => item.recurrence !== 'none',
  );
  const quickItems = savedItems
    .filter((item) => item.favorite || item.recurrence === 'none')
    .filter(
      (item, index, items) =>
        items.findIndex((candidate) => candidate.title === item.title) ===
        index,
    )
    .slice(0, 8);

  function remember(label: string) {
    setUndoSnapshot(cloneTasks(tasks));
    setUndoLabel(label);
  }
  function undo() {
    if (!undoSnapshot) return;
    const restored = cloneTasks(undoSnapshot);
    setTasks(restored);
    saveTodayPlan(restored);
    setUndoSnapshot(null);
    setNotice('直前の操作を取り消して、元の時間割に戻しました');
  }
  function appendSaved(item: SavedItem) {
    setInput((current) =>
      current.trim()
        ? `${current.trim()}\n${savedLine(item)}`
        : savedLine(item),
    );
    setNotice(`「${item.title}」を入力欄に追加しました`);
  }
  function carryOverYesterday() {
    const lines = carryoverTasks
      .map((task) => `${task.title} ${task.originalDuration}分`)
      .join('\n');
    setInput((current) => [current.trim(), lines].filter(Boolean).join('\n'));
    setPriorityChoices((current) => ({
      ...current,
      ...Object.fromEntries(
        carryoverTasks.map((task) => [task.title, task.priority]),
      ),
    }));
    setNotice(
      `昨日の未完了${carryoverTasks.length}件を、今日やることに追加しました`,
    );
    setCarryoverTasks([]);
  }
  function deleteSavedItem(item: SavedItem) {
    setSavedItems((current) =>
      current.filter((savedItem) => savedItem.id !== item.id),
    );
    setNotice(`「${item.title}」をよく使う予定から削除しました`);
    void fetch('/api/planner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_item', id: item.id }),
    })
      .then((response) => {
        if (!response.ok) throw new Error('delete failed');
      })
      .catch(() => {
        setSavedItems((current) =>
          current.some((savedItem) => savedItem.id === item.id)
            ? current
            : [...current, item],
        );
        setNotice('削除できませんでした。予定を元に戻しました');
      });
  }
  function deleteWeeklyTask(item: WeeklyTask, movedToToday = false) {
    setWeeklyTasks((current) =>
      current.filter((weeklyTask) => weeklyTask.id !== item.id),
    );
    void fetch('/api/planner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete_weekly_task',
        id: item.id,
        weekKey: currentWeekKey(),
      }),
    })
      .then((response) => {
        if (!response.ok) throw new Error('delete failed');
      })
      .catch(() => {
        setWeeklyTasks((current) =>
          current.some((weeklyTask) => weeklyTask.id === item.id)
            ? current
            : [item, ...current],
        );
        setNotice(
          movedToToday
            ? '今日には追加しましたが、今週箱から削除できませんでした'
            : '削除できなかったため、今週箱に戻しました',
        );
      });
  }
  function moveWeeklyTaskToToday(item: WeeklyTask) {
    const line = `${item.title} ${item.duration}分`;
    setInput((current) => [current.trim(), line].filter(Boolean).join('\n'));
    setPriorityChoices((current) => ({
      ...current,
      [item.title]: item.priority,
    }));
    deleteWeeklyTask(item, true);
    setNotice(`「${item.title}」を今日やることに移しました`);
    setIsWeeklyOpen(false);
  }
  function saveWeeklyTask() {
    const title = weeklyTitle.trim();
    if (!title) return;
    void postPlanner({
      action: 'save_weekly_task',
      weekKey: currentWeekKey(),
      title,
      duration: Math.max(5, Number(weeklyDuration) || 45),
      priority: weeklyPriority,
    })
      .then(() => {
        setWeeklyTitle('');
        setWeeklyDuration('45');
        setWeeklyPriority('medium');
        setNotice(`「${title}」を今週やること箱に保存しました`);
      })
      .catch(() => setNotice('今週箱に保存できませんでした'));
  }
  function openNow() {
    setView('now');
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0);
  }
  function returnToSchedule() {
    setView('plan');
    window.setTimeout(
      () =>
        scheduleRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        }),
      0,
    );
  }
  function generatePlan() {
    const routines = savedItems
      .filter(appliesToday)
      .filter((item) => !input.includes(item.title));
    const combined = [input.trim(), ...routines.map(savedLine)]
      .filter(Boolean)
      .join('\n');
    const overrides = Object.fromEntries(
      draftTasks.map((draft) => [draft.index, draft.priority]),
    ) as Record<number, Priority>;
    const next = parseTasks(combined, planningNow, settings, overrides);
    if (!next.length) return;
    const completedPastPlans = next.filter(
      (task) => task.status === 'done',
    ).length;
    setTasks(next);
    saveTodayPlan(next, input.trim());
    returnToSchedule();
    setUndoSnapshot(null);
    setNotice(
      completedPastPlans > 0
        ? `過去の固定予定${completedPastPlans}件は完了として、残りを組みました`
        : `${next.length}件を、休憩をはさみながら組みました`,
    );
    void postPlanner({
      action: 'save_items',
      items: next.map((task) => ({
        title: task.title,
        duration: task.originalDuration,
        priority: task.priority,
        fixedStart: task.fixedStart ?? null,
      })),
    }).catch(() => undefined);
  }
  function completeCurrent() {
    if (!activeTask) return;
    remember(`「${activeTask.title}」の完了を取り消せます`);
    const next = tasks.map((task) =>
      task.id === activeTask.id
        ? { ...task, status: 'done' as TaskStatus }
        : task,
    );
    setTasks(next);
    saveTodayPlan(next);
    setNotice('完了、おつかれさま。間違いなら下のボタンで戻せます');
  }
  function extendCurrent() {
    if (!activeTask) return;
    remember(`「${activeTask.title}」の15分延長を取り消せます`);
    const next = buildSchedule(
      tasks.map((task) =>
        task.id === activeTask.id
          ? {
              ...task,
              duration: task.duration + 15,
              originalDuration: task.originalDuration + 15,
              end: task.end + 15,
            }
          : task,
      ),
      planningNow,
      undefined,
      settings.dayStart,
      settings.dayEnd,
    );
    setTasks(next);
    saveTodayPlan(next);
    setNotice('15分延長しました。間違いなら下のボタンで戻せます');
  }
  function skipCurrent() {
    if (!activeTask) return;
    remember(`「${activeTask.title}」のスキップを取り消せます`);
    const next = buildSchedule(
      tasks.map((task) =>
        task.id === activeTask.id
          ? { ...task, status: 'skipped' as TaskStatus }
          : task,
      ),
      planningNow,
      undefined,
      settings.dayStart,
      settings.dayEnd,
    );
    setTasks(next);
    saveTodayPlan(next);
    setNotice('スキップしました。間違いなら下のボタンで戻せます');
  }
  function applyReplan() {
    remember('時間割の組み直しを取り消せます');
    const next = addReplanReasons(
      tasks,
      buildSchedule(
        tasks,
        planningNow,
        selectedReason ?? undefined,
        settings.dayStart,
        settings.dayEnd,
      ),
      selectedReason ?? undefined,
    );
    const changedCount = next.filter((task) => task.changeReason).length;
    setTasks(next);
    saveTodayPlan(next);
    setNotice(
      changedCount > 0
        ? `${changedCount}件を変更しました。理由も下に表示しています`
        : '予定を確認しました。大きな変更は必要ありませんでした',
    );
    setIsReplanOpen(false);
    setSelectedReason(null);
    returnToSchedule();
  }
  function openEdit(task: Task) {
    setEditingTask(task);
    setEditDuration(String(task.originalDuration));
  }
  function saveDuration() {
    if (!editingTask) return;
    const duration = Math.max(
      5,
      Math.min(720, Number(editDuration) || editingTask.originalDuration),
    );
    remember(`「${editingTask.title}」の時間変更を取り消せます`);
    const next = buildSchedule(
      tasks.map((task) =>
        task.id === editingTask.id
          ? {
              ...task,
              duration,
              originalDuration: duration,
              end: task.start + duration,
            }
          : task,
      ),
      planningNow,
      undefined,
      settings.dayStart,
      settings.dayEnd,
    );
    setTasks(next);
    saveTodayPlan(next);
    setNotice(
      `「${editingTask.title}」を${duration}分にして、後ろを調整しました`,
    );
    void postPlanner({
      action: 'save_item',
      title: editingTask.title,
      duration,
      priority: editingTask.priority,
      fixedStart: editingTask.fixedStart ?? null,
      recurrence: 'none',
      recurrenceDays: [],
      favorite:
        savedItems.find((item) => item.title === editingTask.title)?.favorite ??
        false,
    }).catch(() => undefined);
    setEditingTask(null);
  }
  function toggleFavorite(task: Task) {
    const saved = savedItems.find((item) => item.title === task.title);
    const favorite = !saved?.favorite;
    const body = saved
      ? { action: 'toggle_favorite', id: saved.id, favorite }
      : {
          action: 'save_item',
          title: task.title,
          duration: task.originalDuration,
          priority: task.priority,
          fixedStart: task.fixedStart ?? null,
          recurrence: 'none',
          recurrenceDays: [],
          favorite: true,
        };
    void postPlanner(body)
      .then(() =>
        setNotice(
          favorite
            ? `「${task.title}」を定番に保存しました`
            : `「${task.title}」を定番から外しました`,
        ),
      )
      .catch(() => setNotice('保存できませんでした。時間割はそのまま使えます'));
  }
  function saveRoutine() {
    if (!routineTitle.trim()) return;
    void postPlanner({
      action: 'save_item',
      title: routineTitle.trim(),
      duration: Math.max(5, Number(routineDuration) || 30),
      priority: 'medium',
      fixedStart: fromTime(routineTime),
      recurrence: routineRecurrence,
      recurrenceDays: routineRecurrence === 'custom' ? routineDays : [],
      favorite: true,
    })
      .then(() => {
        setNotice(`「${routineTitle.trim()}」を繰り返し予定に保存しました`);
        setRoutineTitle('');
      })
      .catch(() => setNotice('保存できませんでした。もう一度お試しください'));
  }
  async function saveSettings() {
    const dayStart = fromTime(settingsStart);
    const rawDayEnd = fromTime(settingsEnd);
    const dayEnd = rawDayEnd <= dayStart ? rawDayEnd + 1440 : rawDayEnd;
    if (dayEnd < dayStart + 30) {
      setSettingsSaveMessage(
        '終了時刻は、開始時刻より30分以上あとにしてください',
      );
      return;
    }
    setIsSavingSettings(true);
    setSettingsSaveMessage('');
    try {
      await postPlanner({ action: 'save_settings', dayStart, dayEnd });
      setSettings({ dayStart, dayEnd });
      settingsRef.current = { dayStart, dayEnd };
      setSettingsSaveMessage(
        `保存しました：${toTime(dayStart)}〜${toTime(dayEnd)}${dayEnd > 1440 ? '（翌日）' : ''}`,
      );
      setNotice(
        `一日の活動時間を${toTime(dayStart)}〜${toTime(dayEnd)}に保存しました`,
      );
    } catch {
      setSettingsSaveMessage(
        '保存できませんでした。通信を確認して、もう一度お試しください',
      );
    } finally {
      setIsSavingSettings(false);
    }
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-paper text-ink">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <header className="sticky top-0 z-40 border-b border-ink/7 bg-paper/88 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1180px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-[13px] bg-ink text-paper shadow-sm">
              <RotateCcw className="size-[17px]" />
            </div>
            <div>
              <p className="text-[17px] font-bold leading-none tracking-[-0.03em]">
                もどる
              </p>
              <p className="mt-1 text-[9px] font-semibold tracking-[0.16em] text-ink/38">
                AI TIME PLANNER
              </p>
            </div>
          </div>
          <nav
            className="flex items-center rounded-full border border-ink/8 bg-white/75 p-1"
            aria-label="画面切り替え"
          >
            <button
              onClick={returnToSchedule}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                view === 'plan'
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-ink/50 hover:text-ink',
              )}
            >
              今日
            </button>
            <button
              onClick={openNow}
              disabled={!activeTask}
              className={cn(
                'flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                view === 'now'
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-ink/50 hover:text-ink',
                !activeTask && 'cursor-not-allowed opacity-35',
              )}
            >
              <span
                className={cn(
                  'size-1.5 rounded-full bg-coral',
                  view === 'now' && 'animate-pulse bg-mint',
                )}
              />{' '}
              NOW
            </button>
          </nav>
          <Button
            variant="outline"
            onClick={() => setIsReplanOpen(true)}
            disabled={tasks.length === 0}
            className="h-9 rounded-full border-coral/25 bg-coral-soft px-3 text-xs font-bold text-coral hover:bg-coral/15 sm:px-4"
          >
            <RotateCcw />
            <span className="hidden sm:inline">予定、崩れた？</span>
            <span className="sm:hidden">組み直す</span>
          </Button>
        </div>
      </header>

      {view === 'plan' ? (
        <div className="mx-auto grid max-w-[1180px] gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[0.86fr_1.14fr] lg:px-8 lg:py-10">
          <section className="lg:sticky lg:top-[108px] lg:self-start">
            <Badge className="mb-4 h-6 border border-mint/25 bg-mint-soft px-2.5 text-mint-dark">
              <Sparkles className="size-3" /> 今日を、今から整える
            </Badge>
            <h1 className="max-w-md text-[clamp(2rem,4.4vw,3.65rem)] font-bold leading-[1.06] tracking-[-0.055em]">
              完璧じゃなくていい。
              <br />
              <span className="text-coral">戻れればいい。</span>
            </h1>
            <p className="mt-4 max-w-lg text-[14px] leading-7 text-ink/56 sm:text-[15px]">
              やることを書いたら、予定ごとに優先順位をタップするだけ。固定予定を守り、今日の残り時間にちょうどよく並べます。
            </p>
            <div className="mt-7 rounded-[24px] border border-ink/8 bg-white/88 p-3 shadow-[0_24px_70px_rgba(27,39,45,0.08)] backdrop-blur sm:p-4">
              <label
                htmlFor="tasks"
                className="mb-2.5 flex items-center justify-between px-1 text-xs font-bold"
              >
                <span className="flex items-center gap-2">
                  <Flag className="size-3.5 text-coral" />
                  今日やること
                </span>
                <span className="font-normal text-ink/35">自然な言葉でOK</span>
              </label>
              <Textarea
                id="tasks"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                className="min-h-[156px] resize-none rounded-[17px] border-ink/8 bg-paper/75 px-4 py-3.5 text-[14px] leading-7 shadow-inner shadow-ink/[0.02] focus-visible:border-mint/60 focus-visible:ring-mint/10"
                placeholder={`例：
企画書のたたき台 80分
ランチ 絶対12時 60分
読書 昼ごろならいつでも 30分`}
              />
              {carryoverTasks.length > 0 && (
                <div className="mt-3 rounded-2xl border border-sun/30 bg-sun/10 p-3">
                  <p className="text-[11px] font-bold text-ink/70">
                    昨日の未完了が{carryoverTasks.length}件あります
                  </p>
                  <p className="mt-1 text-[10px] leading-4 text-ink/42">
                    必要な分だけ、今日の予定として組み直せます。
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      onClick={carryOverYesterday}
                      className="rounded-full bg-ink px-3 py-1.5 text-[10px] font-bold text-white transition hover:bg-ink/85"
                    >
                      今日に持ってくる
                    </button>
                    <button
                      onClick={() => setCarryoverTasks([])}
                      className="rounded-full px-3 py-1.5 text-[10px] font-semibold text-ink/42 transition hover:bg-white hover:text-ink"
                    >
                      今回は入れない
                    </button>
                  </div>
                </div>
              )}
              {draftTasks.length > 0 && (
                <div className="mt-3 rounded-2xl border border-ink/7 bg-paper/60 p-2.5">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <p className="text-[10px] font-bold text-ink/58">
                      予定ごとに優先順位を選ぶ
                    </p>
                    <p className="text-[9px] text-ink/32">タップで変更</p>
                  </div>
                  <div className="max-h-[210px] space-y-1.5 overflow-y-auto pr-0.5">
                    {draftTasks.map((draft) => (
                      <div
                        key={`${draft.index}-${draft.title}`}
                        className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-2"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11px] font-semibold text-ink/68">
                            {draft.title}
                          </span>
                          <span
                            className={cn(
                              'mt-0.5 block text-[9px] font-semibold',
                              draft.timingLabel.startsWith('固定')
                                ? 'text-coral'
                                : draft.timingLabel.startsWith('柔軟')
                                  ? 'text-mint-dark'
                                  : 'text-ink/30',
                            )}
                          >
                            {draft.timingLabel}
                          </span>
                        </span>
                        <div
                          className="flex shrink-0 rounded-lg bg-paper p-0.5"
                          aria-label={`${draft.title}の優先順位`}
                        >
                          {(
                            [
                              { value: 'high', label: '大事' },
                              { value: 'medium', label: '通常' },
                              { value: 'low', label: 'あとで' },
                            ] as const
                          ).map((choice) => (
                            <button
                              key={choice.value}
                              onClick={() =>
                                setPriorityChoices((current) => ({
                                  ...current,
                                  [draft.title]: choice.value,
                                }))
                              }
                              aria-pressed={draft.priority === choice.value}
                              className={cn(
                                'rounded-md px-2 py-1 text-[9px] font-bold transition sm:px-2.5',
                                draft.priority === choice.value
                                  ? choice.value === 'high'
                                    ? 'bg-coral text-white shadow-sm'
                                    : choice.value === 'low'
                                      ? 'bg-sun/35 text-ink shadow-sm'
                                      : 'bg-ink text-white shadow-sm'
                                  : 'text-ink/35 hover:text-ink',
                              )}
                            >
                              {choice.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {quickItems.length > 0 && (
                <div className="mt-3">
                  <p className="mb-2 text-[10px] font-bold text-ink/38">
                    よく使う予定
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {quickItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex max-w-full items-center rounded-full border border-ink/8 bg-white text-ink/60 transition hover:border-mint/35 hover:text-ink"
                      >
                        <button
                          onClick={() => appendSaved(item)}
                          className="flex min-w-0 items-center gap-1.5 py-1.5 pl-2.5 pr-1 text-left text-[10px] font-semibold"
                        >
                          {item.favorite && (
                            <Star className="size-3 shrink-0 fill-sun text-sun-dark" />
                          )}
                          <span className="truncate">{savedLine(item)}</span>
                          <Plus className="size-3 shrink-0" />
                        </button>
                        <button
                          aria-label={`${item.title}を削除`}
                          onClick={() => deleteSavedItem(item)}
                          className="mr-1 grid size-6 shrink-0 place-items-center rounded-full text-ink/25 transition hover:bg-coral-soft hover:text-coral"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-3 grid gap-2 border-t border-ink/6 pt-3 sm:grid-cols-2">
                <button
                  onClick={() => setIsWeeklyOpen(true)}
                  className="flex items-center gap-3 rounded-2xl border border-sun/25 bg-sun/10 px-3 py-3 text-left transition hover:border-sun/45 hover:bg-sun/15 sm:col-span-2"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white text-sun-dark">
                    <Inbox className="size-4" />
                  </span>
                  <span>
                    <strong className="block text-[11px] text-ink">
                      今週やること箱
                    </strong>
                    <span className="mt-0.5 block text-[9px] text-ink/42">
                      日付を決めずに預ける
                    </span>
                  </span>
                  <Badge className="ml-auto h-6 bg-white text-[10px] text-ink shadow-sm">
                    {weeklyTasks.length}件
                  </Badge>
                  <ChevronRight className="size-4 text-ink/30" />
                </button>
                <button
                  onClick={() => setIsRoutineOpen(true)}
                  className="flex items-center gap-3 rounded-2xl border border-mint/18 bg-mint-soft px-3 py-3 text-left transition hover:border-mint/35 hover:bg-mint/15"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white text-mint-dark">
                    <Repeat2 className="size-4" />
                  </span>
                  <span>
                    <strong className="block text-[11px] text-mint-dark">
                      繰り返し予定
                    </strong>
                    <span className="mt-0.5 block text-[9px] text-ink/42">
                      毎日・平日・曜日指定
                    </span>
                  </span>
                  <ChevronRight className="ml-auto size-4 text-mint-dark/50" />
                </button>
                <button
                  onClick={() => {
                    setSettingsSaveMessage('');
                    setIsSettingsOpen(true);
                  }}
                  className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-paper px-3 py-3 text-left transition hover:border-coral/30 hover:bg-coral-soft/40"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white text-coral">
                    <Settings2 className="size-4" />
                  </span>
                  <span>
                    <strong className="block text-[11px] text-ink">
                      一日の活動時間を変更
                    </strong>
                    <span className="mt-0.5 block font-mono text-[10px] font-semibold text-ink/48">
                      現在 {toTime(settings.dayStart)}〜
                      {toTime(settings.dayEnd)}
                    </span>
                  </span>
                  <Pencil className="ml-auto size-3.5 text-ink/35" />
                </button>
              </div>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[10px] leading-4 text-ink/38">
                  「絶対12時」は固定、「昼ごろならいつでも」は柔軟に配置します
                </p>
                <Button
                  onClick={generatePlan}
                  className="h-11 rounded-[14px] bg-ink px-5 font-bold text-white shadow-lg shadow-ink/10 hover:bg-ink/88"
                >
                  <Sparkles /> AI時間割をつくる <ArrowRight />
                </Button>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                ['固定予定', '時刻を守る'],
                ['優先度', '大事を先に'],
                ['余白', '10分ずつ'],
              ].map(([title, caption]) => (
                <div
                  key={title}
                  className="rounded-2xl border border-ink/7 bg-white/45 px-3 py-3"
                >
                  <p className="text-[11px] font-bold">{title}</p>
                  <p className="mt-0.5 text-[9px] text-ink/40">{caption}</p>
                </div>
              ))}
            </div>
          </section>
          <section
            ref={scheduleRef}
            className="min-w-0 scroll-mt-[84px] overflow-hidden rounded-[28px] border border-ink/8 bg-[#f7f4ed]/88 p-3 shadow-[0_24px_80px_rgba(27,39,45,0.07)] backdrop-blur sm:p-5"
          >
            <div className="flex items-start justify-between gap-4 px-2 pb-4 pt-2">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-ink/45">
                  <Calendar className="size-3.5" /> {dateLabel()}
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <h2 className="text-xl font-bold tracking-[-0.025em]">
                    今日の時間割
                  </h2>
                  <Badge
                    variant="outline"
                    className="h-5 border-mint/20 bg-mint-soft text-[9px] text-mint-dark"
                  >
                    自動保存
                  </Badge>
                </div>
              </div>
              <div className="rounded-2xl bg-white px-3 py-2 text-right shadow-sm ring-1 ring-ink/5">
                <p className="font-mono text-base font-bold">
                  {toTime(minutesNow)}
                </p>
                <p className="text-[9px] font-semibold text-mint-dark">
                  いまの時刻
                </p>
              </div>
            </div>
            <div className="mb-4 rounded-2xl border border-mint/20 bg-mint-soft px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="grid size-8 shrink-0 place-items-center rounded-full bg-mint text-white">
                  <Check className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold">{notice}</p>
                  <p className="mt-0.5 text-[10px] text-ink/45">
                    あとから何度でも組み直せます
                  </p>
                </div>
                {undoSnapshot && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={undo}
                    className="hidden h-8 shrink-0 rounded-full px-2.5 text-[10px] font-bold text-mint-dark sm:inline-flex"
                  >
                    <Undo2 className="size-3.5" /> 元に戻す
                  </Button>
                )}
              </div>
            </div>
            {replanChanges.length > 0 && (
              <div className="mb-4 rounded-2xl border border-coral/18 bg-coral-soft/55 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-coral">
                  <RotateCcw className="size-3.5" /> 組み直した内容
                </div>
                <div className="mt-2.5 max-h-36 space-y-2 overflow-auto pr-1">
                  {replanChanges.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-xl bg-white/80 px-3 py-2"
                    >
                      <p className="text-[11px] font-bold text-ink/75">
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-[10px] leading-4 text-ink/48">
                        {task.changeReason}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-2.5">
              {tasks.length === 0 && (
                <div className="rounded-[22px] border border-dashed border-ink/12 bg-white/55 px-5 py-12 text-center">
                  <Sparkles className="mx-auto size-6 text-coral/70" />
                  <p className="mt-3 text-sm font-bold">
                    {isPlanLoaded
                      ? '今日の時間割はまだありません'
                      : '今日の時間割を確認しています'}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-5 text-ink/42">
                    {isPlanLoaded
                      ? '「今日やること」に入力して、時間割をつくってください。'
                      : '少しだけお待ちください。'}
                  </p>
                </div>
              )}
              {tasks.map((task) => {
                const saved = savedItems.find(
                  (item) => item.title === task.title,
                );
                return (
                  <TaskCard
                    key={task.id}
                    task={task}
                    active={task.id === activeTask?.id}
                    favorite={saved?.favorite}
                    onEdit={() => openEdit(task)}
                    onFavorite={() => toggleFavorite(task)}
                    onOpenNow={task.id === activeTask?.id ? openNow : undefined}
                  />
                );
              })}
            </div>
            <button
              onClick={() => setIsReplanOpen(true)}
              disabled={tasks.length === 0}
              className="mt-3 flex w-full items-center justify-between rounded-2xl border border-dashed border-coral/30 bg-white/40 px-4 py-3 text-left transition hover:border-coral/60 hover:bg-coral-soft disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>
                <strong className="block text-xs text-coral">
                  予定どおりじゃなくなった？
                </strong>
                <span className="mt-0.5 block text-[10px] text-ink/40">
                  責めません。今からの予定だけ直します。
                </span>
              </span>
              <RotateCcw className="size-4 text-coral" />
            </button>
          </section>
        </div>
      ) : (
        <section className="mx-auto flex min-h-[calc(100vh-68px)] max-w-[980px] items-center px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid w-full gap-5 lg:grid-cols-[1fr_0.72fr]">
            <div className="relative overflow-hidden rounded-[32px] bg-ink p-6 text-white shadow-[0_35px_100px_rgba(27,39,45,0.22)] sm:p-9">
              <div className="absolute -right-20 -top-20 size-64 rounded-full bg-coral/20 blur-3xl" />
              <div className="relative">
                <button
                  onClick={returnToSchedule}
                  className="flex items-center gap-2 rounded-xl border border-white/12 bg-white/8 px-3 py-2 text-xs font-bold text-white/78 transition hover:bg-white/14 hover:text-white"
                >
                  <ArrowLeft className="size-4" /> 今日の時間割へ戻る
                </button>
                <div className="mt-6 flex items-center justify-between">
                  <Badge className="h-7 bg-white/10 px-3 text-white">
                    <span className="size-1.5 animate-pulse rounded-full bg-mint" />{' '}
                    NOW
                  </Badge>
                  <span className="font-mono text-sm text-white/55">
                    {toTime(minutesNow)}
                  </span>
                </div>
                {activeTask ? (
                  <>
                    <p className="mt-14 text-xs font-semibold tracking-[0.12em] text-white/40">
                      いまは、これだけ
                    </p>
                    <h1 className="mt-3 max-w-lg text-[clamp(2.2rem,6vw,4.5rem)] font-bold leading-[1.04] tracking-[-0.055em]">
                      {activeTask.title}
                    </h1>
                    <div className="mt-8 flex items-end justify-between gap-6">
                      <div>
                        <p className="font-mono text-2xl font-semibold">
                          {toTime(activeTask.start)} — {toTime(activeTask.end)}
                        </p>
                        <p className="mt-1 text-xs text-white/42">
                          残りは終わってから考えれば大丈夫
                        </p>
                      </div>
                      <div className="grid size-20 shrink-0 place-items-center rounded-full border border-white/15 bg-white/8 text-center">
                        <span className="font-mono text-lg font-bold">
                          {activeTask.duration}
                          <small className="block text-[9px] font-normal text-white/40">
                            MIN
                          </small>
                        </span>
                      </div>
                    </div>
                    <Progress
                      value={Math.min(
                        82,
                        Math.max(
                          14,
                          Math.round(
                            ((planningNow - activeTask.start) /
                              activeTask.duration) *
                              100,
                          ),
                        ),
                      )}
                      className="mt-8 [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:bg-white/10 [&_[data-slot=progress-indicator]]:bg-coral"
                    />
                    <div className="mt-7 grid grid-cols-3 gap-2.5">
                      <Button
                        onClick={completeCurrent}
                        className="h-12 rounded-2xl bg-mint font-bold text-white hover:bg-mint/90"
                      >
                        <Check /> 完了
                      </Button>
                      <Button
                        onClick={extendCurrent}
                        variant="outline"
                        className="h-12 rounded-2xl border-white/15 bg-white/7 font-bold text-white hover:bg-white/12 hover:text-white"
                      >
                        <Clock /> 15分延長
                      </Button>
                      <Button
                        onClick={skipCurrent}
                        variant="ghost"
                        className="h-12 rounded-2xl text-white/60 hover:bg-white/8 hover:text-white"
                      >
                        <FastForward /> スキップ
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="py-24 text-center">
                    <Check className="mx-auto size-10 text-mint" />
                    <h1 className="mt-5 text-3xl font-bold">今日はここまで</h1>
                    <p className="mt-2 text-sm text-white/45">
                      できた分で、十分です。
                    </p>
                  </div>
                )}
              </div>
            </div>
            <aside className="flex flex-col rounded-[28px] border border-ink/8 bg-white/75 p-5 backdrop-blur sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.12em] text-ink/38">
                    TODAY
                  </p>
                  <h2 className="mt-1 text-lg font-bold">今日の進み具合</h2>
                </div>
                <span className="font-mono text-2xl font-bold text-mint-dark">
                  {progress}%
                </span>
              </div>
              <Progress
                value={progress}
                className="mt-5 [&_[data-slot=progress-track]]:h-2 [&_[data-slot=progress-indicator]]:bg-mint"
              />
              {undoSnapshot && (
                <Button
                  onClick={undo}
                  variant="outline"
                  className="mt-4 h-9 rounded-full border-mint/25 text-xs text-mint-dark"
                >
                  <Undo2 /> ひとつ前に戻す
                </Button>
              )}
              <div className="my-6 h-px bg-ink/7" />
              <p className="text-xs font-bold text-ink/45">このあと</p>
              <div className="mt-3 flex-1 space-y-3">
                {remaining
                  .filter((task) => task.id !== activeTask?.id)
                  .slice(0, 3)
                  .map((task) => (
                    <div key={task.id} className="flex items-center gap-3">
                      <span className="w-10 font-mono text-xs text-ink/38">
                        {toTime(task.start)}
                      </span>
                      <span className="h-6 w-px bg-ink/8" />
                      <span className="min-w-0 truncate text-xs font-semibold">
                        {task.title}
                      </span>
                    </div>
                  ))}
              </div>
              <button
                onClick={() => setIsReplanOpen(true)}
                className="mt-6 rounded-2xl bg-coral-soft px-4 py-4 text-left transition hover:bg-coral/15"
              >
                <span className="flex items-center justify-between text-xs font-bold text-coral">
                  予定、崩れた？ <RotateCcw className="size-4" />
                </span>
                <span className="mt-1 block text-[10px] leading-4 text-ink/42">
                  今からやり直すためのボタンです。
                </span>
              </button>
            </aside>
          </div>
        </section>
      )}

      {undoSnapshot && (
        <div className="fixed bottom-3 left-1/2 z-[80] flex w-[calc(100%-1.5rem)] max-w-[520px] -translate-x-1/2 items-center gap-2 overflow-hidden rounded-2xl border border-white/15 bg-ink px-3 py-3 text-white shadow-[0_18px_60px_rgba(27,39,45,0.34)] sm:bottom-5 sm:gap-3 sm:px-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10">
            <Undo2 className="size-4 text-mint" />
          </span>
          <p className="min-w-0 flex-1 text-[11px] font-semibold leading-4 text-white/75">
            {undoLabel}
          </p>
          <Button
            onClick={undo}
            className="h-9 shrink-0 rounded-xl bg-white px-3 text-xs font-bold text-ink hover:bg-paper"
          >
            <Undo2 className="size-3.5" /> 元に戻す
          </Button>
        </div>
      )}

      <Dialog
        open={isReplanOpen}
        onOpenChange={(open) => {
          setIsReplanOpen(open);
          if (!open) setSelectedReason(null);
        }}
      >
        <DialogContent
          className="max-w-[560px] gap-0 rounded-[28px] border-ink/8 bg-paper p-5 shadow-2xl sm:p-7"
          showCloseButton
        >
          <DialogHeader>
            <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-coral-soft text-coral">
              <AlarmClock className="size-5" />
            </div>
            <DialogTitle className="text-2xl font-bold tracking-[-0.035em]">
              大丈夫。何がありましたか？
            </DialogTitle>
            <DialogDescription className="leading-6 text-ink/48">
              理由は予定を整えるためだけに使います。反省会はしません。
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {reasons.map((reason) => {
              const Icon = reason.icon;
              return (
                <button
                  key={reason.id}
                  onClick={() => setSelectedReason(reason.id)}
                  className={cn(
                    'rounded-2xl border p-3.5 text-left transition',
                    selectedReason === reason.id
                      ? 'border-coral bg-coral-soft shadow-sm'
                      : 'border-ink/8 bg-white hover:border-ink/16',
                  )}
                >
                  <Icon
                    className={cn(
                      'size-4.5',
                      selectedReason === reason.id
                        ? 'text-coral'
                        : 'text-ink/45',
                    )}
                  />
                  <strong className="mt-3 block text-xs">{reason.label}</strong>
                  <span className="mt-0.5 block text-[9px] text-ink/38">
                    {reason.note}
                  </span>
                </button>
              );
            })}
          </div>
          {selectedReason && (
            <div className="mt-4 rounded-2xl border border-mint/18 bg-mint-soft p-4">
              <p className="text-xs font-bold text-mint-dark">
                こんなふうに直します
              </p>
              <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-ink/56">
                <li className="flex gap-2">
                  <Check className="mt-1 size-3 shrink-0 text-mint" />
                  大事な予定と固定予定は残す
                </li>
                <li className="flex gap-2">
                  <Check className="mt-1 size-3 shrink-0 text-mint" />
                  軽いタスクは短くするか、明日へ送る
                </li>
                <li className="flex gap-2">
                  <Check className="mt-1 size-3 shrink-0 text-mint" />
                  現在時刻から10分の余白つきで並べ直す
                </li>
              </ul>
            </div>
          )}
          <Button
            disabled={!selectedReason}
            onClick={applyReplan}
            className="mt-5 h-12 w-full rounded-2xl bg-ink font-bold text-white hover:bg-ink/88"
          >
            <RotateCcw /> 今からの予定を組み直す
          </Button>
          <p className="mt-3 text-center text-[10px] text-ink/35">
            今日できなかった分は、失敗ではありません。
          </p>
        </DialogContent>
      </Dialog>
      <Dialog open={isWeeklyOpen} onOpenChange={setIsWeeklyOpen}>
        <DialogContent className="max-w-[560px] rounded-[28px] border-ink/8 bg-paper p-5 sm:p-7">
          <DialogHeader>
            <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-sun/15 text-sun-dark">
              <Inbox className="size-5" />
            </div>
            <DialogTitle className="text-2xl font-bold">
              今週やること箱
            </DialogTitle>
            <DialogDescription>
              日付はまだ決めず、今週中にやりたいことを預けます。
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_110px]">
            <label htmlFor="weekly-title" className="text-xs font-bold">
              やること
              <Input
                id="weekly-title"
                value={weeklyTitle}
                onChange={(event) => setWeeklyTitle(event.target.value)}
                className="mt-1.5 h-10 rounded-xl bg-white"
                placeholder="資料の下書き"
              />
            </label>
            <label htmlFor="weekly-duration" className="text-xs font-bold">
              所要時間
              <Input
                id="weekly-duration"
                type="number"
                min="5"
                step="5"
                value={weeklyDuration}
                onChange={(event) => setWeeklyDuration(event.target.value)}
                className="mt-1.5 h-10 rounded-xl bg-white"
              />
            </label>
            <label
              htmlFor="weekly-priority"
              className="text-xs font-bold sm:col-span-2"
            >
              優先度
              <NativeSelect
                id="weekly-priority"
                value={weeklyPriority}
                onChange={(event) =>
                  setWeeklyPriority(event.target.value as Priority)
                }
                className="mt-1.5 w-full [&_select]:h-10 [&_select]:rounded-xl [&_select]:bg-white"
              >
                <NativeSelectOption value="high">大事</NativeSelectOption>
                <NativeSelectOption value="medium">通常</NativeSelectOption>
                <NativeSelectOption value="low">
                  余裕があれば
                </NativeSelectOption>
              </NativeSelect>
            </label>
          </div>
          <Button
            onClick={saveWeeklyTask}
            disabled={!weeklyTitle.trim()}
            className="h-11 rounded-2xl bg-ink font-bold"
          >
            <Plus /> 今週箱に預ける
          </Button>
          <div className="border-t border-ink/8 pt-4">
            <p className="mb-2 text-xs font-bold text-ink/45">
              今週の残り {weeklyTasks.length}件
            </p>
            {weeklyTasks.length > 0 ? (
              <div className="max-h-56 space-y-2 overflow-auto">
                {weeklyTasks.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-[9px] text-ink/38">
                        {item.duration}分・
                        {item.priority === 'high'
                          ? '大事'
                          : item.priority === 'low'
                            ? '余裕があれば'
                            : '通常'}
                      </span>
                    </span>
                    <button
                      onClick={() => moveWeeklyTaskToToday(item)}
                      className="shrink-0 rounded-full bg-mint-soft px-3 py-1.5 text-[10px] font-bold text-mint-dark transition hover:bg-mint/20"
                    >
                      今日へ
                    </button>
                    <button
                      aria-label={`${item.title}を削除`}
                      onClick={() => deleteWeeklyTask(item)}
                      className="grid size-7 shrink-0 place-items-center rounded-full text-ink/28 hover:bg-coral-soft hover:text-coral"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-white/55 px-3 py-6 text-center text-[11px] text-ink/38">
                今週箱は空です
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={isRoutineOpen} onOpenChange={setIsRoutineOpen}>
        <DialogContent className="max-w-[560px] rounded-[28px] border-ink/8 bg-paper p-5 sm:p-7">
          <DialogHeader>
            <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-mint-soft text-mint-dark">
              <Repeat2 className="size-5" />
            </div>
            <DialogTitle className="text-2xl font-bold">
              繰り返し予定
            </DialogTitle>
            <DialogDescription>
              決まった予定を、毎日の時間割へ自動で入れます。
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_120px]">
            <label htmlFor="routine-title" className="text-xs font-bold">
              予定名
              <Input
                id="routine-title"
                value={routineTitle}
                onChange={(event) => setRoutineTitle(event.target.value)}
                className="mt-1.5 h-10 rounded-xl bg-white"
                placeholder="朝の散歩"
              />
            </label>
            <label htmlFor="routine-time" className="text-xs font-bold">
              開始時刻
              <Input
                id="routine-time"
                type="time"
                value={routineTime}
                onChange={(event) => setRoutineTime(event.target.value)}
                className="mt-1.5 h-10 rounded-xl bg-white"
              />
            </label>
            <label htmlFor="routine-repeat" className="text-xs font-bold">
              くり返し
              <NativeSelect
                id="routine-repeat"
                value={routineRecurrence}
                onChange={(event) =>
                  setRoutineRecurrence(event.target.value as Recurrence)
                }
                className="mt-1.5 w-full [&_select]:h-10 [&_select]:rounded-xl [&_select]:bg-white"
              >
                <NativeSelectOption value="daily">毎日</NativeSelectOption>
                <NativeSelectOption value="weekdays">平日</NativeSelectOption>
                <NativeSelectOption value="custom">
                  曜日を選ぶ
                </NativeSelectOption>
              </NativeSelect>
            </label>
            <label htmlFor="routine-duration" className="text-xs font-bold">
              所要時間
              <Input
                id="routine-duration"
                type="number"
                min="5"
                step="5"
                value={routineDuration}
                onChange={(event) => setRoutineDuration(event.target.value)}
                className="mt-1.5 h-10 rounded-xl bg-white"
              />
            </label>
          </div>
          {routineRecurrence === 'custom' && (
            <div>
              <p className="mb-2 text-xs font-bold">曜日</p>
              <div className="flex gap-1.5">
                {weekdays.map((day, index) => (
                  <button
                    key={day}
                    onClick={() =>
                      setRoutineDays((current) =>
                        current.includes(index)
                          ? current.filter((value) => value !== index)
                          : [...current, index],
                      )
                    }
                    className={cn(
                      'grid size-9 place-items-center rounded-full border text-xs font-bold transition',
                      routineDays.includes(index)
                        ? 'border-mint bg-mint text-white'
                        : 'border-ink/10 bg-white text-ink/45',
                    )}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Button
            onClick={saveRoutine}
            disabled={!routineTitle.trim()}
            className="h-11 rounded-2xl bg-ink font-bold"
          >
            <Plus /> 保存する
          </Button>
          {recurringItems.length > 0 && (
            <div className="border-t border-ink/8 pt-4">
              <p className="mb-2 text-xs font-bold text-ink/45">保存済み</p>
              <div className="max-h-40 space-y-2 overflow-auto">
                {recurringItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5"
                  >
                    <span className="font-mono text-xs font-bold">
                      {item.fixedStart === null
                        ? '--:--'
                        : toTime(item.fixedStart)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                      {item.title}
                    </span>
                    <Badge variant="outline" className="text-[9px]">
                      {item.recurrence === 'daily'
                        ? '毎日'
                        : item.recurrence === 'weekdays'
                          ? '平日'
                          : item.recurrenceDays
                              .map((day) => weekdays[day])
                              .join('・')}
                    </Badge>
                    <button
                      aria-label="削除"
                      onClick={() => deleteSavedItem(item)}
                      className="grid size-7 place-items-center rounded-full text-ink/28 hover:bg-coral-soft hover:text-coral"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={isSettingsOpen}
        onOpenChange={(open) => {
          setIsSettingsOpen(open);
          if (!open) setSettingsSaveMessage('');
        }}
      >
        <DialogContent className="max-w-[430px] rounded-[28px] border-ink/8 bg-paper p-6">
          <DialogHeader>
            <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-coral-soft text-coral">
              <Settings2 className="size-5" />
            </div>
            <DialogTitle className="text-2xl font-bold">
              一日の活動時間を変更
            </DialogTitle>
            <DialogDescription className="leading-6">
              AIが予定を入れてよい、一日の開始時刻と終了時刻です。
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl border border-ink/8 bg-white p-3">
            <p className="mb-3 text-[10px] font-semibold text-ink/42">
              現在の設定　
              <span className="font-mono font-bold text-ink">
                {toTime(settings.dayStart)}〜{toTime(settings.dayEnd)}
              </span>
            </p>
            <div className="grid grid-cols-2 gap-3">
              <label htmlFor="day-start" className="text-xs font-bold">
                一日の開始
                <Input
                  id="day-start"
                  type="time"
                  value={settingsStart}
                  onChange={(event) => {
                    setSettingsStart(event.target.value);
                    setSettingsSaveMessage('');
                  }}
                  className="mt-1.5 h-11 rounded-xl bg-paper"
                />
              </label>
              <label htmlFor="day-end" className="text-xs font-bold">
                一日の終了
                <Input
                  id="day-end"
                  type="time"
                  value={settingsEnd}
                  onChange={(event) => {
                    setSettingsEnd(event.target.value);
                    setSettingsSaveMessage('');
                  }}
                  className="mt-1.5 h-11 rounded-xl bg-paper"
                />
              </label>
            </div>
          </div>
          <p className="rounded-xl bg-mint-soft px-3 py-2.5 text-[10px] leading-5 text-ink/52">
            終了を開始より早い時刻にすると翌日扱いになります。例：12:00〜04:00。入り切らない予定は短縮するか次の活動日へ送ります。
          </p>
          {settingsSaveMessage && (
            <output
              className={cn(
                'block rounded-xl px-3 py-2.5 text-xs font-bold',
                settingsSaveMessage.startsWith('保存しました')
                  ? 'bg-mint-soft text-mint-dark'
                  : 'bg-coral-soft text-coral',
              )}
            >
              {settingsSaveMessage}
            </output>
          )}
          <Button
            onClick={() => void saveSettings()}
            disabled={isSavingSettings}
            className="h-11 rounded-2xl bg-ink font-bold"
          >
            {isSavingSettings ? '保存しています…' : '一日の活動時間を保存'}
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(editingTask)}
        onOpenChange={(open) => {
          if (!open) setEditingTask(null);
        }}
      >
        <DialogContent className="max-w-[400px] rounded-[28px] border-ink/8 bg-paper p-6">
          <DialogHeader>
            <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-sun/20 text-ink">
              <Pencil className="size-5" />
            </div>
            <DialogTitle className="text-xl font-bold">
              所要時間を変える
            </DialogTitle>
            <DialogDescription>
              {editingTask?.title}のあとも、自動で並べ直します。
            </DialogDescription>
          </DialogHeader>
          <label htmlFor="edit-duration" className="text-xs font-bold">
            所要時間（分）
            <Input
              id="edit-duration"
              type="number"
              min="5"
              max="720"
              step="5"
              value={editDuration}
              onChange={(event) => setEditDuration(event.target.value)}
              className="mt-1.5 h-12 rounded-xl bg-white text-lg font-bold"
            />
          </label>
          <Button
            onClick={saveDuration}
            className="h-11 rounded-2xl bg-ink font-bold"
          >
            変更して組み直す
          </Button>
        </DialogContent>
      </Dialog>
    </main>
  );
}
