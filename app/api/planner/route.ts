import {
  type DailyPlanRow,
  type DurationEstimateRow,
  ensurePlannerSchema,
  getPlannerDb,
  type PlannerItemRow,
  type PlannerSettingsRow,
  type WeeklyTaskRow,
} from '@/lib/planner-db';

export const runtime = 'edge';

function asText(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function asPlanDate(value: unknown) {
  const date = asText(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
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
  ]);
  return {
    items: itemsResult.results,
    settings: settings ?? { id: 1, day_start: 510, day_end: 1290 },
    daily_plan: dailyPlan ?? null,
    previous_plan: previousPlan ?? null,
    weekly_tasks: weeklyResult.results,
    estimates: estimatesResult.results,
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

    if (body.action === 'save_weekly_task') {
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
      await db
        .prepare(`INSERT INTO daily_plans (plan_date, tasks_json, input_text, updated_at)
        VALUES (?, ?, ?, datetime('now'))
        ON CONFLICT(plan_date) DO UPDATE SET
          tasks_json = excluded.tasks_json,
          input_text = excluded.input_text,
          updated_at = datetime('now')`)
        .bind(planDate, JSON.stringify(tasks), inputText)
        .run();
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
