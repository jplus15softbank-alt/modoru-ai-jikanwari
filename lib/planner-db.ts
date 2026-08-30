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
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_planner_estimates_updated_at
      ON planner_estimates (updated_at)`),
    db.prepare('PRAGMA optimize'),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_weekly_tasks_week_key
      ON weekly_tasks (week_key)`),
    db.prepare(
      'INSERT OR IGNORE INTO planner_settings (id, day_start, day_end) VALUES (1, 510, 1290)',
    ),
  ]);
}
