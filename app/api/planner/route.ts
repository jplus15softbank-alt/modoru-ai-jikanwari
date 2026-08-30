import {
  ensurePlannerSchema,
  getPlannerDb,
  type PlannerItemRow,
  type PlannerSettingsRow,
} from '@/lib/planner-db';

export const runtime = 'edge';

function asText(value: unknown) {
  return typeof value === 'string' ? value : '';
}

async function readPlanner() {
  const db = getPlannerDb();
  await ensurePlannerSchema(db);
  const [itemsResult, settings] = await Promise.all([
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
  ]);
  return {
    items: itemsResult.results,
    settings: settings ?? { id: 1, day_start: 510, day_end: 1290 },
  };
}

export async function GET() {
  try {
    return Response.json(await readPlanner());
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

    if (body.action === 'save_items') {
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

    return Response.json(await readPlanner());
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : '保存できませんでした',
      },
      { status: 500 },
    );
  }
}
