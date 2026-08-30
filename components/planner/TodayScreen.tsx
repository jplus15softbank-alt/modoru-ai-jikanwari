'use client';

import type { DayStatus } from '@/lib/planner-status';
import type { Task } from '@/lib/planner-types';
import { DayStatusHero } from './DayStatusHero';
import { NextTaskCard } from './NextTaskCard';
import { DayProgressBar } from './DayProgressBar';
import { RescheduleSummaryCard } from './RescheduleSummaryCard';
import { DayTimeline } from './DayTimeline';
import { EmptyState } from './EmptyState';

export function TodayScreen({
  status,
  activeTask,
  planningNow,
  progress,
  completed,
  skipped,
  total,
  replanChanges,
  tasks,
  favoriteTitles,
  isPlanLoaded,
  onOpenNow,
  onEdit,
  onFavorite,
  onOpenReschedule,
  onOpenQuickAdd,
  onStart,
  onEndDay,
}: {
  status: DayStatus;
  activeTask: Task | undefined;
  planningNow: number;
  progress: number;
  completed: number;
  skipped: number;
  total: number;
  replanChanges: Task[];
  tasks: Task[];
  favoriteTitles: Set<string>;
  isPlanLoaded: boolean;
  onOpenNow: () => void;
  onEdit: (task: Task) => void;
  onFavorite: (task: Task) => void;
  onOpenReschedule: () => void;
  onOpenQuickAdd: () => void;
  onStart: (task: Task) => void;
  onEndDay: () => void;
}) {
  const currentTaskId = activeTask?.isRunning ? activeTask.id : undefined;

  return (
    <div className="mx-auto max-w-[640px] px-4 pb-28 pt-6 sm:px-6">
      <DayStatusHero status={status} />

      <div className="mt-5">
        {activeTask ? (
          <NextTaskCard
            task={activeTask}
            planningNow={planningNow}
            onOpenNow={onOpenNow}
          />
        ) : total === 0 ? (
          <EmptyState onAdd={onOpenQuickAdd} loading={!isPlanLoaded} />
        ) : (
          <div className="rounded-[22px] border border-mint/20 bg-mint-soft px-5 py-8 text-center">
            <p className="text-[14px] font-bold text-mint-dark">
              今日の予定はここまでです
            </p>
            <p className="mt-1 text-[11px] text-ink/48">おつかれさまでした。</p>
          </div>
        )}
      </div>

      {total > 0 && (
        <div className="mt-4">
          <DayProgressBar
            completed={completed}
            skipped={skipped}
            total={total}
            progress={progress}
          />
        </div>
      )}

      {replanChanges.length > 0 && (
        <div className="mt-4">
          <RescheduleSummaryCard
            changes={replanChanges}
            onViewDetails={onOpenReschedule}
          />
        </div>
      )}

      {tasks.length > 0 && (
        <section className="mt-6">
          <h2 className="px-1 text-[12px] font-bold text-text-muted">
            今日のタイムライン
          </h2>
          <div className="mt-2 rounded-[20px] border border-ink/8 bg-surface-subtle px-3 py-2 sm:px-4">
            <DayTimeline
              tasks={tasks}
              activeTaskId={currentTaskId}
              favoriteTitles={favoriteTitles}
              onEdit={onEdit}
              onFavorite={onFavorite}
              onOpenNow={onOpenNow}
              onStart={onStart}
            />
          </div>
        </section>
      )}

      {total > 0 && (
        <button
          onClick={onOpenReschedule}
          aria-label="予定どおりじゃなくなった？残りの予定を組み直す"
          className="mt-5 flex min-h-11 w-full items-center justify-between rounded-2xl border border-dashed border-coral/30 bg-surface/60 px-4 py-3 text-left transition hover:border-coral/55 hover:bg-coral-soft"
        >
          <span>
            <strong className="block text-xs text-coral">
              予定どおりじゃなくなった？
            </strong>
            <span className="mt-0.5 block text-[10px] text-ink/40">
              責めません。今からの予定だけ直します。
            </span>
          </span>
        </button>
      )}

      {tasks.some((task) => task.status === 'todo') && (
        <button
          onClick={onEndDay}
          className="mt-3 flex min-h-11 w-full items-center justify-center rounded-2xl border border-ink/10 bg-surface px-4 py-3 text-[11px] font-bold text-ink/55 transition hover:border-ink/20 hover:text-ink"
        >
          今日を終えて、未完了を整理する
        </button>
      )}
    </div>
  );
}
