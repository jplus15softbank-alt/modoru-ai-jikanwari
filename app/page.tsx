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
import { deriveDayStatus } from '@/lib/planner-status';
import { toTime, fromTime } from '@/lib/planner-utils';
import {
  DEFAULT_SETTINGS,
  addReplanReasons,
  appliesToday,
  buildSchedule,
  cloneTasks,
  currentWeekKey,
  parseTasks,
  planDateKey,
  previousPlanKey,
  savedLine,
  taskTitleFromLine,
  timingFromLine,
  todayKey,
  normalizeSavedItem,
  priorityFromLine,
  toPlanningMinutes,
} from '@/lib/planner-schedule';
import type {
  Priority,
  PlannerPayload,
  PlannerSettings,
  PlannerView,
  Recurrence,
  SavedItem,
  Task,
  WeeklyTask,
} from '@/lib/planner-types';

export default function Home() {
  const planDateRef = useRef(todayKey());
  const settingsRef = useRef(DEFAULT_SETTINGS);
  const viewBeforeSettingsRef =
    useRef<Extract<PlannerView, 'today' | 'tasks' | 'plan'>>('today');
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
  const [view, setView] = useState<PlannerView>('today');
  const [minutesNow, setMinutesNow] = useState(() => {
    const date = new Date();
    return date.getHours() * 60 + date.getMinutes();
  });
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isReplanOpen, setIsReplanOpen] = useState(false);
  const [isRoutineOpen, setIsRoutineOpen] = useState(false);
  const [isWeeklyOpen, setIsWeeklyOpen] = useState(false);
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
  const skipped = tasks.filter((task) => task.status === 'skipped').length;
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
    setIsQuickAddOpen(true);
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
  }
  function returnToSchedule() {
    setView('today');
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
    setIsQuickAddOpen(false);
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
      task.id === activeTask.id ? { ...task, status: 'done' as const } : task,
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
          ? { ...task, status: 'skipped' as const }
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

  const showChrome = view !== 'now';

  function changeMainView(
    nextView: Extract<PlannerView, 'today' | 'tasks' | 'plan' | 'settings'>,
  ) {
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
          planningNow={planningNow}
          progress={progress}
          completed={completed}
          skipped={skipped}
          total={tasks.length}
          replanChanges={replanChanges}
          tasks={tasks}
          favoriteTitles={favoriteTitles}
          isPlanLoaded={isPlanLoaded}
          onOpenNow={openNow}
          onEdit={openEdit}
          onFavorite={toggleFavorite}
          onOpenReschedule={() => setIsReplanOpen(true)}
          onOpenQuickAdd={() => setIsQuickAddOpen(true)}
        />
      )}

      {view === 'tasks' && (
        <TasksScreen
          tasks={tasks}
          favoriteTitles={favoriteTitles}
          weeklyCount={weeklyTasks.length}
          onEdit={openEdit}
          onFavorite={toggleFavorite}
          onOpenQuickAdd={() => setIsQuickAddOpen(true)}
          onOpenWeekly={() => setIsWeeklyOpen(true)}
          onOpenRoutine={() => setIsRoutineOpen(true)}
        />
      )}

      {view === 'plan' && (
        <PlanScreen
          tasks={tasks}
          activeTaskId={activeTask?.id}
          favoriteTitles={favoriteTitles}
          onEdit={openEdit}
          onFavorite={toggleFavorite}
          onOpenNow={openNow}
          onOpenQuickAdd={() => setIsQuickAddOpen(true)}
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
        />
      )}

      {view === 'now' && (
        <NowFocusView
          activeTask={activeTask}
          minutesNow={minutesNow}
          planningNow={planningNow}
          progress={progress}
          remaining={remaining}
          undoAvailable={Boolean(undoSnapshot)}
          onUndo={undo}
          onBack={returnToSchedule}
          onComplete={completeCurrent}
          onExtend={extendCurrent}
          onSkip={skipCurrent}
          onOpenReschedule={() => setIsReplanOpen(true)}
        />
      )}

      {showChrome && (
        <BottomNavigation
          active={view}
          onChange={changeMainView}
          onQuickAdd={() => setIsQuickAddOpen(true)}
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
        input={input}
        onInputChange={setInput}
        draftTasks={draftTasks}
        onPriorityChange={(title, priority) =>
          setPriorityChoices((current) => ({ ...current, [title]: priority }))
        }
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

      <RescheduleSheet
        open={isReplanOpen}
        onOpenChange={(open) => {
          setIsReplanOpen(open);
          if (!open) setSelectedReason(null);
        }}
        selectedReason={selectedReason}
        onSelectReason={setSelectedReason}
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
