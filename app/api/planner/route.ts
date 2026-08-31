import {
  buildLearningSnapshot,
  inferTaskCategory,
  normalizeTaskKey,
} from '@/lib/planner-learning';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function text(value: unknown) {
  return typeof value === 'string' ? value : '';
}
function date(value: unknown) {
  const valueText = text(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(valueText) ? valueText : '';
}
function integer(value: unknown, fallback = 0, min = 0, max = 1_000_000) {
  const number = Number(value);
  return Number.isFinite(number)
    ? Math.max(min, Math.min(max, Math.round(number)))
    : fallback;
}
function weekday(planDate: string) {
  const [year, month, day] = planDate.split('-').map(Number);
  return new Date(year, month - 1, day).getDay();
}
function response(body: unknown, init?: ResponseInit) {
  const result = Response.json(body, init);
  result.headers.set('Cache-Control', 'private, no-store');
  result.headers.set('Vary', 'Cookie');
  return result;
}
function check<T extends { error: { message: string } | null }>(result: T) {
  if (result.error) throw new Error(result.error.message);
  return result;
}

async function context() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  return error || !data.user ? null : { supabase, user: data.user };
}

const eventTypes = new Set([
  'TASK_SCHEDULED',
  'TASK_STARTED',
  'TASK_PAUSED',
  'TASK_RESUMED',
  'TASK_COMPLETED',
  'TASK_STOPPED_EARLY',
  'TASK_OVERRAN',
  'TASK_SKIPPED',
  'TASK_BECAME_UNKNOWN',
  'TASK_RESCHEDULED',
  'TASK_MOVED_TO_NEXT_DAY',
  'TASK_ACTION_UNDONE',
]);

function sanitizeEvent(value: unknown, userId: string) {
  if (!value || typeof value !== 'object') return null;
  const event = value as Record<string, unknown>;
  const clientEventId = text(event.clientEventId).trim().slice(0, 120);
  const eventType = text(event.eventType).trim().slice(0, 60);
  const planDate = date(event.planDate);
  const title = text(event.title).trim().slice(0, 200);
  if (!clientEventId || !eventTypes.has(eventType) || !planDate) return null;
  const plannedMinutes = integer(event.plannedMinutes, 0, 0, 1440);
  const activeMinutes = integer(event.activeMinutes, 0, 0, 2880);
  const taskId = text(event.taskId).trim().slice(0, 120) || 'unknown';
  return {
    user_id: userId,
    client_event_id: clientEventId,
    related_event_id: text(event.relatedEventId).trim().slice(0, 120) || null,
    plan_date: planDate,
    task_id: taskId,
    task_group_id: text(event.taskGroupId).trim().slice(0, 160) || taskId,
    title,
    title_key: normalizeTaskKey(title),
    category:
      text(event.category).trim().slice(0, 80) || inferTaskCategory(title),
    priority: ['high', 'medium', 'low'].includes(String(event.priority))
      ? String(event.priority)
      : 'medium',
    deadline: text(event.deadline).trim().slice(0, 40) || null,
    fixed: Boolean(event.fixed),
    planned_start: integer(event.plannedStart, 0, 0, 2879),
    planned_end: integer(event.plannedEnd, 0, 0, 2879),
    planned_minutes: plannedMinutes,
    requested_minutes: integer(event.requestedMinutes, plannedMinutes, 0, 1440),
    actual_started_at: text(event.actualStartedAt).trim().slice(0, 40) || null,
    actual_ended_at: text(event.actualEndedAt).trim().slice(0, 40) || null,
    active_minutes: activeMinutes,
    continuous_minutes: integer(
      event.continuousMinutes,
      activeMinutes,
      0,
      1440,
    ),
    remaining_minutes: integer(event.remainingMinutes, 0, 0, 1440),
    outcome: text(event.outcome).trim().slice(0, 40) || 'scheduled',
    stopped_early: Boolean(event.stoppedEarly),
    skipped: Boolean(event.skipped),
    became_unknown: Boolean(event.becameUnknown),
    finished_early:
      typeof event.finishedEarly === 'boolean'
        ? event.finishedEarly
        : activeMinutes > 0 && activeMinutes + 5 < plannedMinutes,
    overran:
      typeof event.overran === 'boolean'
        ? event.overran
        : activeMinutes > plannedMinutes + 5,
    reschedule_count: integer(event.rescheduleCount, 0, 0, 1000),
    original_position: integer(event.originalPosition, 0, 0, 2879),
    changed_position: integer(event.changedPosition, 0, 0, 2879),
    change_reason: text(event.changeReason).trim().slice(0, 500) || null,
    completed_after_reschedule: Boolean(event.completedAfterReschedule),
    day_planned_minutes: integer(event.dayPlannedMinutes, 0, 0, 20_000),
    day_actual_minutes: integer(event.dayActualMinutes, 0, 0, 20_000),
    weekday: weekday(planDate),
    time_bucket: text(event.timeBucket).trim().slice(0, 20),
    day_task_count: integer(event.dayTaskCount, 0, 0, 100),
    segment_index: integer(event.segmentIndex, 1, 1, 100),
    segment_count: integer(event.segmentCount, 1, 1, 100),
    event_type: eventType,
    occurred_at:
      text(event.occurredAt).trim().slice(0, 40) || new Date().toISOString(),
    context_json:
      event.context && typeof event.context === 'object' ? event.context : {},
    dayClosed: Boolean(event.dayClosed),
  };
}

function sanitizeTasks(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 100).flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const task = entry as Record<string, unknown>;
    const title = text(task.title).trim().slice(0, 200);
    if (!title) return [];
    const duration = integer(task.duration, 45, 5, 720);
    const originalDuration = integer(task.originalDuration, duration, 5, 720);
    const optionalNumber = (key: string, max = 2879) =>
      Number.isFinite(Number(task[key]))
        ? { [key]: integer(task[key], 0, 0, max) }
        : {};
    const optionalText = (key: string, max: number) =>
      text(task[key]) ? { [key]: text(task[key]).slice(0, max) } : {};
    return [
      {
        id: integer(task.id),
        title,
        duration,
        originalDuration,
        priority: ['high', 'medium', 'low'].includes(String(task.priority))
          ? String(task.priority)
          : 'medium',
        fixed: Boolean(task.fixed),
        ...optionalNumber('fixedStart'),
        start: integer(task.start, 0, 0, 2879),
        end: integer(task.end, duration, 0, 2879),
        status: ['todo', 'done', 'skipped'].includes(String(task.status))
          ? String(task.status)
          : 'todo',
        shortened: Boolean(task.shortened),
        tomorrow: Boolean(task.tomorrow),
        flexible: Boolean(task.flexible),
        ...optionalNumber('windowStart'),
        ...optionalNumber('windowEnd'),
        ...optionalText('changeReason', 300),
        actualMinutes: integer(task.actualMinutes, 0, 0, 2880),
        ...optionalText('startedAt', 40),
        isRunning: Boolean(task.isRunning),
        ...optionalText('completedAt', 40),
        ...optionalText('firstStartedAt', 40),
        ...optionalText('instanceId', 160),
        ...optionalText('category', 80),
        ...optionalText('deadline', 40),
        ...optionalNumber('originalStart'),
        rescheduleCount: integer(task.rescheduleCount, 0, 0, 1000),
        learningAdjusted: Boolean(task.learningAdjusted),
        requestedDuration: integer(
          task.requestedDuration,
          originalDuration,
          5,
          1440,
        ),
        ...optionalNumber('learnedPreferredStart'),
        ...optionalNumber('learnedPreferredEnd'),
        segmentIndex: integer(task.segmentIndex, 1, 1, 100),
        segmentCount: integer(task.segmentCount, 1, 1, 100),
      },
    ];
  });
}

async function readPlanner(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  planDate = '',
  previousDate = '',
  weekKey = '',
) {
  const results = await Promise.all([
    supabase
      .from('tasks')
      .select(
        'id,title,duration,priority,fixed_start,recurrence,recurrence_days,favorite,use_count,last_used_at',
      )
      .eq('user_id', userId)
      .order('favorite', { ascending: false })
      .order('use_count', { ascending: false })
      .order('last_used_at', { ascending: false })
      .limit(20),
    supabase
      .from('user_settings')
      .select('day_start,day_end')
      .eq('user_id', userId)
      .maybeSingle(),
    planDate
      ? supabase
          .from('schedules')
          .select('plan_date,tasks_json,input_text,updated_at')
          .eq('user_id', userId)
          .eq('plan_date', planDate)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    previousDate
      ? supabase
          .from('schedules')
          .select('plan_date,tasks_json,input_text,updated_at')
          .eq('user_id', userId)
          .eq('plan_date', previousDate)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    weekKey
      ? supabase
          .from('weekly_tasks')
          .select('id,week_key,title,duration,priority,created_at')
          .eq('user_id', userId)
          .eq('week_key', weekKey)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from('task_estimates')
      .select(
        'title,sample_count,total_planned,total_actual,last_actual,updated_at',
      )
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(100),
    supabase
      .from('learning_settings')
      .select('enabled')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('task_events')
      .select(
        'client_event_id,related_event_id,task_group_id,title,title_key,category,planned_minutes,requested_minutes,active_minutes,continuous_minutes,outcome,event_type,time_bucket,segment_index,segment_count,occurred_at',
      )
      .eq('user_id', userId)
      .order('occurred_at', { ascending: false })
      .limit(1200),
    supabase
      .from('daily_metrics')
      .select('plan_date,planned_minutes,actual_minutes,task_count,is_closed')
      .eq('user_id', userId)
      .order('plan_date', { ascending: false })
      .limit(180),
  ]);
  results.forEach(check);
  const [
    items,
    settings,
    dailyPlan,
    previousPlan,
    weekly,
    estimates,
    learningSettings,
    events,
    metrics,
  ] = results;
  return {
    items: (items.data ?? []).map((item: Record<string, unknown>) => ({
      ...item,
      favorite: item.favorite ? 1 : 0,
      recurrence_days: JSON.stringify(item.recurrence_days ?? []),
    })),
    settings: settings.data ?? { day_start: 510, day_end: 1290 },
    daily_plan: dailyPlan.data
      ? {
          ...dailyPlan.data,
          tasks_json: JSON.stringify(dailyPlan.data.tasks_json ?? []),
        }
      : null,
    previous_plan: previousPlan.data
      ? {
          ...previousPlan.data,
          tasks_json: JSON.stringify(previousPlan.data.tasks_json ?? []),
        }
      : null,
    weekly_tasks: weekly.data ?? [],
    estimates: estimates.data ?? [],
    learning: buildLearningSnapshot(
      (events.data ?? []) as Parameters<typeof buildLearningSnapshot>[0],
      (metrics.data ?? []).map((row: Record<string, unknown>) => ({
        ...row,
        is_closed: row.is_closed ? 1 : 0,
      })) as Parameters<typeof buildLearningSnapshot>[1],
      Boolean(learningSettings.data?.enabled ?? true),
    ),
  };
}

export async function GET(request: Request) {
  try {
    const current = await context();
    if (!current)
      return response({ error: 'ログインが必要です' }, { status: 401 });
    const url = new URL(request.url);
    return response(
      await readPlanner(
        current.supabase,
        current.user.id,
        date(url.searchParams.get('date')),
        date(url.searchParams.get('previousDate')),
        date(url.searchParams.get('weekKey')),
      ),
    );
  } catch (error) {
    return response(
      {
        error:
          error instanceof Error
            ? error.message
            : '保存データを読み込めませんでした',
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const current = await context();
    if (!current)
      return response({ error: 'ログインが必要です' }, { status: 401 });
    const { supabase, user } = current;
    const body = (await request.json()) as Record<string, unknown>;
    const planDate = date(body.date);
    const now = new Date().toISOString();

    if (body.action === 'log_events') {
      const events = (Array.isArray(body.events) ? body.events : [])
        .slice(0, 100)
        .map((event) => sanitizeEvent(event, user.id))
        .filter(Boolean) as Array<
        NonNullable<ReturnType<typeof sanitizeEvent>>
      >;
      if (events.length) {
        check(
          await supabase.from('task_events').upsert(
            events.map(({ dayClosed: _dayClosed, ...event }) => event),
            { onConflict: 'user_id,client_event_id', ignoreDuplicates: true },
          ),
        );
        const byDate = new Map<string, (typeof events)[number]>();
        events.forEach((event) => byDate.set(event.plan_date, event));
        check(
          await supabase.from('daily_metrics').upsert(
            [...byDate.values()].map((event) => ({
              user_id: user.id,
              plan_date: event.plan_date,
              planned_minutes: event.day_planned_minutes,
              actual_minutes: event.day_actual_minutes,
              task_count: event.day_task_count,
              weekday: event.weekday,
              is_closed: event.dayClosed,
              updated_at: now,
            })),
            { onConflict: 'user_id,plan_date' },
          ),
        );
      }
      if (!body.returnLearning) return response({ ok: true });
    } else if (body.action === 'save_learning_settings') {
      check(
        await supabase
          .from('learning_settings')
          .upsert(
            {
              user_id: user.id,
              enabled: Boolean(body.enabled),
              updated_at: now,
            },
            { onConflict: 'user_id' },
          ),
      );
    } else if (body.action === 'save_weekly_task') {
      const weekKey = date(body.weekKey);
      const title = text(body.title).trim().slice(0, 200);
      if (!weekKey || !title)
        return response(
          { error: '今週の予定を入力してください' },
          { status: 400 },
        );
      check(
        await supabase
          .from('weekly_tasks')
          .insert({
            user_id: user.id,
            week_key: weekKey,
            title,
            duration: integer(body.duration, 45, 5, 720),
            priority: ['high', 'medium', 'low'].includes(String(body.priority))
              ? body.priority
              : 'medium',
          }),
      );
    } else if (body.action === 'delete_weekly_task') {
      check(
        await supabase
          .from('weekly_tasks')
          .delete()
          .eq('user_id', user.id)
          .eq('id', integer(body.id)),
      );
    } else if (body.action === 'save_plan') {
      if (!planDate)
        return response({ error: '日付が正しくありません' }, { status: 400 });
      const tasks = sanitizeTasks(body.tasks);
      const inputText = text(body.inputText).slice(0, 20_000);
      check(
        await supabase
          .from('schedules')
          .upsert(
            {
              user_id: user.id,
              plan_date: planDate,
              tasks_json: tasks,
              input_text: inputText,
              updated_at: now,
            },
            { onConflict: 'user_id,plan_date' },
          ),
      );
      check(
        await supabase
          .from('daily_metrics')
          .upsert(metric(user.id, planDate, tasks, false, now), {
            onConflict: 'user_id,plan_date',
          }),
      );
    } else if (body.action === 'record_actual') {
      const title = text(body.title).trim().slice(0, 200);
      if (!title)
        return response({ error: '予定名が正しくありません' }, { status: 400 });
      const planned = integer(body.planned, 45, 5, 720);
      const actual = integer(body.actual, planned, 1, 1440);
      const existing = check(
        await supabase
          .from('task_estimates')
          .select('sample_count,total_planned,total_actual')
          .eq('user_id', user.id)
          .eq('title', title)
          .maybeSingle(),
      ).data;
      check(
        await supabase
          .from('task_estimates')
          .upsert(
            {
              user_id: user.id,
              title,
              sample_count: (existing?.sample_count ?? 0) + 1,
              total_planned: (existing?.total_planned ?? 0) + planned,
              total_actual: (existing?.total_actual ?? 0) + actual,
              last_actual: actual,
              updated_at: now,
            },
            { onConflict: 'user_id,title' },
          ),
      );
    } else if (body.action === 'organize_day') {
      const currentDate = date(body.currentDate);
      const nextDate = date(body.nextDate);
      if (!currentDate || !nextDate)
        return response(
          { error: '整理する日付が正しくありません' },
          { status: 400 },
        );
      const currentTasks = sanitizeTasks(body.currentTasks);
      const nextTasks = sanitizeTasks(body.nextTasks);
      check(
        await supabase.from('schedules').upsert(
          [
            {
              user_id: user.id,
              plan_date: currentDate,
              tasks_json: currentTasks,
              input_text: text(body.currentInput).slice(0, 20_000),
              updated_at: now,
            },
            {
              user_id: user.id,
              plan_date: nextDate,
              tasks_json: nextTasks,
              input_text: text(body.nextInput).slice(0, 20_000),
              updated_at: now,
            },
          ],
          { onConflict: 'user_id,plan_date' },
        ),
      );
      check(
        await supabase
          .from('daily_metrics')
          .upsert(
            [
              metric(user.id, currentDate, currentTasks, true, now),
              metric(user.id, nextDate, nextTasks, false, now),
            ],
            { onConflict: 'user_id,plan_date' },
          ),
      );
      const weeklyRows = (
        Array.isArray(body.weeklyMoves)
          ? (body.weeklyMoves as Array<Record<string, unknown>>)
          : []
      )
        .slice(0, 50)
        .flatMap((item) => {
          const title = text(item.title).trim().slice(0, 200);
          const weekKey = date(item.weekKey);
          return title && weekKey
            ? [
                {
                  user_id: user.id,
                  week_key: weekKey,
                  title,
                  duration: integer(item.duration, 45, 5, 720),
                  priority: ['high', 'medium', 'low'].includes(
                    String(item.priority),
                  )
                    ? item.priority
                    : 'medium',
                },
              ]
            : [];
        });
      if (weeklyRows.length)
        check(await supabase.from('weekly_tasks').insert(weeklyRows));
    } else if (body.action === 'save_items' || body.action === 'save_item') {
      const incoming =
        body.action === 'save_items' && Array.isArray(body.items)
          ? (body.items as Array<Record<string, unknown>>)
          : [body];
      if (body.action === 'save_item' && !text(body.title).trim())
        return response({ error: '予定名を入力してください' }, { status: 400 });
      for (const item of incoming.slice(0, 50))
        await saveItem(supabase, user.id, item, now);
    } else if (body.action === 'toggle_favorite') {
      check(
        await supabase
          .from('tasks')
          .update({ favorite: Boolean(body.favorite) })
          .eq('user_id', user.id)
          .eq('id', integer(body.id)),
      );
    } else if (body.action === 'delete_item') {
      check(
        await supabase
          .from('tasks')
          .delete()
          .eq('user_id', user.id)
          .eq('id', integer(body.id)),
      );
    } else if (body.action === 'save_settings') {
      const dayStart = integer(body.dayStart, 510, 0, 1435);
      const requestedEnd = integer(body.dayEnd, 1290, 0, 2879);
      const dayEnd = Math.max(
        dayStart + 30,
        Math.min(
          dayStart + 1440,
          requestedEnd <= dayStart ? requestedEnd + 1440 : requestedEnd,
        ),
      );
      check(
        await supabase
          .from('user_settings')
          .upsert(
            {
              user_id: user.id,
              day_start: dayStart,
              day_end: dayEnd,
              updated_at: now,
            },
            { onConflict: 'user_id' },
          ),
      );
    } else return response({ error: '未対応の操作です' }, { status: 400 });

    return response(
      await readPlanner(supabase, user.id, planDate, '', date(body.weekKey)),
    );
  } catch (error) {
    return response(
      {
        error: error instanceof Error ? error.message : '保存できませんでした',
      },
      { status: 500 },
    );
  }
}

function metric(
  userId: string,
  planDate: string,
  tasks: ReturnType<typeof sanitizeTasks>,
  closed: boolean,
  now: string,
) {
  return {
    user_id: userId,
    plan_date: planDate,
    planned_minutes: tasks
      .filter((task) => !task.tomorrow)
      .reduce((sum, task) => sum + task.originalDuration, 0),
    actual_minutes: tasks.reduce((sum, task) => sum + task.actualMinutes, 0),
    task_count: tasks.length,
    weekday: weekday(planDate),
    is_closed: closed,
    updated_at: now,
  };
}

async function saveItem(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  item: Record<string, unknown>,
  now: string,
) {
  const title = text(item.title).trim().slice(0, 200);
  if (!title) return;
  const existing = check(
    await supabase
      .from('tasks')
      .select('id,recurrence,recurrence_days,favorite,use_count')
      .eq('user_id', userId)
      .eq('title', title)
      .maybeSingle(),
  ).data;
  const recurrence = ['none', 'daily', 'weekdays', 'custom'].includes(
    String(item.recurrence),
  )
    ? String(item.recurrence)
    : 'none';
  check(
    await supabase.from('tasks').upsert(
      {
        ...(existing?.id ? { id: existing.id } : {}),
        user_id: userId,
        title,
        duration: integer(item.duration, 45, 5, 720),
        priority: ['high', 'medium', 'low'].includes(String(item.priority))
          ? item.priority
          : 'medium',
        fixed_start:
          item.fixedStart === null || item.fixedStart === undefined
            ? null
            : integer(item.fixedStart, 0, 0, 2879),
        recurrence:
          recurrence === 'none' ? (existing?.recurrence ?? 'none') : recurrence,
        recurrence_days:
          recurrence === 'none'
            ? (existing?.recurrence_days ?? [])
            : Array.isArray(item.recurrenceDays)
              ? item.recurrenceDays
              : [],
        favorite: Boolean(item.favorite) || Boolean(existing?.favorite),
        use_count: (existing?.use_count ?? 0) + 1,
        last_used_at: now,
      },
      { onConflict: 'user_id,title' },
    ),
  );
}
