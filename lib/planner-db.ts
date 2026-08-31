import { env } from 'cloudflare:workers';

export type PlannerItemRow = {
  id: number;
  title: string;
  duration: number;
  priority: 'high' | 'medium' | 'low';
  fixed_start: number | null;
  recurrence: 'none' | 'daily' | 'weekdays' | 'custom';
  recurrence_days: string;
  favorite: number;
  use_count: number;
  last_used_at: string;
};

export type PlannerSettingsRow = {
  id: number;
  day_start: number;
  day_end: number;
};

export type DailyPlanRow = {
  plan_date: string;
  tasks_json: string;
  input_text: string;
  updated_at: string;
};

export type WeeklyTaskRow = {
  id: number;
  week_key: string;
  title: string;
  duration: number;
  priority: 'high' | 'medium' | 'low';
  created_at: string;
};

export type DurationEstimateRow = {
  title: string;
  sample_count: number;
  total_planned: number;
  total_actual: number;
  last_actual: number;
  updated_at: string;
};

export type LearningSettingsRow = {
  id: number;
  enabled: number;
  updated_at: string;
};

export type TaskEventRow = {
  client_event_id: string;
  related_event_id: string | null;
  task_group_id: string;
  title: string;
  title_key: string;
  category: string;
  planned_minutes: number;
  requested_minutes: number;
  active_minutes: number;
  continuous_minutes: number;
  outcome: string;
  event_type: string;
  time_bucket: string;
  segment_index: number;
  segment_count: number;
  occurred_at: string;
};

export type DailyMetricRow = {
  plan_date: string;
  planned_minutes: number;
  actual_minutes: number;
  task_count: number;
  is_closed: number;
};

export function getPlannerDb() {
  return (env as unknown as { DB: D1Database }).DB;
}

export async function ensurePlannerSchema(db: D1Database) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS planner_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL UNIQUE,
      duration INTEGER NOT NULL DEFAULT 45,
      priority TEXT NOT NULL DEFAULT 'medium',
      fixed_start INTEGER,
      recurrence TEXT NOT NULL DEFAULT 'none',
      recurrence_days TEXT NOT NULL DEFAULT '[]',
      favorite INTEGER NOT NULL DEFAULT 0,
      use_count INTEGER NOT NULL DEFAULT 1,
      last_used_at TEXT NOT NULL DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS planner_settings (
      id INTEGER PRIMARY KEY,
      day_start INTEGER NOT NULL DEFAULT 510,
      day_end INTEGER NOT NULL DEFAULT 1290
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS daily_plans (
      plan_date TEXT PRIMARY KEY,
      tasks_json TEXT NOT NULL DEFAULT '[]',
      input_text TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS weekly_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_key TEXT NOT NULL,
      title TEXT NOT NULL,
      duration INTEGER NOT NULL DEFAULT 45,
      priority TEXT NOT NULL DEFAULT 'medium',
      created_at TEXT NOT NULL DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS planner_estimates (
      title TEXT PRIMARY KEY,
      sample_count INTEGER NOT NULL DEFAULT 0,
      total_planned INTEGER NOT NULL DEFAULT 0,
      total_actual INTEGER NOT NULL DEFAULT 0,
      last_actual INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS learning_settings (
      id INTEGER PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS task_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_event_id TEXT NOT NULL UNIQUE,
      related_event_id TEXT,
      plan_date TEXT NOT NULL,
      task_id TEXT NOT NULL,
      task_group_id TEXT NOT NULL,
      title TEXT NOT NULL,
      title_key TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      priority TEXT NOT NULL DEFAULT 'medium',
      deadline TEXT,
      fixed INTEGER NOT NULL DEFAULT 0,
      planned_start INTEGER NOT NULL DEFAULT 0,
      planned_end INTEGER NOT NULL DEFAULT 0,
      planned_minutes INTEGER NOT NULL DEFAULT 0,
      requested_minutes INTEGER NOT NULL DEFAULT 0,
      actual_started_at TEXT,
      actual_ended_at TEXT,
      active_minutes INTEGER NOT NULL DEFAULT 0,
      continuous_minutes INTEGER NOT NULL DEFAULT 0,
      remaining_minutes INTEGER NOT NULL DEFAULT 0,
      outcome TEXT NOT NULL DEFAULT 'scheduled',
      stopped_early INTEGER NOT NULL DEFAULT 0,
      skipped INTEGER NOT NULL DEFAULT 0,
      became_unknown INTEGER NOT NULL DEFAULT 0,
      finished_early INTEGER NOT NULL DEFAULT 0,
      overran INTEGER NOT NULL DEFAULT 0,
      reschedule_count INTEGER NOT NULL DEFAULT 0,
      original_position INTEGER NOT NULL DEFAULT 0,
      changed_position INTEGER NOT NULL DEFAULT 0,
      change_reason TEXT,
      completed_after_reschedule INTEGER NOT NULL DEFAULT 0,
      day_planned_minutes INTEGER NOT NULL DEFAULT 0,
      day_actual_minutes INTEGER NOT NULL DEFAULT 0,
      weekday INTEGER NOT NULL DEFAULT 0,
      time_bucket TEXT NOT NULL DEFAULT '',
      day_task_count INTEGER NOT NULL DEFAULT 0,
      segment_index INTEGER NOT NULL DEFAULT 1,
      segment_count INTEGER NOT NULL DEFAULT 1,
      event_type TEXT NOT NULL,
      occurred_at TEXT NOT NULL,
      context_json TEXT NOT NULL DEFAULT '{}'
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS daily_metrics (
      plan_date TEXT PRIMARY KEY,
      planned_minutes INTEGER NOT NULL DEFAULT 0,
      actual_minutes INTEGER NOT NULL DEFAULT 0,
      task_count INTEGER NOT NULL DEFAULT 0,
      weekday INTEGER NOT NULL DEFAULT 0,
      is_closed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT ''
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_planner_estimates_updated_at
      ON planner_estimates (updated_at)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_task_events_title_occurred
      ON task_events (title_key, occurred_at)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_task_events_date_type
      ON task_events (plan_date, event_type)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_task_events_category_bucket
      ON task_events (category, time_bucket)`),
    db.prepare('PRAGMA optimize'),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_weekly_tasks_week_key
      ON weekly_tasks (week_key)`),
    db.prepare(
      'INSERT OR IGNORE INTO planner_settings (id, day_start, day_end) VALUES (1, 510, 1290)',
    ),
    db.prepare(
      "INSERT OR IGNORE INTO learning_settings (id, enabled, updated_at) VALUES (1, 1, datetime('now'))",
    ),
  ]);
}
