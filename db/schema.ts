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
