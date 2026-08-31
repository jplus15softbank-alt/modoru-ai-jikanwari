'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TopBar } from '@/components/planner/TopBar';
import { BottomNavigation } from '@/components/planner/BottomNavigation';
import { TodayScreen } from '@/components/planner/TodayScreen';
import { TasksScreen } from '@/components/planner/TasksScreen';
import { PlanScreen } from '@/components/planner/PlanScreen';
import { SettingsScreen } from '@/components/planner/SettingsScreen';
import { NowFocusView } from '@/components/planner/NowFocusView';
import { QuickAddSheet } from '@/components/planner/QuickAddSheet';
import { RescheduleSheet } from '@/components/planner/RescheduleSheet';
import { WeeklyBoxSheet } from '@/components/planner/WeeklyBoxSheet';
import { RoutineSheet } from '@/components/planner/RoutineSheet';
import { EditDurationSheet } from '@/components/planner/EditDurationSheet';
import type { OverdueResult } from '@/components/planner/OverdueCheckCard';
import {
  EndDaySheet,
  type EndDayDestination,
} from '@/components/planner/EndDaySheet';
import { deriveDayStatus } from '@/lib/planner-status';
import {
  applyDailyCapacity,
  inferTaskCategory,
  normalizeTaskKey,
  personalizeTasks,
} from '@/lib/planner-learning';
import { toTime, fromTime } from '@/lib/planner-utils';
import {
  DEFAULT_SETTINGS,
  addReplanReasons,
  appliesOnDate,
  buildSchedule,
  cloneTasks,
  currentWeekKey,
  hasFixedTimeOverlap,
  isPlanningDayGap,
  parseTasks,
  planDateKey,
  previousPlanKey,
  savedLine,
  taskTitleFromLine,
  timingFromLine,
  todayKey,
  normalizeSavedItem,
  nextPlanKey,
  priorityFromLine,
  toPlanningMinutes,
} from '@/lib/planner-schedule';
import type {
  LearningSnapshot,
  Priority,
  PlannerPayload,
  PlannerSettings,
  PlannerView,
  Recurrence,
  SavedItem,
  Task,
  WeeklyTask,
} from '@/lib/planner-types';

const EMPTY_LEARNING: LearningSnapshot = {
  enabled: true,
  totalOutcomeCount: 0,
  tasks: [],
  categories: [],
  timeBuckets: [],
  dailyCapacity: {
    sampleCount: 0,
    medianActualMinutes: 0,
    recommendedMinutes: 0,
    confidence: 'none',
  },
};

type TaskEventType =
  | 'TASK_SCHEDULED'
  | 'TASK_STARTED'
  | 'TASK_PAUSED'
  | 'TASK_RESUMED'
  | 'TASK_COMPLETED'
  | 'TASK_STOPPED_EARLY'
  | 'TASK_OVERRAN'
  | 'TASK_SKIPPED'
  | 'TASK_BECAME_UNKNOWN'
  | 'TASK_RESCHEDULED'
  | 'TASK_MOVED_TO_NEXT_DAY'
  | 'TASK_ACTION_UNDONE';

function savedItemsFromPayload(data: PlannerPayload): SavedItem[] {
  return data.items.map((item) =>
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
  );
}

function replanReasonFromText(text: string) {
  if (/寝坊|寝過ご/.test(text)) return 'overslept';
  if (/疲れ|しんど|飽き/.test(text)) return 'tired';
  if (/急|予定が入|呼び出/.test(text)) return 'urgent';
  if (/YouTube|動画|サボ|だらだら|ゲームしてしま/.test(text)) {
    return 'procrastinated';
  }
  if (/長引|押した|遅れ|途中|しかでき/.test(text)) return 'overrun';
  return 'other';
}

function reportedMinutesFromText(text: string) {
  const match =
    text.match(/(\d+(?:\.\d+)?)\s*(時間|分)\s*(?:しか|だけ)/) ??
    text.match(/(\d+(?:\.\d+)?)\s*(時間|分)(?=\s*(?:でき|やった|進んだ))/);
  if (!match) return undefined;
  return Math.max(
    1,
    Math.round(Number(match[1]) * (match[2] === '時間' ? 60 : 1)),
  );
}

function durationFromText(text: string) {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(時間|分)/);
  if (!match) return undefined;
  return Math.max(
    1,
    Math.round(Number(match[1]) * (match[2] === '時間' ? 60 : 1)),
  );
}

function extensionMinutesFromText(text: string) {
  const match =
    text.match(/(?:あと|もう|さらに)\s*(\d+(?:\.\d+)?)\s*(時間|分)/) ??
    text.match(/(\d+(?:\.\d+)?)\s*(時間|分)\s*(?:延長|長引)/);
  if (!match) return undefined;
  return Math.max(
    5,
    Math.round(Number(match[1]) * (match[2] === '時間' ? 60 : 1)),
  );
}

function requestedTaskFromText(text: string) {
  const match = text.match(
    /今から\s*(.+?)\s*(?:に?行きたい|を?したい|を?やりたい)(?:[。！!]|$)/,
  );
  if (!match || /別のこと/.test(match[1])) return undefined;
  const title = taskTitleFromLine(match[1].replace(/(?:に|を)$/, '').trim(), 0);
  return title.startsWith('タスク ') ? undefined : title;
}

function urgentTaskFromText(text: string) {
  const match = text.match(/急な?\s*(.+?)(?:が|を)?\s*(?:入った|入る|やる)/);
  if (!match) return '急な予定';
  const title = taskTitleFromLine(match[1].trim(), 0);
  return title.startsWith('タスク ') || /予定|用事|急用/.test(title)
    ? '急な予定'
    : title;
}

type ReplanAction =
  | 'partial'
  | 'overrun'
  | 'not_done'
  | 'switch'
  | 'urgent'
  | 'tired'
  | 'delay'
  | 'restart';

function replanActionFromText(
  text: string,
  requestedTask: string | undefined,
): ReplanAction {
  if (requestedTask || /別のこと|代わりに/.test(text)) return 'switch';
  if (/途中|しかでき|まででき/.test(text)) return 'partial';
  if (/長引|終わらない|あと\s*\d|延長/.test(text)) return 'overrun';
  if (/できなかった|できない|今日は無理|やめたい/.test(text)) {
    return 'not_done';
  }
  if (/急|予定が入|呼び出/.test(text)) return 'urgent';
  if (/疲れ|しんど/.test(text)) return 'tired';
  if (/YouTube|動画|サボ|だらだら|ゲームしてしま/.test(text)) {
    return 'delay';
  }
  return 'restart';
}

export default function Home() {
  const planDateRef = useRef(todayKey());
  const followingTodayRef = useRef(true);
  const settingsRef = useRef(DEFAULT_SETTINGS);
  const viewBeforeSettingsRef =
    useRef<Extract<PlannerView, 'today' | 'tasks' | 'plan'>>('today');
  const [input, setInput] = useState('');
  const [priorityChoices, setPriorityChoices] = useState<
    Record<string, Priority>
  >({});
  const [durationChoices, setDurationChoices] = useState<
    Record<string, number>
  >({});
  const [selectedPlanDate, setSelectedPlanDate] = useState(todayKey());
  const [quickAddDate, setQuickAddDate] = useState(todayKey());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [carryoverTasks, setCarryoverTasks] = useState<Task[]>([]);
  const [isPlanLoaded, setIsPlanLoaded] = useState(false);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [weeklyTasks, setWeeklyTasks] = useState<WeeklyTask[]>([]);
  const [learning, setLearning] = useState<LearningSnapshot>(EMPTY_LEARNING);
  const [settings, setSettings] = useState<PlannerSettings>(DEFAULT_SETTINGS);
  const [view, setView] = useState<PlannerView>('today');
  const [minutesNow, setMinutesNow] = useState(() => {
    const date = new Date();
    return date.getHours() * 60 + date.getMinutes();
  });
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isReplanOpen, setIsReplanOpen] = useState(false);
  const [isRoutineOpen, setIsRoutineOpen] = useState(false);
  const [isWeeklyOpen, setIsWeeklyOpen] = useState(false);
  const [isEndDayOpen, setIsEndDayOpen] = useState(false);
  const [endDayDestinations, setEndDayDestinations] = useState<
    Record<number, EndDayDestination>
  >({});
  const [isOrganizingDay, setIsOrganizingDay] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editDuration, setEditDuration] = useState('45');
  const [replanText, setReplanText] = useState('');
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
  const lastActionEventIdsRef = useRef<string[]>([]);

  async function loadPlanner({
    restorePlan = true,
    date = planDateRef.current,
    alignToCurrent = false,
  }: {
    restorePlan?: boolean;
    date?: string;
    alignToCurrent?: boolean;
  } = {}) {
    try {
      const response = await fetch(
        `/api/planner?date=${encodeURIComponent(date)}&previousDate=${encodeURIComponent(previousPlanKey(date))}&weekKey=${encodeURIComponent(currentWeekKey())}`,
        { cache: 'no-store' },
      );
      if (response.status === 401) {
        window.location.replace('/login');
        return;
      }
      if (!response.ok) return;
      const data = (await response.json()) as PlannerPayload;
      setSavedItems(savedItemsFromPayload(data));
      setWeeklyTasks(data.weekly_tasks ?? []);
      setLearning(data.learning ?? EMPTY_LEARNING);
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
        if (alignToCurrent && resolvedPlanDate !== date) {
          planDateRef.current = resolvedPlanDate;
          setSelectedPlanDate(resolvedPlanDate);
          setQuickAddDate(resolvedPlanDate);
          await loadPlanner({ date: resolvedPlanDate });
          return;
        }
        const restoredTasks = data.daily_plan
          ? (JSON.parse(data.daily_plan.tasks_json) as unknown)
          : [];
        const validTasks = Array.isArray(restoredTasks)
          ? (restoredTasks as Task[])
          : [];
        const currentDate = new Date();
        const currentMinutes =
          currentDate.getHours() * 60 + currentDate.getMinutes();
        const shouldRepairOvernightGap =
          date === resolvedPlanDate &&
          isPlanningDayGap(currentMinutes, nextSettings) &&
          validTasks.some((task) => task.status === 'todo' && task.tomorrow);
        const shouldRepairFixedOverlap =
          date === resolvedPlanDate && hasFixedTimeOverlap(validTasks);
        const shouldRepairSchedule =
          shouldRepairOvernightGap || shouldRepairFixedOverlap;
        const restoredTodayTasks = shouldRepairSchedule
          ? buildSchedule(
              validTasks.map((task) =>
                task.status === 'todo' ? { ...task, tomorrow: false } : task,
              ),
              toPlanningMinutes(currentMinutes, nextSettings),
              undefined,
              nextSettings.dayStart,
              nextSettings.dayEnd,
            )
          : validTasks;
        const previousTasks = data.previous_plan
          ? (JSON.parse(data.previous_plan.tasks_json) as unknown)
          : [];
        const unfinishedPreviousTasks = Array.isArray(previousTasks)
          ? (previousTasks as Task[]).filter(
              (task) => task.status === 'todo' || task.tomorrow,
            )
          : [];
        planDateRef.current = date;
        setSelectedPlanDate(date);
        setQuickAddDate(date);
        setTasks(restoredTodayTasks);
        setCarryoverTasks(
          restoredTodayTasks.length === 0 && date === resolvedPlanDate
            ? unfinishedPreviousTasks
            : [],
        );
        setInput(data.daily_plan?.input_text ?? '');
        setUndoSnapshot(null);
        setNotice(
          restoredTodayTasks.length > 0
            ? shouldRepairSchedule
              ? shouldRepairFixedOverlap
                ? '固定予定と重ならないよう、今日の予定を並べ直しました'
                : '夜型設定に合わせて、今日の予定を正しい位置へ戻しました'
              : '保存していた時間割を復元しました'
            : 'やることを書いて、時間割をつくりましょう',
        );
        if (shouldRepairSchedule) {
          saveTodayPlan(restoredTodayTasks, data.daily_plan?.input_text ?? '');
        }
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
    if (response.status === 401) {
      window.location.replace('/login');
      throw new Error('session expired');
    }
    if (!response.ok) throw new Error('save failed');
    return (await response.json()) as PlannerPayload;
  }
  function upsertSavedItemOptimistically(
    draft: Omit<SavedItem, 'id' | 'useCount'> & {
      id?: number;
      useCount?: number;
    },
  ) {
    setSavedItems((current) => {
      const existing = current.find((item) => item.title === draft.title);
      const next = normalizeSavedItem({
        ...draft,
        id: existing?.id ?? draft.id ?? -Date.now(),
        useCount: draft.useCount ?? (existing?.useCount ?? 0) + 1,
      });
      return [next, ...current.filter((item) => item.title !== draft.title)];
    });
  }
  function reconcileSavedItem(title: string, data: PlannerPayload) {
    const saved = savedItemsFromPayload(data).find(
      (item) => item.title === title,
    );
    if (!saved) return;
    setSavedItems((current) => [
      saved,
      ...current.filter((item) => item.title !== title),
    ]);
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
        if (response.status === 401) {
          window.location.replace('/login');
          return;
        }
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
      if (followingTodayRef.current && nextPlanDate !== planDateRef.current) {
        planDateRef.current = nextPlanDate;
        setSelectedPlanDate(nextPlanDate);
        setQuickAddDate(nextPlanDate);
        setIsPlanLoaded(false);
        void loadPlanner({ date: nextPlanDate });
      }
    };
    const initialLoad = window.setTimeout(
      () => void loadPlanner({ alignToCurrent: true }),
      0,
    );
    const timer = window.setInterval(update, 60_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view]);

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
  const runningTask = useMemo(
    () => tasks.find((task) => task.status === 'todo' && task.isRunning),
    [tasks],
  );
  const overdueTask = useMemo(
    () =>
      selectedPlanDate === planDateKey(settings)
        ? remaining.find(
            (task) =>
              !task.isRunning && task.end <= planningNow && !task.tomorrow,
          )
        : undefined,
    [remaining, planningNow, selectedPlanDate, settings],
  );
  const activeTask = useMemo(
    () =>
      runningTask ??
      (currentTask?.id !== overdueTask?.id ? currentTask : undefined) ??
      remaining.find((task) => task.id !== overdueTask?.id),
    [runningTask, currentTask, remaining, overdueTask],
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
          const estimate = learning.tasks.find(
            (item) => item.key === normalizeTaskKey(title),
          );
          const inferredDuration = parseTasks(line, 0, settings)[0]
            ?.originalDuration;
          const suggestedDuration =
            learning.enabled && estimate && estimate.confidence !== 'none'
              ? estimate.recommendedDuration
              : undefined;
          const shouldSuggest = Boolean(
            suggestedDuration &&
            inferredDuration &&
            Math.abs(suggestedDuration - inferredDuration) >= 10 &&
            !/(?:~|〜|～|ー|–|—|-)/.test(line),
          );
          return {
            index,
            title,
            priority: priorityChoices[title] ?? priorityFromLine(line),
            timingLabel:
              timing.fixedStart !== undefined
                ? `固定・${toTime(timing.fixedStart)}`
                : timing.flexible &&
                    timing.windowStart !== undefined &&
                    timing.windowEnd !== undefined
                  ? `${toTime(timing.windowStart)}〜${toTime(timing.windowEnd)}内で調整`
                  : '',
            ...(shouldSuggest && suggestedDuration
              ? {
                  suggestedDuration,
                  estimateLabel: `実績から${suggestedDuration}分を提案`,
                  suggestionApplied:
                    durationChoices[title] === suggestedDuration,
                }
              : {}),
          };
        }),
    [input, priorityChoices, durationChoices, settings, learning],
  );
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
  const favoriteTitles = useMemo(
    () =>
      new Set(
        savedItems.filter((item) => item.favorite).map((item) => item.title),
      ),
    [savedItems],
  );
  const dayStatus = useMemo(
    () =>
      deriveDayStatus(tasks, activeTask, planningNow, new Date().getHours()),
    [tasks, activeTask, planningNow],
  );

  async function selectPlanDate(date: string, followToday = false) {
    followingTodayRef.current = followToday;
    setQuickAddDate(date);
    if (date === planDateRef.current) {
      setSelectedPlanDate(date);
      return;
    }
    planDateRef.current = date;
    setSelectedPlanDate(date);
    setIsPlanLoaded(false);
    setTasks([]);
    setInput('');
    setPriorityChoices({});
    setDurationChoices({});
    await loadPlanner({ date });
  }

  function openQuickAddForDate(date = selectedPlanDate) {
    setQuickAddDate(date);
    setIsQuickAddOpen(true);
    if (date !== planDateRef.current) void selectPlanDate(date);
  }

  function applyDurationSuggestion(title: string, duration: number) {
    setDurationChoices((current) => ({ ...current, [title]: duration }));
    setNotice(`「${title}」は実績をもとに${duration}分で組みます`);
  }

  function actualMinutesFor(task: Task, now = Date.now()) {
    const running =
      task.isRunning && task.startedAt
        ? Math.max(
            0,
            Math.floor((now - new Date(task.startedAt).getTime()) / 60_000),
          )
        : 0;
    const tracked = (task.actualMinutes ?? 0) + running;
    if (!task.fixed) return tracked;
    const currentDate = new Date(now);
    const currentPlanningMinutes = toPlanningMinutes(
      currentDate.getHours() * 60 + currentDate.getMinutes(),
      settingsRef.current,
    );
    const scheduledElapsed = Math.min(
      task.duration,
      Math.max(0, currentPlanningMinutes - task.start),
    );
    return Math.max(tracked, scheduledElapsed);
  }

  function continuousMinutesFor(task: Task, now = Date.now()) {
    if (task.isRunning && task.startedAt) {
      return Math.max(
        1,
        Math.floor((now - new Date(task.startedAt).getTime()) / 60_000),
      );
    }
    return Math.max(0, actualMinutesFor(task, now));
  }

  function timeBucketFor(start: number) {
    const hour = Math.floor((((start % 1440) + 1440) % 1440) / 60);
    if (hour < 5) return '00-05';
    if (hour < 8) return '05-08';
    if (hour < 11) return '08-11';
    if (hour < 14) return '11-14';
    if (hour < 17) return '14-17';
    if (hour < 20) return '17-20';
    if (hour < 23) return '20-23';
    return '23-24';
  }

  function newEventId(prefix: string) {
    const suffix =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return `${prefix}:${suffix}`;
  }

  function makeTaskEvent(
    task: Task,
    eventType: TaskEventType,
    overrides: Record<string, unknown> = {},
  ) {
    const now = Date.now();
    const currentTasks =
      (overrides.currentTasks as Task[] | undefined) ?? tasks;
    const activeMinutes = Number(
      overrides.activeMinutes ?? actualMinutesFor(task, now),
    );
    const continuousMinutes = Number(
      overrides.continuousMinutes ?? continuousMinutesFor(task, now),
    );
    const plannedMinutes = task.originalDuration;
    const terminalOutcome =
      eventType === 'TASK_COMPLETED'
        ? 'completed'
        : eventType === 'TASK_STOPPED_EARLY'
          ? 'partial'
          : eventType === 'TASK_SKIPPED'
            ? 'skipped'
            : eventType === 'TASK_BECAME_UNKNOWN'
              ? 'unknown'
              : 'scheduled';
    return {
      clientEventId:
        (overrides.clientEventId as string | undefined) ??
        newEventId(eventType.toLocaleLowerCase()),
      relatedEventId: overrides.relatedEventId,
      planDate: planDateRef.current,
      taskId: String(task.id),
      taskGroupId: task.instanceId ?? String(task.id),
      title: task.title,
      category: task.category ?? inferTaskCategory(task.title),
      priority: task.priority,
      deadline: task.deadline,
      fixed: task.fixed,
      plannedStart: task.start,
      plannedEnd: task.end,
      plannedMinutes,
      requestedMinutes: task.requestedDuration ?? plannedMinutes,
      actualStartedAt: task.firstStartedAt ?? task.startedAt,
      actualEndedAt:
        overrides.actualEndedAt ??
        (eventType === 'TASK_SCHEDULED'
          ? undefined
          : new Date(now).toISOString()),
      activeMinutes,
      continuousMinutes,
      remainingMinutes: Number(
        overrides.remainingMinutes ??
          Math.max(0, plannedMinutes - activeMinutes),
      ),
      outcome: overrides.outcome ?? terminalOutcome,
      stoppedEarly:
        overrides.stoppedEarly ?? eventType === 'TASK_STOPPED_EARLY',
      skipped: overrides.skipped ?? eventType === 'TASK_SKIPPED',
      becameUnknown:
        overrides.becameUnknown ?? eventType === 'TASK_BECAME_UNKNOWN',
      finishedEarly: overrides.finishedEarly,
      overran: overrides.overran,
      rescheduleCount: task.rescheduleCount ?? 0,
      originalPosition: task.originalStart ?? task.start,
      changedPosition: task.start,
      changeReason: overrides.changeReason ?? task.changeReason,
      completedAfterReschedule:
        eventType === 'TASK_COMPLETED' && (task.rescheduleCount ?? 0) > 0,
      dayPlannedMinutes: currentTasks
        .filter((item) => !item.tomorrow)
        .reduce((sum, item) => sum + item.originalDuration, 0),
      dayActualMinutes: currentTasks.reduce(
        (sum, item) =>
          sum +
          (item.isRunning
            ? actualMinutesFor(item, now)
            : (item.actualMinutes ?? 0)),
        0,
      ),
      timeBucket: timeBucketFor(task.start),
      dayTaskCount: currentTasks.length,
      dayClosed:
        currentTasks.length > 0 &&
        currentTasks.every((item) => item.status !== 'todo'),
      segmentIndex: task.segmentIndex ?? 1,
      segmentCount: task.segmentCount ?? 1,
      eventType,
      occurredAt: new Date(now).toISOString(),
      context: {
        schemaVersion: 1,
        ...(overrides.context as Record<string, unknown> | undefined),
      },
    };
  }

  function logTaskEvents(
    events: Array<Record<string, unknown>>,
    { refresh = false, trackForUndo = true } = {},
  ) {
    if (events.length === 0) return;
    if (trackForUndo) {
      lastActionEventIdsRef.current.push(
        ...events.map((event) => String(event.clientEventId)),
      );
    }
    void fetch('/api/planner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'log_events',
        date: planDateRef.current,
        events,
        returnLearning: refresh,
      }),
    })
      .then(async (response) => {
        if (response.status === 401) {
          window.location.replace('/login');
          return;
        }
        if (!response.ok) throw new Error('event save failed');
        if (refresh) {
          const data = (await response.json()) as PlannerPayload;
          setLearning(data.learning ?? EMPTY_LEARNING);
        }
      })
      .catch(() => undefined);
  }

  function pauseTaskValue(task: Task, now = Date.now()): Task {
    return {
      ...task,
      actualMinutes: actualMinutesFor(task, now),
      isRunning: false,
      startedAt: undefined,
    };
  }

  function remember(label: string) {
    lastActionEventIdsRef.current = [];
    setUndoSnapshot(cloneTasks(tasks));
    setUndoLabel(label);
  }
  function undo() {
    if (!undoSnapshot) return;
    const restored = cloneTasks(undoSnapshot);
    setTasks(restored);
    saveTodayPlan(restored);
    const anchor = tasks[0] ?? restored[0];
    if (anchor && lastActionEventIdsRef.current.length > 0) {
      logTaskEvents(
        lastActionEventIdsRef.current.map((eventId) =>
          makeTaskEvent(anchor, 'TASK_ACTION_UNDONE', {
            relatedEventId: eventId,
            currentTasks: restored,
          }),
        ),
        { refresh: true, trackForUndo: false },
      );
    }
    lastActionEventIdsRef.current = [];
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
        if (response.status === 401) {
          window.location.replace('/login');
          return;
        }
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
        if (response.status === 401) {
          window.location.replace('/login');
          return;
        }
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
  async function moveWeeklyTaskToToday(item: WeeklyTask) {
    const currentDate = planDateKey(settings);
    if (planDateRef.current !== currentDate) {
      await selectPlanDate(currentDate, true);
    }
    const line = `${item.title} ${item.duration}分`;
    setInput((current) => [current.trim(), line].filter(Boolean).join('\n'));
    setPriorityChoices((current) => ({
      ...current,
      [item.title]: item.priority,
    }));
    deleteWeeklyTask(item, true);
    setNotice(`「${item.title}」を今日やることに移しました`);
    setIsWeeklyOpen(false);
    openQuickAddForDate(currentDate);
  }
  function saveWeeklyTask() {
    const title = weeklyTitle.trim();
    if (!title) return;
    const duration = Math.max(5, Number(weeklyDuration) || 45);
    const priority = weeklyPriority;
    const optimisticId = -Date.now();
    const optimisticTask: WeeklyTask = {
      id: optimisticId,
      week_key: currentWeekKey(),
      title,
      duration,
      priority,
      created_at: new Date().toISOString(),
    };
    setWeeklyTasks((current) => [optimisticTask, ...current]);
    setWeeklyTitle('');
    setWeeklyDuration('45');
    setWeeklyPriority('medium');
    setNotice(`「${title}」を今週やること箱に保存しました`);
    void postPlanner({
      action: 'save_weekly_task',
      weekKey: currentWeekKey(),
      title,
      duration,
      priority,
    })
      .then((data) => {
        const saved = data.weekly_tasks.find(
          (item) =>
            item.title === title &&
            item.duration === duration &&
            item.priority === priority,
        );
        if (!saved) return;
        setWeeklyTasks((current) =>
          current.map((item) => (item.id === optimisticId ? saved : item)),
        );
      })
      .catch(() => {
        setWeeklyTasks((current) =>
          current.filter((item) => item.id !== optimisticId),
        );
        setWeeklyTitle((current) => current || title);
        setWeeklyDuration((current) =>
          current === '45' ? String(duration) : current,
        );
        setWeeklyPriority((current) =>
          current === 'medium' ? priority : current,
        );
        setNotice('今週箱に保存できませんでした。入力内容を戻しました');
      });
  }
  function openNow() {
    if (activeTask && !activeTask.isRunning) {
      startTask(activeTask);
      return;
    }
    setView('now');
  }
  function returnToSchedule() {
    const currentDate = planDateKey(settings);
    followingTodayRef.current = true;
    if (planDateRef.current !== currentDate) {
      void selectPlanDate(currentDate, true);
    }
    setView('today');
  }
  function startTask(task: Task) {
    if (selectedPlanDate !== planDateKey(settings)) return;
    remember(`「${task.title}」の開始を取り消せます`);
    const now = Date.now();
    const wasStarted = Boolean(
      (task.actualMinutes ?? 0) > 0 || task.firstStartedAt,
    );
    const next = tasks.map((item) => {
      if (item.id === task.id) {
        return {
          ...item,
          actualMinutes: item.actualMinutes ?? 0,
          startedAt: new Date(now).toISOString(),
          firstStartedAt: item.firstStartedAt ?? new Date(now).toISOString(),
          isRunning: true,
        };
      }
      return item.isRunning ? pauseTaskValue(item, now) : item;
    });
    setTasks(next);
    saveTodayPlan(next);
    const startedTask = next.find((item) => item.id === task.id);
    if (startedTask) {
      logTaskEvents([
        makeTaskEvent(
          startedTask,
          wasStarted ? 'TASK_RESUMED' : 'TASK_STARTED',
          { currentTasks: next },
        ),
      ]);
    }
    setView('now');
    setNotice(`「${task.title}」を今から始めました`);
  }
  function pauseCurrent() {
    if (!activeTask) return;
    remember(`「${activeTask.title}」の一時停止を取り消せます`);
    const now = Date.now();
    const next = tasks.map((task) =>
      task.id === activeTask.id ? pauseTaskValue(task, now) : task,
    );
    setTasks(next);
    saveTodayPlan(next);
    logTaskEvents([
      makeTaskEvent(activeTask, 'TASK_PAUSED', {
        currentTasks: next,
        activeMinutes: actualMinutesFor(activeTask, now),
        continuousMinutes: continuousMinutesFor(activeTask, now),
      }),
    ]);
    setNotice('一時停止しました。続きはいつでも再開できます');
  }
  function generatePlan() {
    const routines = savedItems
      .filter((item) => appliesOnDate(item, selectedPlanDate))
      .filter((item) => !input.includes(item.title));
    const combined = [input.trim(), ...routines.map(savedLine)]
      .filter(Boolean)
      .join('\n');
    const overrides = Object.fromEntries(
      draftTasks.map((draft) => [draft.index, draft.priority]),
    ) as Record<number, Priority>;
    const durationOverrides = Object.fromEntries(
      draftTasks.flatMap((draft) =>
        durationChoices[draft.title]
          ? [[draft.index, durationChoices[draft.title]]]
          : [],
      ),
    ) as Record<number, number>;
    const isCurrentDate = selectedPlanDate === planDateKey(settings);
    const raw = parseTasks(
      combined,
      isCurrentDate ? planningNow : settings.dayStart,
      settings,
      overrides,
      durationOverrides,
    );
    if (!raw.length) return;
    const personalized = personalizeTasks(raw, learning, settings);
    const rebuilt = buildSchedule(
      personalized.tasks,
      isCurrentDate ? planningNow : settings.dayStart,
      undefined,
      settings.dayStart,
      settings.dayEnd,
    );
    const next = applyDailyCapacity(rebuilt, learning, settings.dayStart);
    const capacityAdjusted = next.some(
      (task) =>
        task.tomorrow !==
        rebuilt.find((candidate) => candidate.id === task.id)?.tomorrow,
    );
    const learningApplied = personalized.changed || capacityAdjusted;
    lastActionEventIdsRef.current = [];
    setTasks(next);
    saveTodayPlan(next, input.trim());
    setIsQuickAddOpen(false);
    setView(isCurrentDate ? 'today' : 'plan');
    if (learningApplied) {
      setUndoSnapshot(cloneTasks(raw));
      setUndoLabel('実績に合わせた調整を取り消せます');
      setNotice(
        personalized.messages[0]
          ? `実績を参考に、${personalized.messages.slice(0, 2).join('・')}しました`
          : '実績を参考に、無理のない予定量へ調整しました',
      );
    } else {
      setUndoSnapshot(null);
      setNotice(`${next.length}件を、休憩をはさみながら組みました`);
    }
    logTaskEvents(
      next.map((task) =>
        makeTaskEvent(task, 'TASK_SCHEDULED', { currentTasks: next }),
      ),
      { trackForUndo: learningApplied },
    );
    const savedItemsBeforePlan = new Map(
      next.map((task) => [
        task.title,
        savedItems.find((item) => item.title === task.title),
      ]),
    );
    next.forEach((task, index) => {
      const previous = savedItemsBeforePlan.get(task.title);
      upsertSavedItemOptimistically({
        id: previous?.id ?? -(Date.now() + index),
        title: task.title,
        duration: task.originalDuration,
        priority: task.priority,
        fixedStart: task.fixedStart ?? null,
        recurrence: previous?.recurrence ?? 'none',
        recurrenceDays: previous?.recurrenceDays ?? [],
        favorite: previous?.favorite ?? false,
        useCount: (previous?.useCount ?? 0) + 1,
      });
    });
    void postPlanner({
      action: 'save_items',
      items: next.map((task) => ({
        title: task.title,
        duration: task.originalDuration,
        priority: task.priority,
        fixedStart: task.fixedStart ?? null,
      })),
    })
      .then((data) => {
        next.forEach((task) => reconcileSavedItem(task.title, data));
      })
      .catch(() => {
        const affectedTitles = new Set(next.map((task) => task.title));
        setSavedItems((current) => [
          ...[...savedItemsBeforePlan.values()].filter(
            (item): item is SavedItem => Boolean(item),
          ),
          ...current.filter((item) => !affectedTitles.has(item.title)),
        ]);
      });
  }
  function completeCurrent() {
    if (!activeTask) return;
    remember(`「${activeTask.title}」の完了を取り消せます`);
    const now = Date.now();
    const actual = Math.max(1, actualMinutesFor(activeTask, now));
    const updated = tasks.map((task) =>
      task.id === activeTask.id
        ? {
            ...pauseTaskValue(task, now),
            actualMinutes: actual,
            status: 'done' as const,
            completedAt: new Date(now).toISOString(),
          }
        : task,
    );
    const rebuilt = buildSchedule(
      updated,
      planningNow,
      undefined,
      settings.dayStart,
      settings.dayEnd,
    );
    const next = addReplanReasons(tasks, rebuilt, 'other').map((task) =>
      task.changeReason
        ? {
            ...task,
            originalStart: task.originalStart ?? task.start,
            rescheduleCount: (task.rescheduleCount ?? 0) + 1,
          }
        : task,
    );
    setTasks(next);
    saveTodayPlan(next);
    logTaskEvents(
      [
        makeTaskEvent(activeTask, 'TASK_COMPLETED', {
          currentTasks: next,
          activeMinutes: actual,
          continuousMinutes: continuousMinutesFor(activeTask, now),
          remainingMinutes: 0,
          outcome: 'completed',
        }),
        ...next
          .filter((task) => task.changeReason)
          .map((task) =>
            makeTaskEvent(task, 'TASK_RESCHEDULED', {
              currentTasks: next,
              changeReason: task.changeReason,
            }),
          ),
      ],
      { refresh: true },
    );
    setNotice(
      Math.abs(actual - activeTask.originalDuration) >= 10
        ? `完了。実績${actual}分を記録し、次回の時間提案に使います`
        : `完了。実績${actual}分を記録しました`,
    );
    void postPlanner({
      action: 'record_actual',
      date: planDateRef.current,
      title: activeTask.title,
      planned: activeTask.originalDuration,
      actual,
    }).catch(() => undefined);
  }
  function openEndDay() {
    const unfinished = tasks.filter((task) => task.status === 'todo');
    setEndDayDestinations(
      Object.fromEntries(unfinished.map((task) => [task.id, 'tomorrow'])),
    );
    setIsEndDayOpen(true);
  }
  async function organizeEndOfDay() {
    const unfinished = tasks.filter((task) => task.status === 'todo');
    if (unfinished.length === 0) return;
    const previousTasks = cloneTasks(tasks);
    const previousInput = input;
    const currentTasks = tasks
      .filter((task) => task.status !== 'todo')
      .map((task) => (task.isRunning ? pauseTaskValue(task) : task));
    const optimisticWeeklyTasks = unfinished
      .filter((task) => endDayDestinations[task.id] === 'week')
      .map((task, index) => ({
        id: -(Date.now() + index),
        week_key: currentWeekKey(),
        title: task.title,
        duration: task.originalDuration,
        priority: task.priority,
        created_at: new Date().toISOString(),
      }));
    setIsOrganizingDay(true);
    setTasks(currentTasks);
    setInput('');
    setWeeklyTasks((current) => [...optimisticWeeklyTasks, ...current]);
    setIsEndDayOpen(false);
    setNotice('未完了の予定を整理しました。保存しています…');
    try {
      const tomorrowDate = nextPlanKey(planDateRef.current);
      const response = await fetch(
        `/api/planner?date=${encodeURIComponent(tomorrowDate)}&previousDate=${encodeURIComponent(planDateRef.current)}&weekKey=${encodeURIComponent(currentWeekKey())}`,
        { cache: 'no-store' },
      );
      if (response.status === 401) {
        window.location.replace('/login');
        return;
      }
      if (!response.ok) throw new Error('load failed');
      const tomorrowData = (await response.json()) as PlannerPayload;
      const storedTomorrowTasks = tomorrowData.daily_plan
        ? (JSON.parse(tomorrowData.daily_plan.tasks_json) as unknown)
        : [];
      const existingTomorrowTasks = Array.isArray(storedTomorrowTasks)
        ? (storedTomorrowTasks as Task[])
        : [];
      const movedTomorrow = unfinished
        .filter(
          (task) => (endDayDestinations[task.id] ?? 'tomorrow') === 'tomorrow',
        )
        .map((task, index) => ({
          ...task,
          id: Date.now() + index,
          status: 'todo' as const,
          tomorrow: false,
          shortened: false,
          changeReason: '前日の未完了から移動',
          actualMinutes: 0,
          startedAt: undefined,
          isRunning: false,
          completedAt: undefined,
          start: task.fixedStart ?? 0,
          end: (task.fixedStart ?? 0) + task.originalDuration,
        }));
      const nextTasks = buildSchedule(
        [...existingTomorrowTasks, ...movedTomorrow],
        0,
        undefined,
        settings.dayStart,
        settings.dayEnd,
      );
      const currentInput = '';
      const movedLines = movedTomorrow
        .map((task) => `${task.title} ${task.originalDuration}分`)
        .join('\n');
      const nextInput = [
        tomorrowData.daily_plan?.input_text?.trim(),
        movedLines,
      ]
        .filter(Boolean)
        .join('\n');
      const weeklyMoves = unfinished
        .filter((task) => endDayDestinations[task.id] === 'week')
        .map((task) => ({
          weekKey: currentWeekKey(),
          title: task.title,
          duration: task.originalDuration,
          priority: task.priority,
        }));
      const saveResponse = await fetch('/api/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'organize_day',
          date: planDateRef.current,
          currentDate: planDateRef.current,
          nextDate: tomorrowDate,
          currentTasks,
          currentInput,
          nextTasks,
          nextInput,
          weeklyMoves,
          weekKey: currentWeekKey(),
        }),
      });
      if (saveResponse.status === 401) {
        window.location.replace('/login');
        return;
      }
      if (!saveResponse.ok) throw new Error('save failed');
      const savedData = (await saveResponse.json()) as PlannerPayload;
      logTaskEvents(
        unfinished.map((task) => {
          const destination = endDayDestinations[task.id] ?? 'tomorrow';
          return makeTaskEvent(
            task,
            destination === 'tomorrow'
              ? 'TASK_MOVED_TO_NEXT_DAY'
              : 'TASK_RESCHEDULED',
            {
              currentTasks,
              changeReason:
                destination === 'tomorrow'
                  ? '一日の終了時に翌日へ移動'
                  : '一日の終了時に今週箱へ移動',
              context: { destination },
            },
          );
        }),
        { refresh: true, trackForUndo: false },
      );
      setWeeklyTasks(savedData.weekly_tasks);
      setUndoSnapshot(null);
      setNotice(
        `未完了${unfinished.length}件を、明日${movedTomorrow.length}件・今週${weeklyMoves.length}件に整理しました`,
      );
    } catch {
      setTasks(previousTasks);
      setInput(previousInput);
      setWeeklyTasks((current) =>
        current.filter(
          (item) =>
            !optimisticWeeklyTasks.some(
              (optimisticItem) => optimisticItem.id === item.id,
            ),
        ),
      );
      setIsEndDayOpen(true);
      setNotice('保存できなかったため、整理前の予定に戻しました');
    } finally {
      setIsOrganizingDay(false);
    }
  }
  function resolveOverdueTask(task: Task, result: OverdueResult) {
    remember(`「${task.title}」の回答を取り消せます`);
    const now = Date.now();
    const completedMinutes =
      result === 'done'
        ? task.originalDuration
        : result === 'partial'
          ? Math.max(5, Math.round(task.originalDuration / 2 / 5) * 5)
          : 0;
    const remainingMinutes = Math.max(
      5,
      task.originalDuration - completedMinutes,
    );
    const updated =
      result === 'done'
        ? tasks.map((item) =>
            item.id === task.id
              ? {
                  ...item,
                  status: 'done' as const,
                  actualMinutes: completedMinutes,
                  completedAt: new Date(now).toISOString(),
                  isRunning: false,
                  startedAt: undefined,
                  changeReason: undefined,
                }
              : item,
          )
        : [
            ...tasks.filter((item) => item.id !== task.id),
            {
              ...task,
              fixed: false,
              flexible: false,
              fixedStart: undefined,
              windowStart: undefined,
              windowEnd: undefined,
              priority: 'low' as const,
              duration:
                result === 'partial' ? remainingMinutes : task.originalDuration,
              originalDuration:
                result === 'partial' ? remainingMinutes : task.originalDuration,
              actualMinutes: 0,
              isRunning: false,
              startedAt: undefined,
              changeReason:
                result === 'partial'
                  ? `途中までできたため、残り${remainingMinutes}分はいったん後ろへ移動`
                  : 'できなかったため、いったん後ろへ移動',
            },
          ];
    const rebuilt = buildSchedule(
      updated,
      planningNow,
      undefined,
      settings.dayStart,
      settings.dayEnd,
    );
    const next = applyDailyCapacity(
      addReplanReasons(tasks, rebuilt, 'other').map((item) =>
        item.changeReason
          ? {
              ...item,
              originalStart: item.originalStart ?? item.start,
              rescheduleCount: (item.rescheduleCount ?? 0) + 1,
            }
          : item,
      ),
      learning,
      settings.dayStart,
    );
    setTasks(next);
    saveTodayPlan(next);
    const nextCurrent = next.find(
      (item) => item.status === 'todo' && !item.tomorrow,
    );
    setNotice(
      result === 'done'
        ? nextCurrent
          ? `できたことを記録しました。次は「${nextCurrent.title}」です`
          : 'できたことを記録しました。今日の予定はここまでです'
        : result === 'partial'
          ? `できた分を記録しました。今は「${nextCurrent?.title ?? '次の予定'}」です`
          : `大丈夫です。今は「${nextCurrent?.title ?? '次の予定'}」です`,
    );
    if (completedMinutes > 0) {
      void postPlanner({
        action: 'record_actual',
        date: planDateRef.current,
        title: task.title,
        planned: task.originalDuration,
        actual: completedMinutes,
      }).catch(() => undefined);
    }
    logTaskEvents(
      [
        makeTaskEvent(
          task,
          result === 'done'
            ? 'TASK_COMPLETED'
            : result === 'partial'
              ? 'TASK_STOPPED_EARLY'
              : 'TASK_BECAME_UNKNOWN',
          {
            currentTasks: next,
            activeMinutes: completedMinutes,
            continuousMinutes: completedMinutes,
            remainingMinutes:
              result === 'done' ? 0 : task.originalDuration - completedMinutes,
            outcome:
              result === 'done'
                ? 'completed'
                : result === 'partial'
                  ? 'partial'
                  : 'almost_not_done',
            stoppedEarly: result === 'partial',
            becameUnknown: result === 'not_done',
          },
        ),
      ],
      { refresh: true },
    );
  }

  function applyReplan() {
    const message = replanText.trim();
    if (!message) return;
    remember('時間割の組み直しを取り消せます');
    const reportedMinutes = reportedMinutesFromText(message);
    const requestedTask = requestedTaskFromText(message);
    const action = replanActionFromText(message, requestedTask);
    const reason =
      action === 'tired'
        ? 'tired'
        : action === 'urgent'
          ? 'urgent'
          : action === 'delay'
            ? 'procrastinated'
            : action === 'restart'
              ? replanReasonFromText(message)
              : 'other';
    const now = Date.now();
    let base = tasks.map((task) =>
      task.isRunning ? pauseTaskValue(task, now) : task,
    );
    const manualReasons = new Map<number, string>();
    let insertedTaskId: number | undefined;
    let actionSummary = '今の状況を反映しました。';

    function moveActiveToEnd(nextTask: Task) {
      base = [...base.filter((task) => task.id !== nextTask.id), nextTask];
    }

    if (activeTask && action === 'partial') {
      const trackedMinutes = actualMinutesFor(activeTask, now);
      const completedMinutes = Math.min(
        activeTask.originalDuration - 5,
        reportedMinutes ??
          (trackedMinutes > 0
            ? trackedMinutes
            : Math.max(5, Math.round(activeTask.originalDuration / 2 / 5) * 5)),
      );
      if (completedMinutes > 0) {
        const remainder = Math.max(
          5,
          activeTask.originalDuration - completedMinutes,
        );
        const pausedTask = base.find((task) => task.id === activeTask.id);
        if (pausedTask) {
          moveActiveToEnd({
            ...pausedTask,
            fixed: false,
            flexible: false,
            fixedStart: undefined,
            windowStart: undefined,
            windowEnd: undefined,
            priority: 'low',
            duration: remainder,
            originalDuration: remainder,
            actualMinutes: 0,
          });
          manualReasons.set(
            activeTask.id,
            `途中までできたため、残り${remainder}分はいったん後ろへ移動`,
          );
          actionSummary = `できた${completedMinutes}分を記録し、残りは後ろへ移動しました。`;
        }
        void postPlanner({
          action: 'record_actual',
          date: planDateRef.current,
          title: activeTask.title,
          planned: activeTask.originalDuration,
          actual: completedMinutes,
        }).catch(() => undefined);
      }
    }

    if (activeTask && action === 'not_done') {
      const pausedTask = base.find((task) => task.id === activeTask.id);
      if (pausedTask) {
        moveActiveToEnd({
          ...pausedTask,
          fixed: false,
          flexible: false,
          fixedStart: undefined,
          windowStart: undefined,
          windowEnd: undefined,
          priority: 'low',
          actualMinutes: 0,
        });
        manualReasons.set(
          activeTask.id,
          'できなかったため、いったん後ろへ移動',
        );
        actionSummary = 'この予定はいったん後ろへ移動しました。';
      }
    }

    if (activeTask && action === 'switch') {
      const pausedTask = base.find((task) => task.id === activeTask.id);
      if (pausedTask) {
        moveActiveToEnd({
          ...pausedTask,
          fixed: false,
          flexible: false,
          fixedStart: undefined,
          windowStart: undefined,
          windowEnd: undefined,
          priority: 'low',
        });
        manualReasons.set(activeTask.id, '別のことを先にするため後ろへ移動');
      }
    }

    if (activeTask && action === 'overrun') {
      const extraMinutes = extensionMinutesFromText(message) ?? 15;
      const completedMinutes = actualMinutesFor(activeTask, now);
      const pausedTask = base.find((task) => task.id === activeTask.id);
      if (pausedTask) {
        base = [
          {
            ...pausedTask,
            fixed: false,
            flexible: false,
            fixedStart: undefined,
            windowStart: undefined,
            windowEnd: undefined,
            priority: 'high',
            duration: extraMinutes,
            originalDuration: extraMinutes,
            actualMinutes: 0,
          },
          ...base.filter((task) => task.id !== activeTask.id),
        ];
        manualReasons.set(
          activeTask.id,
          `予定より長引いたため、あと${extraMinutes}分を確保`,
        );
        actionSummary = `「${activeTask.title}」にあと${extraMinutes}分を確保しました。`;
      }
      if (completedMinutes > 0) {
        void postPlanner({
          action: 'record_actual',
          date: planDateRef.current,
          title: activeTask.title,
          planned: activeTask.originalDuration,
          actual: completedMinutes,
        }).catch(() => undefined);
      }
    }

    if (requestedTask) {
      const duration = Math.max(15, durationFromText(message) ?? 45);
      insertedTaskId = Date.now() + 1000;
      base = [
        {
          id: insertedTaskId,
          title: requestedTask,
          duration,
          originalDuration: duration,
          priority: 'high',
          fixed: false,
          start: planningNow,
          end: planningNow + duration,
          status: 'todo',
          changeReason: '今やりたいこととして追加',
        },
        ...base,
      ];
      manualReasons.set(insertedTaskId, '今やりたいこととして追加');
      actionSummary = `「${requestedTask}」を今に入れました。`;
    } else if (action === 'urgent') {
      const urgentTitle = urgentTaskFromText(message);
      const duration = Math.max(15, durationFromText(message) ?? 60);
      insertedTaskId = Date.now() + 1000;
      base = [
        {
          id: insertedTaskId,
          title: urgentTitle,
          duration,
          originalDuration: duration,
          priority: 'high',
          fixed: false,
          start: planningNow,
          end: planningNow + duration,
          status: 'todo',
          changeReason: '急な予定として追加',
        },
        ...base,
      ];
      manualReasons.set(insertedTaskId, '急な予定として追加');
      actionSummary = `「${urgentTitle}」を${duration}分、今に入れました。`;
    } else if (action === 'tired') {
      actionSummary = '負担が軽くなるよう、短くできる予定を調整しました。';
    } else if (action === 'delay') {
      actionSummary = '過ぎた時間を反映し、今から先だけ組み直しました。';
    }

    const personalized = personalizeTasks(base, learning, settings);
    const rebuilt = buildSchedule(
      personalized.tasks,
      planningNow,
      reason,
      settings.dayStart,
      settings.dayEnd,
    );
    const next = applyDailyCapacity(
      addReplanReasons(tasks, rebuilt, reason).map((task) => {
        const changeReason = manualReasons.get(task.id) ?? task.changeReason;
        return {
          ...task,
          changeReason,
          originalStart: task.originalStart ?? task.start,
          rescheduleCount: changeReason
            ? (task.rescheduleCount ?? 0) + 1
            : (task.rescheduleCount ?? 0),
        };
      }),
      learning,
      settings.dayStart,
    );
    const nextCurrent = next.find(
      (task) => task.status === 'todo' && !task.tomorrow,
    );
    setTasks(next);
    saveTodayPlan(next);
    const eventTasks = next.filter(
      (task) =>
        task.changeReason ||
        task.id === insertedTaskId ||
        !tasks.some((previous) => previous.id === task.id),
    );
    const replanEvents = eventTasks.map((task) =>
      makeTaskEvent(task, 'TASK_RESCHEDULED', {
        currentTasks: next,
        changeReason: task.changeReason ?? message,
        context: { input: message, action },
      }),
    );
    if (activeTask && action === 'partial') {
      const completedMinutes =
        reportedMinutes ?? Math.max(0, actualMinutesFor(activeTask, now));
      replanEvents.unshift(
        makeTaskEvent(activeTask, 'TASK_STOPPED_EARLY', {
          currentTasks: next,
          activeMinutes: completedMinutes,
          continuousMinutes: continuousMinutesFor(activeTask, now),
          remainingMinutes: Math.max(
            0,
            activeTask.originalDuration - completedMinutes,
          ),
          outcome: 'partial',
          stoppedEarly: true,
          context: { input: message },
        }),
      );
    } else if (activeTask && action === 'not_done') {
      replanEvents.unshift(
        makeTaskEvent(activeTask, 'TASK_SKIPPED', {
          currentTasks: next,
          outcome: 'almost_not_done',
          skipped: true,
          context: { input: message },
        }),
      );
    } else if (activeTask && action === 'overrun') {
      replanEvents.unshift(
        makeTaskEvent(activeTask, 'TASK_OVERRAN', {
          currentTasks: next,
          activeMinutes: actualMinutesFor(activeTask, now),
          continuousMinutes: continuousMinutesFor(activeTask, now),
          outcome: 'partial',
          overran: true,
          context: { input: message },
        }),
      );
    } else if (activeTask && actualMinutesFor(activeTask, now) > 0) {
      replanEvents.unshift(
        makeTaskEvent(activeTask, 'TASK_PAUSED', {
          currentTasks: next,
          activeMinutes: actualMinutesFor(activeTask, now),
          continuousMinutes: continuousMinutesFor(activeTask, now),
          context: { input: message, action },
        }),
      );
    }
    logTaskEvents(replanEvents, { refresh: true });
    setNotice(
      nextCurrent
        ? `${actionSummary} 今やることは「${nextCurrent.title}」です`
        : `${actionSummary} 今日の予定はここまでです`,
    );
    setIsReplanOpen(false);
    setReplanText('');
    returnToSchedule();
  }
  function openEdit(task: Task) {
    setEditingTask(task);
    setEditDuration(String(task.originalDuration));
  }
  function saveDuration() {
    if (!editingTask) return;
    const title = editingTask.title;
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
              requestedDuration: duration,
              originalStart: task.originalStart ?? task.start,
              rescheduleCount: (task.rescheduleCount ?? 0) + 1,
              changeReason: `所要時間を${duration}分に変更`,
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
    const changedTask = next.find((task) => task.id === editingTask.id);
    if (changedTask) {
      logTaskEvents([
        makeTaskEvent(changedTask, 'TASK_RESCHEDULED', {
          currentTasks: next,
          changeReason: changedTask.changeReason,
        }),
      ]);
    }
    setNotice(`「${title}」を${duration}分にして、後ろを調整しました`);
    const savedBeforeEdit = savedItems.find((item) => item.title === title);
    upsertSavedItemOptimistically({
      title,
      duration,
      priority: editingTask.priority,
      fixedStart: editingTask.fixedStart ?? null,
      recurrence: savedBeforeEdit?.recurrence ?? 'none',
      recurrenceDays: savedBeforeEdit?.recurrenceDays ?? [],
      favorite: savedBeforeEdit?.favorite ?? false,
    });
    void postPlanner({
      action: 'save_item',
      title,
      duration,
      priority: editingTask.priority,
      fixedStart: editingTask.fixedStart ?? null,
      recurrence: savedBeforeEdit?.recurrence ?? 'none',
      recurrenceDays: savedBeforeEdit?.recurrenceDays ?? [],
      favorite:
        savedItems.find((item) => item.title === title)?.favorite ?? false,
    })
      .then((data) => reconcileSavedItem(title, data))
      .catch(() => {
        setSavedItems((current) => {
          const rest = current.filter((item) => item.title !== title);
          return savedBeforeEdit ? [savedBeforeEdit, ...rest] : rest;
        });
      });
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
    upsertSavedItemOptimistically({
      title: task.title,
      duration: saved?.duration ?? task.originalDuration,
      priority: saved?.priority ?? task.priority,
      fixedStart: saved?.fixedStart ?? task.fixedStart ?? null,
      recurrence: saved?.recurrence ?? 'none',
      recurrenceDays: saved?.recurrenceDays ?? [],
      favorite,
    });
    setNotice(
      favorite
        ? `「${task.title}」を定番に保存しました`
        : `「${task.title}」を定番から外しました`,
    );
    void postPlanner(body)
      .then((data) => reconcileSavedItem(task.title, data))
      .catch(() => {
        setSavedItems((current) => {
          const rest = current.filter((item) => item.title !== task.title);
          return saved ? [saved, ...rest] : rest;
        });
        setNotice('保存できませんでした。定番の状態を元に戻しました');
      });
  }
  function saveRoutine() {
    const title = routineTitle.trim();
    if (!title) return;
    const duration = Math.max(5, Number(routineDuration) || 30);
    const fixedStart = fromTime(routineTime);
    const recurrenceDays = routineRecurrence === 'custom' ? routineDays : [];
    const previous = savedItems.find((item) => item.title === title);
    upsertSavedItemOptimistically({
      title,
      duration,
      priority: 'medium',
      fixedStart,
      recurrence: routineRecurrence,
      recurrenceDays,
      favorite: true,
    });
    setRoutineTitle('');
    setNotice(`「${title}」を繰り返し予定に保存しました`);
    void postPlanner({
      action: 'save_item',
      title,
      duration,
      priority: 'medium',
      fixedStart,
      recurrence: routineRecurrence,
      recurrenceDays,
      favorite: true,
    })
      .then((data) => reconcileSavedItem(title, data))
      .catch(() => {
        setSavedItems((current) => {
          const rest = current.filter((item) => item.title !== title);
          return previous ? [previous, ...rest] : rest;
        });
        setRoutineTitle((current) => current || title);
        setNotice('保存できませんでした。入力内容を戻しました');
      });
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
    const previousSettings = settings;
    setIsSavingSettings(true);
    setSettings({ dayStart, dayEnd });
    settingsRef.current = { dayStart, dayEnd };
    setSettingsSaveMessage('画面に反映しました。保存しています…');
    setNotice(
      `一日の活動時間を${toTime(dayStart)}〜${toTime(dayEnd)}に反映しました`,
    );
    try {
      await postPlanner({ action: 'save_settings', dayStart, dayEnd });
      setSettingsSaveMessage(
        `保存しました：${toTime(dayStart)}〜${toTime(dayEnd)}${dayEnd > 1440 ? '（翌日）' : ''}`,
      );
    } catch {
      setSettings(previousSettings);
      settingsRef.current = previousSettings;
      setSettingsStart(toTime(previousSettings.dayStart));
      setSettingsEnd(toTime(previousSettings.dayEnd));
      setSettingsSaveMessage(
        '保存できなかったため、以前の活動時間に戻しました',
      );
    } finally {
      setIsSavingSettings(false);
    }
  }

  function setLearningEnabled(enabled: boolean) {
    setLearning((current) => ({ ...current, enabled }));
    setNotice(
      enabled
        ? '実績を時間割へ少しずつ反映します'
        : '実績は保存したまま、時間割への反映を止めました',
    );
    void postPlanner({ action: 'save_learning_settings', enabled }).catch(
      () => {
        setLearning((current) => ({ ...current, enabled: !enabled }));
        setNotice('学習設定を保存できませんでした');
      },
    );
  }

  const showChrome = view !== 'now';

  function changeMainView(
    nextView: Extract<PlannerView, 'today' | 'tasks' | 'plan' | 'settings'>,
  ) {
    if (nextView === 'today' || nextView === 'tasks') {
      const currentDate = planDateKey(settings);
      followingTodayRef.current = true;
      if (planDateRef.current !== currentDate) {
        void selectPlanDate(currentDate, true);
      }
    } else if (nextView === 'plan') {
      followingTodayRef.current = selectedPlanDate === planDateKey(settings);
    }
    if (nextView === 'settings' && view !== 'settings') {
      if (view === 'today' || view === 'tasks' || view === 'plan') {
        viewBeforeSettingsRef.current = view;
      }
    }
    setView(nextView);
  }

  function toggleSettings() {
    if (view === 'settings') {
      setView(viewBeforeSettingsRef.current);
      return;
    }
    if (view === 'today' || view === 'tasks' || view === 'plan') {
      viewBeforeSettingsRef.current = view;
    }
    setView('settings');
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-paper text-ink">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <div
        key={notice}
        className={`notice-toast pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 ${showChrome ? 'top-[68px]' : 'top-4'}`}
      >
        <p className="max-w-[420px] truncate rounded-full bg-ink/92 px-4 py-2 text-center text-[11px] font-semibold text-white shadow-lg backdrop-blur">
          {notice}
        </p>
      </div>

      {showChrome && (
        <TopBar
          settingsOpen={view === 'settings'}
          onToggleSettings={toggleSettings}
        />
      )}

      {view === 'today' && (
        <TodayScreen
          status={dayStatus}
          activeTask={activeTask}
          overdueTask={overdueTask}
          planningNow={planningNow}
          replanChanges={replanChanges}
          tasks={tasks}
          favoriteTitles={favoriteTitles}
          isPlanLoaded={isPlanLoaded}
          onOpenNow={openNow}
          onComplete={completeCurrent}
          onResolveOverdue={resolveOverdueTask}
          onEdit={openEdit}
          onFavorite={toggleFavorite}
          onOpenReschedule={() => setIsReplanOpen(true)}
          onOpenQuickAdd={() => openQuickAddForDate(planDateKey(settings))}
          onStart={startTask}
          onEndDay={openEndDay}
        />
      )}

      {view === 'tasks' && (
        <TasksScreen
          tasks={tasks}
          favoriteTitles={favoriteTitles}
          weeklyCount={weeklyTasks.length}
          onEdit={openEdit}
          onFavorite={toggleFavorite}
          onOpenQuickAdd={() => openQuickAddForDate(planDateKey(settings))}
          onStart={startTask}
          onOpenWeekly={() => setIsWeeklyOpen(true)}
          onOpenRoutine={() => setIsRoutineOpen(true)}
        />
      )}

      {view === 'plan' && (
        <PlanScreen
          tasks={tasks}
          selectedDate={selectedPlanDate}
          activeTaskId={
            selectedPlanDate === planDateKey(settings)
              ? activeTask?.id
              : undefined
          }
          favoriteTitles={favoriteTitles}
          onEdit={openEdit}
          onFavorite={toggleFavorite}
          onOpenNow={openNow}
          onOpenQuickAdd={() => openQuickAddForDate(selectedPlanDate)}
          onDateChange={(date) =>
            void selectPlanDate(date, date === planDateKey(settings))
          }
          onStart={
            selectedPlanDate === planDateKey(settings) ? startTask : undefined
          }
        />
      )}

      {view === 'settings' && (
        <SettingsScreen
          settings={settings}
          settingsStart={settingsStart}
          onSettingsStartChange={(value) => {
            setSettingsStart(value);
            setSettingsSaveMessage('');
          }}
          settingsEnd={settingsEnd}
          onSettingsEndChange={(value) => {
            setSettingsEnd(value);
            setSettingsSaveMessage('');
          }}
          settingsSaveMessage={settingsSaveMessage}
          isSavingSettings={isSavingSettings}
          onSave={() => void saveSettings()}
          onOpenRoutine={() => setIsRoutineOpen(true)}
          learningEnabled={learning.enabled}
          learningSampleCount={learning.totalOutcomeCount}
          onLearningEnabledChange={setLearningEnabled}
        />
      )}

      {view === 'now' && (
        <NowFocusView
          activeTask={activeTask}
          minutesNow={minutesNow}
          planningNow={planningNow}
          undoAvailable={Boolean(undoSnapshot)}
          onUndo={undo}
          onBack={returnToSchedule}
          onComplete={completeCurrent}
          onPause={pauseCurrent}
          onStart={() => activeTask && startTask(activeTask)}
          onOpenReschedule={() => setIsReplanOpen(true)}
        />
      )}

      {showChrome && (
        <BottomNavigation
          active={view}
          onChange={changeMainView}
          onQuickAdd={() =>
            openQuickAddForDate(
              view === 'plan' ? selectedPlanDate : planDateKey(settings),
            )
          }
        />
      )}

      {undoSnapshot && (
        <div
          className={`pointer-events-none fixed left-1/2 z-30 flex w-[calc(100%-1.5rem)] max-w-[520px] -translate-x-1/2 items-center gap-2 overflow-hidden rounded-2xl border border-white/15 bg-ink px-3 py-3 text-white shadow-[0_18px_60px_rgba(27,39,45,0.34)] sm:gap-3 sm:px-4 ${showChrome ? 'bottom-[calc(5.75rem+env(safe-area-inset-bottom))]' : 'bottom-3 sm:bottom-5'}`}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10">
            <Undo2 className="size-4 text-mint" />
          </span>
          <p className="min-w-0 flex-1 text-[11px] font-semibold leading-4 text-white/75">
            {undoLabel}
          </p>
          <Button
            onClick={undo}
            className="pointer-events-auto h-9 shrink-0 rounded-xl bg-white px-3 text-xs font-bold text-ink hover:bg-paper"
          >
            <Undo2 className="size-3.5" /> 元に戻す
          </Button>
        </div>
      )}

      <QuickAddSheet
        open={isQuickAddOpen}
        onOpenChange={setIsQuickAddOpen}
        selectedDate={quickAddDate}
        onDateChange={(date) =>
          void selectPlanDate(date, date === planDateKey(settings))
        }
        input={input}
        onInputChange={setInput}
        draftTasks={draftTasks}
        onPriorityChange={(title, priority) =>
          setPriorityChoices((current) => ({ ...current, [title]: priority }))
        }
        onApplyDurationSuggestion={applyDurationSuggestion}
        quickItems={quickItems}
        onAppendSaved={appendSaved}
        onDeleteSaved={deleteSavedItem}
        carryoverCount={carryoverTasks.length}
        onCarryOver={carryOverYesterday}
        onDismissCarryover={() => setCarryoverTasks([])}
        weeklyCount={weeklyTasks.length}
        onOpenWeekly={() => setIsWeeklyOpen(true)}
        onOpenRoutine={() => setIsRoutineOpen(true)}
        onGenerate={generatePlan}
      />

      <EndDaySheet
        open={isEndDayOpen}
        onOpenChange={setIsEndDayOpen}
        tasks={tasks.filter((task) => task.status === 'todo')}
        destinations={endDayDestinations}
        onDestinationChange={(taskId, destination) =>
          setEndDayDestinations((current) => ({
            ...current,
            [taskId]: destination,
          }))
        }
        onApply={() => void organizeEndOfDay()}
        saving={isOrganizingDay}
      />

      <RescheduleSheet
        open={isReplanOpen}
        onOpenChange={(open) => {
          setIsReplanOpen(open);
          if (!open) setReplanText('');
        }}
        input={replanText}
        onInputChange={setReplanText}
        onApply={applyReplan}
      />

      <WeeklyBoxSheet
        open={isWeeklyOpen}
        onOpenChange={setIsWeeklyOpen}
        weeklyTasks={weeklyTasks}
        title={weeklyTitle}
        onTitleChange={setWeeklyTitle}
        duration={weeklyDuration}
        onDurationChange={setWeeklyDuration}
        priority={weeklyPriority}
        onPriorityChange={setWeeklyPriority}
        onSave={saveWeeklyTask}
        onMoveToToday={moveWeeklyTaskToToday}
        onDelete={(item) => deleteWeeklyTask(item)}
      />

      <RoutineSheet
        open={isRoutineOpen}
        onOpenChange={setIsRoutineOpen}
        recurringItems={recurringItems}
        title={routineTitle}
        onTitleChange={setRoutineTitle}
        time={routineTime}
        onTimeChange={setRoutineTime}
        duration={routineDuration}
        onDurationChange={setRoutineDuration}
        recurrence={routineRecurrence}
        onRecurrenceChange={setRoutineRecurrence}
        days={routineDays}
        onToggleDay={(day) =>
          setRoutineDays((current) =>
            current.includes(day)
              ? current.filter((value) => value !== day)
              : [...current, day],
          )
        }
        onSave={saveRoutine}
        onDelete={deleteSavedItem}
      />

      <EditDurationSheet
        task={editingTask}
        duration={editDuration}
        onDurationChange={setEditDuration}
        onOpenChange={(open) => {
          if (!open) setEditingTask(null);
        }}
        onSave={saveDuration}
      />
    </main>
  );
}
