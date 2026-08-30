'use client';

import {
  ChevronRight,
  Inbox,
  Lock,
  Pencil,
  Play,
  Plus,
  Repeat2,
  SkipForward,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toTime } from '@/lib/planner-utils';
import type { Task } from '@/lib/planner-types';

function TaskRow({
  task,
  favorite,
  onEdit,
  onFavorite,
  onStart,
}: {
  task: Task;
  favorite: boolean;
  onEdit: () => void;
  onFavorite: () => void;
  onStart?: () => void;
}) {
  const done = task.status === 'done';
  const skipped = task.status === 'skipped';
  return (
    <div
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-2xl border border-ink/7 bg-surface px-3.5 py-3',
        done && 'opacity-55',
        skipped && 'border-dashed bg-ink/[0.025] opacity-65',
      )}
    >
      <span className="w-11 shrink-0 font-mono text-[11px] text-ink/45">
        {task.tomorrow ? '明日' : toTime(task.start)}
      </span>
      {task.status === 'todo' && onStart && (
        <button
          aria-label={`${task.title}を今から始める`}
          onClick={onStart}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-mint-soft text-mint-dark transition hover:bg-mint/20"
        >
          <Play className="size-3.5 fill-current" />
        </button>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span
            className={cn(
              'truncate text-[13px] font-semibold text-ink',
              (done || skipped) && 'line-through',
              skipped && 'decoration-dashed',
            )}
          >
            {task.title}
          </span>
          {skipped && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-ink/8 px-1.5 py-0.5 text-[9px] font-bold text-ink/55">
              <SkipForward className="size-2.5" /> スキップ
            </span>
          )}
          {task.fixed && <Lock className="size-3 shrink-0 text-ink/30" />}
        </span>
        <span className="mt-0.5 block text-[10px] text-text-muted">
          {task.duration}分・
          {task.priority === 'high'
            ? '大事'
            : task.priority === 'low'
              ? 'あとで'
              : '通常'}
          {(task.actualMinutes ?? 0) > 0 && `・実績${task.actualMinutes}分`}
        </span>
      </span>
      <button
        aria-label="所要時間を編集"
        onClick={onEdit}
        className="grid size-9 shrink-0 place-items-center rounded-full text-ink/28 transition hover:bg-ink/5 hover:text-ink"
      >
        <Pencil className="size-3.5" />
      </button>
      <button
        aria-label={favorite ? '定番から外す' : '定番に保存'}
        onClick={onFavorite}
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-full transition hover:bg-sun/15',
          favorite ? 'text-sun-dark' : 'text-ink/25 hover:text-sun-dark',
        )}
      >
        <Star className={cn('size-3.5', favorite && 'fill-current')} />
      </button>
    </div>
  );
}

export function TasksScreen({
  tasks,
  favoriteTitles,
  weeklyCount,
  onEdit,
  onFavorite,
  onStart,
  onOpenQuickAdd,
  onOpenWeekly,
  onOpenRoutine,
}: {
  tasks: Task[];
  favoriteTitles: Set<string>;
  weeklyCount: number;
  onEdit: (task: Task) => void;
  onFavorite: (task: Task) => void;
  onStart?: (task: Task) => void;
  onOpenQuickAdd: () => void;
  onOpenWeekly: () => void;
  onOpenRoutine: () => void;
}) {
  const todoTasks = tasks.filter(
    (task) => task.status === 'todo' && !task.tomorrow,
  );
  const tomorrowTasks = tasks.filter((task) => task.tomorrow);
  const completedTasks = tasks.filter((task) => task.status === 'done');
  const skippedTasks = tasks.filter((task) => task.status === 'skipped');

  return (
    <div className="mx-auto max-w-[640px] px-4 pb-28 pt-6 sm:px-6">
      <div className="flex items-center justify-between">
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-ink">
          Tasks
        </h1>
        <button
          onClick={onOpenQuickAdd}
          className="flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[12px] font-bold text-white transition hover:bg-ink/88"
        >
          <Plus className="size-3.5" /> 追加
        </button>
      </div>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        <button
          onClick={onOpenWeekly}
          className="flex items-center gap-3 rounded-2xl border border-sun/25 bg-sun/10 px-3.5 py-3.5 text-left transition hover:border-sun/45"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-sun-dark">
            <Inbox className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block text-[12px] text-ink">Inbox</strong>
            <span className="mt-0.5 block text-[10px] text-ink/42">
              今週やること箱・{weeklyCount}件
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-ink/30" />
        </button>
        <button
          onClick={onOpenRoutine}
          className="flex items-center gap-3 rounded-2xl border border-mint/18 bg-mint-soft px-3.5 py-3.5 text-left transition hover:border-mint/35"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-mint-dark">
            <Repeat2 className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block text-[12px] text-mint-dark">
              繰り返し予定
            </strong>
            <span className="mt-0.5 block text-[10px] text-ink/42">
              管理する
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-mint-dark/50" />
        </button>
      </div>

      <section className="mt-7">
        <h2 className="px-1 text-[12px] font-bold text-text-muted">
          今日 {todoTasks.length}件
        </h2>
        <div className="mt-2.5 space-y-2">
          {todoTasks.length === 0 && (
            <p className="rounded-2xl border border-dashed border-ink/12 bg-surface/50 px-4 py-6 text-center text-[11px] text-ink/38">
              今日の予定はまだありません
            </p>
          )}
          {todoTasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              favorite={favoriteTitles.has(task.title)}
              onEdit={() => onEdit(task)}
              onFavorite={() => onFavorite(task)}
              onStart={onStart ? () => onStart(task) : undefined}
            />
          ))}
        </div>
      </section>

      {tomorrowTasks.length > 0 && (
        <section className="mt-7">
          <h2 className="px-1 text-[12px] font-bold text-text-muted">
            明日に送った予定 {tomorrowTasks.length}件
          </h2>
          <div className="mt-2.5 space-y-2">
            {tomorrowTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                favorite={favoriteTitles.has(task.title)}
                onEdit={() => onEdit(task)}
                onFavorite={() => onFavorite(task)}
                onStart={onStart ? () => onStart(task) : undefined}
              />
            ))}
          </div>
        </section>
      )}

      {completedTasks.length > 0 && (
        <section className="mt-7">
          <h2 className="px-1 text-[12px] font-bold text-text-muted">
            完了 {completedTasks.length}件
          </h2>
          <div className="mt-2.5 space-y-2">
            {completedTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                favorite={favoriteTitles.has(task.title)}
                onEdit={() => onEdit(task)}
                onFavorite={() => onFavorite(task)}
              />
            ))}
          </div>
        </section>
      )}

      {skippedTasks.length > 0 && (
        <section className="mt-7">
          <h2 className="px-1 text-[12px] font-bold text-text-muted">
            スキップ {skippedTasks.length}件
          </h2>
          <div className="mt-2.5 space-y-2">
            {skippedTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                favorite={favoriteTitles.has(task.title)}
                onEdit={() => onEdit(task)}
                onFavorite={() => onFavorite(task)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
