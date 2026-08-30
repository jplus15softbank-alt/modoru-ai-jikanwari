export type Priority = 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'done' | 'skipped';
export type Recurrence = 'none' | 'daily' | 'weekdays' | 'custom';
export type Task = {
  id: number;
  title: string;
  duration: number;
  originalDuration: number;
  priority: Priority;
  fixed: boolean;
  flexible?: boolean;
  fixedStart?: number;
  windowStart?: number;
  windowEnd?: number;
  start: number;
  end: number;
  status: TaskStatus;
  shortened?: boolean;
  tomorrow?: boolean;
  changeReason?: string;
  actualMinutes?: number;
  startedAt?: string;
  isRunning?: boolean;
  completedAt?: string;
};
export type DurationEstimate = {
  title: string;
  sample_count: number;
  total_planned: number;
  total_actual: number;
  last_actual: number;
  updated_at: string;
};
export type WeeklyTask = {
  id: number;
  week_key: string;
  title: string;
  duration: number;
  priority: Priority;
  created_at: string;
};
export type SavedItem = {
  id: number;
  title: string;
  duration: number;
  priority: Priority;
  fixedStart: number | null;
  recurrence: Recurrence;
  recurrenceDays: number[];
  favorite: boolean;
  useCount: number;
};
export type PlannerSettings = { dayStart: number; dayEnd: number };
export type PlannerPayload = {
  items: Array<{
    id: number;
    title: string;
    duration: number;
    priority: Priority;
    fixed_start: number | null;
    recurrence: Recurrence;
    recurrence_days: string;
    favorite: number;
    use_count: number;
  }>;
  settings: { day_start: number; day_end: number };
  daily_plan: {
    plan_date: string;
    tasks_json: string;
    input_text: string;
    updated_at: string;
  } | null;
  previous_plan: {
    plan_date: string;
    tasks_json: string;
    input_text: string;
    updated_at: string;
  } | null;
  weekly_tasks: WeeklyTask[];
  estimates: DurationEstimate[];
};

export type PlannerView = 'today' | 'tasks' | 'plan' | 'settings' | 'now';
