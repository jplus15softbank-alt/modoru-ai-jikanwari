import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const plannerItems = sqliteTable('planner_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull().unique(),
  duration: integer('duration').notNull().default(45),
  priority: text('priority').notNull().default('medium'),
  fixedStart: integer('fixed_start'),
  recurrence: text('recurrence').notNull().default('none'),
  recurrenceDays: text('recurrence_days').notNull().default('[]'),
  favorite: integer('favorite', { mode: 'boolean' }).notNull().default(false),
  useCount: integer('use_count').notNull().default(1),
  lastUsedAt: text('last_used_at').notNull().default(''),
});

export const plannerSettings = sqliteTable('planner_settings', {
  id: integer('id').primaryKey(),
  dayStart: integer('day_start').notNull().default(510),
  dayEnd: integer('day_end').notNull().default(1290),
});

export const dailyPlans = sqliteTable('daily_plans', {
  planDate: text('plan_date').primaryKey(),
  tasksJson: text('tasks_json').notNull().default('[]'),
  inputText: text('input_text').notNull().default(''),
  updatedAt: text('updated_at').notNull().default(''),
});

export const weeklyTasks = sqliteTable('weekly_tasks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  weekKey: text('week_key').notNull(),
  title: text('title').notNull(),
  duration: integer('duration').notNull().default(45),
  priority: text('priority').notNull().default('medium'),
  createdAt: text('created_at').notNull().default(''),
});

export const plannerEstimates = sqliteTable('planner_estimates', {
  title: text('title').primaryKey(),
  sampleCount: integer('sample_count').notNull().default(0),
  totalPlanned: integer('total_planned').notNull().default(0),
  totalActual: integer('total_actual').notNull().default(0),
  lastActual: integer('last_actual').notNull().default(0),
  updatedAt: text('updated_at').notNull().default(''),
});

export const learningSettings = sqliteTable('learning_settings', {
  id: integer('id').primaryKey(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  updatedAt: text('updated_at').notNull().default(''),
});

export const taskEvents = sqliteTable('task_events', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  clientEventId: text('client_event_id').notNull().unique(),
  relatedEventId: text('related_event_id'),
  planDate: text('plan_date').notNull(),
  taskId: text('task_id').notNull(),
  taskGroupId: text('task_group_id').notNull(),
  title: text('title').notNull(),
  titleKey: text('title_key').notNull(),
  category: text('category').notNull().default('general'),
  priority: text('priority').notNull().default('medium'),
  deadline: text('deadline'),
  fixed: integer('fixed', { mode: 'boolean' }).notNull().default(false),
  plannedStart: integer('planned_start').notNull().default(0),
  plannedEnd: integer('planned_end').notNull().default(0),
  plannedMinutes: integer('planned_minutes').notNull().default(0),
  requestedMinutes: integer('requested_minutes').notNull().default(0),
  actualStartedAt: text('actual_started_at'),
  actualEndedAt: text('actual_ended_at'),
  activeMinutes: integer('active_minutes').notNull().default(0),
  continuousMinutes: integer('continuous_minutes').notNull().default(0),
  remainingMinutes: integer('remaining_minutes').notNull().default(0),
  outcome: text('outcome').notNull().default('scheduled'),
  stoppedEarly: integer('stopped_early', { mode: 'boolean' })
    .notNull()
    .default(false),
  skipped: integer('skipped', { mode: 'boolean' }).notNull().default(false),
  becameUnknown: integer('became_unknown', { mode: 'boolean' })
    .notNull()
    .default(false),
  finishedEarly: integer('finished_early', { mode: 'boolean' })
    .notNull()
    .default(false),
  overran: integer('overran', { mode: 'boolean' }).notNull().default(false),
  rescheduleCount: integer('reschedule_count').notNull().default(0),
  originalPosition: integer('original_position').notNull().default(0),
  changedPosition: integer('changed_position').notNull().default(0),
  changeReason: text('change_reason'),
  completedAfterReschedule: integer('completed_after_reschedule', {
    mode: 'boolean',
  })
    .notNull()
    .default(false),
  dayPlannedMinutes: integer('day_planned_minutes').notNull().default(0),
  dayActualMinutes: integer('day_actual_minutes').notNull().default(0),
  weekday: integer('weekday').notNull().default(0),
  timeBucket: text('time_bucket').notNull().default(''),
  dayTaskCount: integer('day_task_count').notNull().default(0),
  segmentIndex: integer('segment_index').notNull().default(1),
  segmentCount: integer('segment_count').notNull().default(1),
  eventType: text('event_type').notNull(),
  occurredAt: text('occurred_at').notNull(),
  contextJson: text('context_json').notNull().default('{}'),
});

export const dailyMetrics = sqliteTable('daily_metrics', {
  planDate: text('plan_date').primaryKey(),
  plannedMinutes: integer('planned_minutes').notNull().default(0),
  actualMinutes: integer('actual_minutes').notNull().default(0),
  taskCount: integer('task_count').notNull().default(0),
  weekday: integer('weekday').notNull().default(0),
  isClosed: integer('is_closed', { mode: 'boolean' }).notNull().default(false),
  updatedAt: text('updated_at').notNull().default(''),
});
