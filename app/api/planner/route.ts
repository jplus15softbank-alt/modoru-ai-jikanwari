import {
  type DailyMetricRow,
  type DailyPlanRow,
  type DurationEstimateRow,
  ensurePlannerSchema,
  getPlannerDb,
  type LearningSettingsRow,
  type PlannerItemRow,
  type PlannerSettingsRow,
  type TaskEventRow,
  type WeeklyTaskRow,
} from '@/lib/planner-db';
import {
  buildLearningSnapshot,
  inferTaskCategory,
  normalizeTaskKey,
} from '@/lib/planner-learning';

export const runtime = 'edge';

function asText(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function asPlanDate(value: unknown) {
  const date = asText(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
}

function asInteger(value: unknown, fallback = 0, min = 0, max = 1_000_000) {
  const number = Number(value);
  return Number.isFinite(number)
    ? Math.max(min, Math.min(max, Math.round(number)))
    : fallback;
}

function weekdayFromDate(planDate: string) {
  const [year, month, day] = planDate.split('-').map(Number);
  return new Date(year, month - 1, day).getDay();
}

const learningEventTypes = new Set([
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

function sanitizeLearningEvent(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const event = value as Record<string, unknown>;
  const clientEventId = asText(event.clientEventId).trim().slice(0, 120);
  const eventType = asText(event.eventType).trim().slice(0, 60);
  const planDate = asPlanDate(event.planDate);
  const title = asText(event.title).trim().slice(0, 200);
  if (!clientEventId || !learningEventTypes.has(eventType) || !planDate) {
    return null;
  }
  const plannedMinutes = asInteger(event.plannedMinutes, 0, 0, 1440);
  const activeMinutes = asInteger(event.activeMinutes, 0, 0, 2880);
  const remainingMinutes = asInteger(event.remainingMinutes, 0, 0, 1440);
  const taskId = asText(event.taskId).trim().slice(0, 120) || 'unknown';
  const taskGroupId = asText(event.taskGroupId).trim().slice(0, 160) || taskId;
  const outcome = asText(event.outcome).trim().slice(0, 40) || 'scheduled';
  const category =
    asText(event.category).trim().slice(0, 80) || inferTaskCategory(title);
  const context =
    event.context && typeof event.context === 'object' ? event.context : {};
  return {
    clientEventId,
    relatedEventId: asText(event.relatedEventId).trim().slice(0, 120) || null,
    planDate,
    taskId,
    taskGroupId,
    title,
    titleKey: normalizeTaskKey(title),
    category,
    priority: ['high', 'medium', 'low'].includes(String(event.priority))
      ? String(event.priority)
      : 'medium',
    deadline: asText(event.deadline).trim().slice(0, 40) || null,
    fixed: event.fixed ? 1 : 0,
    plannedStart: asInteger(event.plannedStart, 0, 0, 2879),
    plannedEnd: asInteger(event.plannedEnd, 0, 0, 2879),
    plannedMinutes,
    requestedMinutes: asInteger(
      event.requestedMinutes,
      plannedMinutes,
      0,
      1440,
    ),
    actualStartedAt: asText(event.actualStartedAt).trim().slice(0, 40) || null,
    actualEndedAt: asText(event.actualEndedAt).trim().slice(0, 40) || null,
    activeMinutes,
    continuousMinutes: asInteger(
      event.continuousMinutes,
      activeMinutes,
      0,
      1440,
    ),
    remainingMinutes,
    outcome,
    stoppedEarly: event.stoppedEarly ? 1 : 0,
    skipped: event.skipped ? 1 : 0,
    becameUnknown: event.becameUnknown ? 1 : 0,
    finishedEarly:
      typeof event.finishedEarly === 'boolean'
        ? event.finishedEarly
          ? 1
          : 0
        : activeMinutes > 0 && activeMinutes + 5 < plannedMinutes
          ? 1
          : 0,
    overran:
      typeof event.overran === 'boolean'
        ? event.overran
          ? 1
          : 0
        : activeMinutes > plannedMinutes + 5
          ? 1
          : 0,
    rescheduleCount: asInteger(event.rescheduleCount, 0, 0, 1000),
    originalPosition: asInteger(event.originalPosition, 0, 0, 2879),
    changedPosition: asInteger(event.changedPosition, 0, 0, 2879),
    changeReason: asText(event.changeReason).trim().slice(0, 500) || null,
    completedAfterReschedule: event.completedAfterReschedule ? 1 : 0,
    dayPlannedMinutes: asInteger(event.dayPlannedMinutes, 0, 0, 20_000),
    dayActualMinutes: asInteger(event.dayActualMinutes, 0, 0, 20_000),
    weekday: weekdayFromDate(planDate),
    timeBucket: asText(event.timeBucket).trim().slice(0, 20),
    dayTaskCount: asInteger(event.dayTaskCount, 0, 0, 100),
    dayClosed: event.dayClosed ? 1 : 0,
    segmentIndex: asInteger(event.segmentIndex, 1, 1, 100),
    segmentCount: asInteger(event.segmentCount, 1, 1, 100),
    eventType,
    occurredAt:
      asText(event.occurredAt).trim().slice(0, 40) || new Date().toISOString(),
    contextJson: JSON.stringify(context).slice(0, 4000),
  };
}

function learningEventStatement(
  db: D1Database,
  event: NonNullable<ReturnType<typeof sanitizeLearningEvent>>,
) {
  return db
    .prepare(`INSERT OR IGNORE INTO task_events (
      client_event_id, related_event_id, plan_date, task_id, task_group_id,
      title, title_key, category, priority, deadline, fixed, planned_start,
      planned_end, planned_minutes, requested_minutes, actual_started_at,
      actual_ended_at, active_minutes, continuous_minutes, remaining_minutes,
      outcome, stopped_early, skipped, became_unknown, finished_early, overran,
      reschedule_count, original_position, changed_position, change_reason,
      completed_after_reschedule, day_planned_minutes, day_actual_minutes,
      weekday, time_bucket, day_task_count, segment_index, segment_count,
      event_type, occurred_at, context_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      event.clientEventId,
      event.relatedEventId,
      event.planDate,
      event.taskId,
      event.taskGroupId,
      event.title,
      event.titleKey,
      event.category,
      event.priority,
      event.deadline,
      event.fixed,
      event.plannedStart,
      event.plannedEnd,
      event.plannedMinutes,
      event.requestedMinutes,
      event.actualStartedAt,
      event.actualEndedAt,
      event.activeMinutes,
      event.continuousMinutes,
      event.remainingMinutes,
      event.outcome,
      event.stoppedEarly,
      event.skipped,
      event.becameUnknown,
      event.finishedEarly,
      event.overran,
      event.rescheduleCount,
      event.originalPosition,
      event.changedPosition,
      event.changeReason,
      event.completedAfterReschedule,
      event.dayPlannedMinutes,
      event.dayActualMinutes,
      event.weekday,
      event.timeBucket,
      event.dayTaskCount,
      event.segmentIndex,
      event.segmentCount,
      event.eventType,
      event.occurredAt,
      event.contextJson,
    );
}

function sanitizePlanTasks(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 100).flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const task = entry as Record<string, unknown>;
    const title = asText(task.title).trim().slice(0, 200);
    if (!title) return [];
    const priority = ['high', 'medium', 'low'].includes(String(task.priority))
      ? String(task.priority)
      : 'medium';
    const status = ['todo', 'done', 'skipped'].includes(String(task.status))
      ? String(task.status)
      : 'todo';
    const duration = Math.max(5, Math.min(720, Number(task.duration) || 45));
    const originalDuration = Math.max(
      5,
      Math.min(720, Number(task.originalDuration) || duration),
    );
    const fixedStart = Number.isFinite(Number(task.fixedStart))
      ? Number(task.fixedStart)
      : undefined;
    return [
      {
        id: Number(task.id) || 0,
        title,
        duration,
        originalDuration,
        priority,
        fixed: Boolean(task.fixed),
        ...(fixedStart === undefined ? {} : { fixedStart }),
        start: Math.max(0, Math.min(2879, Number(task.start) || 0)),
        end: Math.max(0, Math.min(2879, Number(task.end) || duration)),
        status,
        shortened: Boolean(task.shortened),
        tomorrow: Boolean(task.tomorrow),
        flexible: Boolean(task.flexible),
        ...(Number.isFinite(Number(task.windowStart))
          ? { windowStart: Number(task.windowStart) }
          : {}),
        ...(Number.isFinite(Number(task.windowEnd))
          ? { windowEnd: Number(task.windowEnd) }
          : {}),
        ...(asText(task.changeReason)
          ? { changeReason: asText(task.changeReason).slice(0, 300) }
          : {}),
        actualMinutes: Math.max(
          0,
          Math.min(2880, Number(task.actualMinutes) || 0),
        ),
        ...(asText(task.startedAt)
          ? { startedAt: asText(task.startedAt).slice(0, 40) }
          : {}),
        isRunning: Boolean(task.isRunning),
        ...(asText(task.completedAt)
          ? { completedAt: asText(task.completedAt).slice(0, 40) }
          : {}),
        ...(asText(task.firstStartedAt)
          ? { firstStartedAt: asText(task.firstStartedAt).slice(0, 40) }
          : {}),
        ...(asText(task.instanceId)
          ? { instanceId: asText(task.instanceId).slice(0, 160) }
          : {}),
        ...(asText(task.category)
          ? { category: asText(task.category).slice(0, 80) }
          : {}),
        ...(asText(task.deadline)
          ? { deadline: asText(task.deadline).slice(0, 40) }
          : {}),
        ...(Number.isFinite(Number(task.originalStart))
          ? { originalStart: Number(task.originalStart) }
          : {}),
        rescheduleCount: asInteger(task.rescheduleCount, 0, 0, 1000),
        learningAdjusted: Boolean(task.learningAdjusted),
        requestedDuration: asInteger(
          task.requestedDuration,
          originalDuration,
          5,
          1440,
        ),
        ...(Number.isFinite(Number(task.learnedPreferredStart))
          ? { learnedPreferredStart: Number(task.learnedPreferredStart) }
          : {}),
        ...(Number.isFinite(Number(task.learnedPreferredEnd))
          ? { learnedPreferredEnd: Number(task.learnedPreferredEnd) }
          : {}),
        segmentIndex: asInteger(task.segmentIndex, 1, 1, 100),
        segmentCount: asInteger(task.segmentCount, 1, 1, 100),
      },
    ];
  });
}

async function readPlanner(planDate = '', previousDate = '', weekKey = '') {
  const db = getPlannerDb();
  await ensurePlannerSchema(db);
  const [
    itemsResult,
    settings,
    dailyPlan,
    previousPlan,
    weeklyResult,
    estimatesResult,
    learningSettings,
    eventsResult,
    dailyMetricsResult,
  ] = await Promise.all([
    db
      .prepare(`SELECT id, title, duration, priority, fixed_start, recurrence, recurrence_days,
      favorite, use_count, last_used_at
      FROM planner_items
      ORDER BY favorite DESC, use_count DESC, last_used_at DESC
      LIMIT 20`)
      .all<PlannerItemRow>(),
    db
      .prepare(
        'SELECT id, day_start, day_end FROM planner_settings WHERE id = 1',
      )
      .first<PlannerSettingsRow>(),
    planDate
      ? db
          .prepare(
            'SELECT plan_date, tasks_json, input_text, updated_at FROM daily_plans WHERE plan_date = ?',
          )
          .bind(planDate)
          .first<DailyPlanRow>()
      : Promise.resolve(null),
    previousDate
      ? db
          .prepare(
            'SELECT plan_date, tasks_json, input_text, updated_at FROM daily_plans WHERE plan_date = ?',
          )
          .bind(previousDate)
          .first<DailyPlanRow>()
      : Promise.resolve(null),
    weekKey
      ? db
          .prepare(`SELECT id, week_key, title, duration, priority, created_at
              FROM weekly_tasks WHERE week_key = ? ORDER BY created_at DESC, id DESC`)
          .bind(weekKey)
          .all<WeeklyTaskRow>()
      : Promise.resolve({ results: [] as WeeklyTaskRow[] }),
    db
      .prepare(`SELECT title, sample_count, total_planned, total_actual, last_actual, updated_at
          FROM planner_estimates ORDER BY updated_at DESC LIMIT 100`)
      .all<DurationEstimateRow>(),
    db
      .prepare(
        'SELECT id, enabled, updated_at FROM learning_settings WHERE id = 1',
      )
      .first<LearningSettingsRow>(),
    db
      .prepare(`SELECT client_event_id, related_event_id, task_group_id, title,
        title_key, category, planned_minutes, requested_minutes, active_minutes,
        continuous_minutes, outcome, event_type, time_bucket, segment_index,
        segment_count, occurred_at
        FROM task_events ORDER BY occurred_at DESC LIMIT 1200`)
      .all<TaskEventRow>(),
    db
      .prepare(`SELECT plan_date, planned_minutes, actual_minutes, task_count, is_closed
        FROM daily_metrics ORDER BY plan_date DESC LIMIT 180`)
      .all<DailyMetricRow>(),
  ]);
  return {
    items: itemsResult.results,
    settings: settings ?? { id: 1, day_start: 510, day_end: 1290 },
    daily_plan: dailyPlan ?? null,
    previous_plan: previousPlan ?? null,
    weekly_tasks: weeklyResult.results,
    estimates: estimatesResult.results,
    learning: buildLearningSnapshot(
      eventsResult.results,
      dailyMetricsResult.results,
      Boolean(learningSettings?.enabled ?? 1),
    ),
  };
}

export async function GET(request: Request) {
  try {
    const planDate = asPlanDate(new URL(request.url).searchParams.get('date'));
    const previousDate = asPlanDate(
      new URL(request.url).searchParams.get('previousDate'),
    );
    const weekKey = asPlanDate(
      new URL(request.url).searchParams.get('weekKey'),
    );
    return Response.json(await readPlanner(planDate, previousDate, weekKey));
  } catch (error) {
    return Response.json(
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
    const body = (await request.json()) as Record<string, unknown>;
    const db = getPlannerDb();
    await ensurePlannerSchema(db);
    const planDate = asPlanDate(body.date);

    if (body.action === 'log_events') {
      const events = (Array.isArray(body.events) ? body.events : [])
        .slice(0, 100)
        .map(sanitizeLearningEvent)
        .filter(
          (
            event,
          ): event is NonNullable<ReturnType<typeof sanitizeLearningEvent>> =>
            Boolean(event),
        );
      const metricEvents = new Map<string, (typeof events)[number]>();
      for (const event of events) metricEvents.set(event.planDate, event);
      const statements = [
        ...events.map((event) => learningEventStatement(db, event)),
        ...[...metricEvents.values()].map((event) =>
          db
            .prepare(`INSERT INTO daily_metrics
              (plan_date, planned_minutes, actual_minutes, task_count, weekday, is_closed, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
              ON CONFLICT(plan_date) DO UPDATE SET
                planned_minutes = excluded.planned_minutes,
                actual_minutes = excluded.actual_minutes,
                task_count = excluded.task_count,
                weekday = excluded.weekday,
                is_closed = MAX(daily_metrics.is_closed, excluded.is_closed),
                updated_at = datetime('now')`)
            .bind(
              event.planDate,
              event.dayPlannedMinutes,
              event.dayActualMinutes,
              event.dayTaskCount,
              event.weekday,
              event.dayClosed,
            ),
        ),
      ];
      if (statements.length) await db.batch(statements);
      if (!body.returnLearning) return Response.json({ ok: true });
    } else if (body.action === 'save_learning_settings') {
      await db
        .prepare(`INSERT INTO learning_settings (id, enabled, updated_at)
          VALUES (1, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET
            enabled = excluded.enabled,
            updated_at = datetime('now')`)
        .bind(body.enabled ? 1 : 0)
        .run();
    } else if (body.action === 'save_weekly_task') {
      const weekKey = asPlanDate(body.weekKey);
      const title = asText(body.title).trim().slice(0, 200);
      if (!weekKey || !title) {
        return Response.json(
          { error: '今週の予定を入力してください' },
          { status: 400 },
        );
      }
      const duration = Math.max(5, Math.min(720, Number(body.duration) || 45));
      const priority = ['high', 'medium', 'low'].includes(String(body.priority))
        ? String(body.priority)
        : 'medium';
      await db
        .prepare(`INSERT INTO weekly_tasks
          (week_key, title, duration, priority, created_at)
          VALUES (?, ?, ?, ?, datetime('now'))`)
        .bind(weekKey, title, duration, priority)
        .run();
    } else if (body.action === 'delete_weekly_task') {
      await db
        .prepare('DELETE FROM weekly_tasks WHERE id = ?')
        .bind(Number(body.id))
        .run();
    } else if (body.action === 'save_plan') {
      if (!planDate) {
        return Response.json(
          { error: '日付が正しくありません' },
          { status: 400 },
        );
      }
      const tasks = sanitizePlanTasks(body.tasks);
      const inputText = asText(body.inputText).slice(0, 20_000);
      const plannedMinutes = tasks
        .filter((task) => !task.tomorrow)
        .reduce((sum, task) => sum + task.originalDuration, 0);
      const actualMinutes = tasks.reduce(
        (sum, task) => sum + task.actualMinutes,
        0,
      );
      await db.batch([
        db
          .prepare(`INSERT INTO daily_plans (plan_date, tasks_json, input_text, updated_at)
          VALUES (?, ?, ?, datetime('now'))
          ON CONFLICT(plan_date) DO UPDATE SET
            tasks_json = excluded.tasks_json,
            input_text = excluded.input_text,
            updated_at = datetime('now')`)
          .bind(planDate, JSON.stringify(tasks), inputText),
        db
          .prepare(`INSERT INTO daily_metrics
            (plan_date, planned_minutes, actual_minutes, task_count, weekday, is_closed, updated_at)
            VALUES (?, ?, ?, ?, ?, 0, datetime('now'))
            ON CONFLICT(plan_date) DO UPDATE SET
              planned_minutes = excluded.planned_minutes,
              actual_minutes = excluded.actual_minutes,
              task_count = excluded.task_count,
              weekday = excluded.weekday,
              updated_at = datetime('now')`)
          .bind(
            planDate,
            plannedMinutes,
            actualMinutes,
            tasks.length,
            weekdayFromDate(planDate),
          ),
      ]);
    } else if (body.action === 'record_actual') {
      const title = asText(body.title).trim().slice(0, 200);
      if (!title) {
        return Response.json(
          { error: '予定名が正しくありません' },
          { status: 400 },
        );
      }
      const planned = Math.max(5, Math.min(720, Number(body.planned) || 45));
      const actual = Math.max(
        1,
        Math.min(1440, Number(body.actual) || planned),
      );
      await db
        .prepare(`INSERT INTO planner_estimates
          (title, sample_count, total_planned, total_actual, last_actual, updated_at)
          VALUES (?, 1, ?, ?, ?, datetime('now'))
          ON CONFLICT(title) DO UPDATE SET
            sample_count = planner_estimates.sample_count + 1,
            total_planned = planner_estimates.total_planned + excluded.total_planned,
            total_actual = planner_estimates.total_actual + excluded.total_actual,
            last_actual = excluded.last_actual,
            updated_at = datetime('now')`)
        .bind(title, planned, actual, actual)
        .run();
    } else if (body.action === 'organize_day') {
      const currentDate = asPlanDate(body.currentDate);
      const nextDate = asPlanDate(body.nextDate);
      if (!currentDate || !nextDate) {
        return Response.json(
          { error: '整理する日付が正しくありません' },
          { status: 400 },
        );
      }
      const currentTasks = sanitizePlanTasks(body.currentTasks);
      const nextTasks = sanitizePlanTasks(body.nextTasks);
      const currentInput = asText(body.currentInput).slice(0, 20_000);
      const nextInput = asText(body.nextInput).slice(0, 20_000);
      const weeklyMoves = Array.isArray(body.weeklyMoves)
        ? (body.weeklyMoves as Array<Record<string, unknown>>).slice(0, 50)
        : [];
      const statements = [
        db
          .prepare(`INSERT INTO daily_plans (plan_date, tasks_json, input_text, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(plan_date) DO UPDATE SET
              tasks_json = excluded.tasks_json,
              input_text = excluded.input_text,
              updated_at = datetime('now')`)
          .bind(currentDate, JSON.stringify(currentTasks), currentInput),
        db
          .prepare(`INSERT INTO daily_plans (plan_date, tasks_json, input_text, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(plan_date) DO UPDATE SET
              tasks_json = excluded.tasks_json,
              input_text = excluded.input_text,
              updated_at = datetime('now')`)
          .bind(nextDate, JSON.stringify(nextTasks), nextInput),
        db
          .prepare(`INSERT INTO daily_metrics
            (plan_date, planned_minutes, actual_minutes, task_count, weekday, is_closed, updated_at)
            VALUES (?, ?, ?, ?, ?, 1, datetime('now'))
            ON CONFLICT(plan_date) DO UPDATE SET
              planned_minutes = excluded.planned_minutes,
              actual_minutes = excluded.actual_minutes,
              task_count = excluded.task_count,
              weekday = excluded.weekday,
              is_closed = 1,
              updated_at = datetime('now')`)
          .bind(
            currentDate,
            currentTasks
              .filter((task) => !task.tomorrow)
              .reduce((sum, task) => sum + task.originalDuration, 0),
            currentTasks.reduce((sum, task) => sum + task.actualMinutes, 0),
            currentTasks.length,
            weekdayFromDate(currentDate),
          ),
        db
          .prepare(`INSERT INTO daily_metrics
            (plan_date, planned_minutes, actual_minutes, task_count, weekday, is_closed, updated_at)
            VALUES (?, ?, ?, ?, ?, 0, datetime('now'))
            ON CONFLICT(plan_date) DO UPDATE SET
              planned_minutes = excluded.planned_minutes,
              actual_minutes = excluded.actual_minutes,
              task_count = excluded.task_count,
              weekday = excluded.weekday,
              updated_at = datetime('now')`)
          .bind(
            nextDate,
            nextTasks
              .filter((task) => !task.tomorrow)
              .reduce((sum, task) => sum + task.originalDuration, 0),
            nextTasks.reduce((sum, task) => sum + task.actualMinutes, 0),
            nextTasks.length,
            weekdayFromDate(nextDate),
          ),
        ...weeklyMoves.flatMap((item) => {
          const title = asText(item.title).trim().slice(0, 200);
          if (!title) return [];
          const weekKey = asPlanDate(item.weekKey);
          if (!weekKey) return [];
          const duration = Math.max(
            5,
            Math.min(720, Number(item.duration) || 45),
          );
          const priority = ['high', 'medium', 'low'].includes(
            String(item.priority),
          )
            ? String(item.priority)
            : 'medium';
          return [
            db
              .prepare(`INSERT INTO weekly_tasks
                (week_key, title, duration, priority, created_at)
                VALUES (?, ?, ?, ?, datetime('now'))`)
              .bind(weekKey, title, duration, priority),
          ];
        }),
      ];
      await db.batch(statements);
    } else if (body.action === 'save_items') {
      const incoming = Array.isArray(body.items)
        ? (body.items as Array<Record<string, unknown>>)
        : [];
      const statements = incoming
        .map((item) => {
          const title = asText(item.title).trim();
          const duration = Math.max(
            5,
            Math.min(720, Number(item.duration) || 45),
          );
          const priority = ['high', 'medium', 'low'].includes(
            String(item.priority),
          )
            ? String(item.priority)
            : 'medium';
          const fixedStart =
            item.fixedStart === null || item.fixedStart === undefined
              ? null
              : Number(item.fixedStart);
          return db
            .prepare(`INSERT INTO planner_items
          (title, duration, priority, fixed_start, recurrence, recurrence_days, favorite, use_count, last_used_at)
          VALUES (?, ?, ?, ?, 'none', '[]', 0, 1, datetime('now'))
          ON CONFLICT(title) DO UPDATE SET
            duration = excluded.duration,
            priority = excluded.priority,
            fixed_start = excluded.fixed_start,
            use_count = planner_items.use_count + 1,
            last_used_at = datetime('now')`)
            .bind(title, duration, priority, fixedStart);
        })
        .filter((_, index) => asText(incoming[index]?.title).trim());
      if (statements.length) await db.batch(statements);
    } else if (body.action === 'save_item') {
      const title = asText(body.title).trim();
      if (!title)
        return Response.json(
          { error: '予定名を入力してください' },
          { status: 400 },
        );
      const duration = Math.max(5, Math.min(720, Number(body.duration) || 45));
      const priority = ['high', 'medium', 'low'].includes(String(body.priority))
        ? String(body.priority)
        : 'medium';
      const fixedStart =
        body.fixedStart === null || body.fixedStart === undefined
          ? null
          : Number(body.fixedStart);
      const recurrence = ['none', 'daily', 'weekdays', 'custom'].includes(
        String(body.recurrence),
      )
        ? String(body.recurrence)
        : 'none';
      const recurrenceDays = Array.isArray(body.recurrenceDays)
        ? JSON.stringify(body.recurrenceDays)
        : '[]';
      const favorite = body.favorite ? 1 : 0;
      await db
        .prepare(`INSERT INTO planner_items
        (title, duration, priority, fixed_start, recurrence, recurrence_days, favorite, use_count, last_used_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
        ON CONFLICT(title) DO UPDATE SET
          duration = excluded.duration,
          priority = excluded.priority,
          fixed_start = excluded.fixed_start,
          recurrence = CASE WHEN excluded.recurrence = 'none' THEN planner_items.recurrence ELSE excluded.recurrence END,
          recurrence_days = CASE WHEN excluded.recurrence = 'none' THEN planner_items.recurrence_days ELSE excluded.recurrence_days END,
          favorite = CASE WHEN excluded.favorite = 1 THEN 1 ELSE planner_items.favorite END,
          use_count = planner_items.use_count + 1,
          last_used_at = datetime('now')`)
        .bind(
          title,
          duration,
          priority,
          fixedStart,
          recurrence,
          recurrenceDays,
          favorite,
        )
        .run();
    } else if (body.action === 'toggle_favorite') {
      await db
        .prepare('UPDATE planner_items SET favorite = ? WHERE id = ?')
        .bind(body.favorite ? 1 : 0, Number(body.id))
        .run();
    } else if (body.action === 'delete_item') {
      await db
        .prepare('DELETE FROM planner_items WHERE id = ?')
        .bind(Number(body.id))
        .run();
    } else if (body.action === 'save_settings') {
      const dayStart = Math.max(
        0,
        Math.min(1435, Number(body.dayStart) || 510),
      );
      const requestedEnd = Math.max(
        0,
        Math.min(2879, Number(body.dayEnd) || 1290),
      );
      const overnightEnd =
        requestedEnd <= dayStart ? requestedEnd + 1440 : requestedEnd;
      const dayEnd = Math.max(
        dayStart + 30,
        Math.min(dayStart + 1440, overnightEnd),
      );
      await db
        .prepare(`INSERT INTO planner_settings (id, day_start, day_end) VALUES (1, ?, ?)
        ON CONFLICT(id) DO UPDATE SET day_start = excluded.day_start, day_end = excluded.day_end`)
        .bind(dayStart, dayEnd)
        .run();
    } else {
      return Response.json({ error: '未対応の操作です' }, { status: 400 });
    }

    return Response.json(
      await readPlanner(planDate, '', asPlanDate(body.weekKey)),
    );
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : '保存できませんでした',
      },
      { status: 500 },
    );
  }
}
