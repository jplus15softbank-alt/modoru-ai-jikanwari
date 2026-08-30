import type { Task } from '@/lib/planner-types';

export type DayStatusState =
  | 'ON_TRACK'
  | 'SLIGHTLY_BEHIND'
  | 'HEAVILY_BEHIND'
  | 'FREE_DAY'
  | 'FINISHED';

export type DayStatus = {
  state: DayStatusState;
  greeting: string;
  message: string;
};

function greetingForHour(hour: number) {
  if (hour < 5) return 'こんばんは';
  if (hour < 11) return 'おはようございます';
  if (hour < 17) return 'こんにちは';
  return 'こんばんは';
}

/**
 * tasks/activeTask から純粋に導出する表示用の状態。
 * buildSchedule 等のスケジューリングロジックには影響しない。
 */
export function deriveDayStatus(
  tasks: Task[],
  activeTask: Task | undefined,
  planningNow: number,
  hour: number,
): DayStatus {
  const greeting = greetingForHour(hour);
  if (tasks.length === 0) {
    return {
      state: 'FREE_DAY',
      greeting,
      message:
        '今日はまだ予定がありません。やりたいことを1つ入れてみましょう。',
    };
  }
  const remaining = tasks.filter(
    (task) => task.status === 'todo' && !task.tomorrow,
  );
  if (remaining.length === 0) {
    return {
      state: 'FINISHED',
      greeting,
      message: '今日の予定はここまでです。おつかれさまでした。',
    };
  }
  const overdueMinutes = activeTask
    ? Math.max(0, planningNow - activeTask.start)
    : 0;
  const pushedToTomorrow = tasks.filter((task) => task.tomorrow).length;
  if (overdueMinutes > 45 || pushedToTomorrow >= 2) {
    return {
      state: 'HEAVILY_BEHIND',
      greeting,
      message: '今日はかなり予定が変わりました。必要なものだけ残せます。',
    };
  }
  if (overdueMinutes > 10 || pushedToTomorrow === 1) {
    return {
      state: 'SLIGHTLY_BEHIND',
      greeting,
      message: '少し予定がずれています。今からでも整えられます。',
    };
  }
  return {
    state: 'ON_TRACK',
    greeting,
    message: '今日もあと少しです。順調に進んでいます。',
  };
}
