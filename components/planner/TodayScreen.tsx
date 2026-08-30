'use client';

import { useState } from 'react';
import { ChevronDown, ListChecks } from 'lucide-react';
import type { DayStatus } from '@/lib/planner-status';
import type { Task } from '@/lib/planner-types';
import { cn } from '@/lib/utils';
import { toTime } from '@/lib/planner-utils';
import { DayStatusHero } from './DayStatusHero';
import { NextTaskCard } from './NextTaskCard';
import { RescheduleSummaryCard } from './RescheduleSummaryCard';
import { DayTimeline } from './DayTimeline';
import { EmptyState } from './EmptyState';
import { OverdueCheckCard, type OverdueResult } from './OverdueCheckCard';

export function TodayScreen({
  status,
  activeTask,
  overdueTask,
  planningNow,
  replanChanges,
  tasks,
  favoriteTitles,
  isPlanLoaded,
  onOpenNow,
  onComplete,
  onResolveOverdue,
  onEdit,
  onFavorite,
  onOpenReschedule,
  onOpenQuickAdd,
  onStart,
  onEndDay,
}: {
  status: DayStatus;
  activeTask: Task | undefined;
  overdueTask: Task | undefined;
  planningNow: number;
  replanChanges: Task[];
  tasks: Task[];
  favoriteTitles: Set<string>;
  isPlanLoaded: boolean;
  onOpenNow: () => void;
  onComplete: () => void;
  onResolveOverdue: (task: Task, result: OverdueResult) => void;
  onEdit: (task: Task) => void;
  onFavorite: (task: Task) => void;
  onOpenReschedule: () => void;
  onOpenQuickAdd: () => void;
  onStart: (task: Task) => void;
  onEndDay: () => void;
}) {
  const [showSchedule, setShowSchedule] = useState(false);
  const currentTaskId = activeTask?.isRunning ? activeTask.id : undefined;
  const nextTask = tasks.find(
    (task) =>
      task.status === 'todo' &&
      !task.tomorrow &&
      task.id !== activeTask?.id &&
      task.id !== overdueTask?.id &&
      task.end > planningNow,
  );

  return (
    <div className="mx-auto max-w-[640px] px-4 pb-28 pt-6 sm:px-6 sm:pt-8">
      <DayStatusHero status={status} />

      <div className="mt-6">
        {overdueTask ? (
          <OverdueCheckCard
            task={overdueTask}
            onAnswer={(result) => onResolveOverdue(overdueTask, result)}
          />
        ) : activeTask ? (
          <NextTaskCard
            task={activeTask}
            planningNow={planningNow}
            onOpenNow={onOpenNow}
            onComplete={onComplete}
            onDifferent={onOpenReschedule}
          />
        ) : tasks.length === 0 ? (
          <EmptyState onAdd={onOpenQuickAdd} loading={!isPlanLoaded} />
        ) : (
          <div className="rounded-[26px] border border-mint/20 bg-mint-soft px-5 py-10 text-center">
            <p className="text-[15px] font-bold text-mint-dark">
              今日の予定はここまでです
            </p>
            <p className="mt-1 text-[11px] text-ink/48">
              できた分で十分です。おつかれさまでした。
            </p>
          </div>
        )}
      </div>

      {!overdueTask && nextTask && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl px-2 py-2 text-[11px] text-ink/48">
          <span className="font-semibold">このあと</span>
          <span className="font-mono">{toTime(nextTask.start)}</span>
          <span className="min-w-0 truncate font-semibold text-ink/72">
            {nextTask.title}
          </span>
        </div>
      )}

      {tasks.length > 0 && (
        <section className="mt-5">
          <button
            onClick={() => setShowSchedule((current) => !current)}
            aria-expanded={showSchedule}
            className="flex min-h-11 w-full items-center justify-between rounded-2xl border border-ink/8 bg-surface/70 px-4 text-[12px] font-bold text-ink/62 transition hover:border-ink/15 hover:text-ink"
          >
            <span className="flex items-center gap-2">
              <ListChecks className="size-4" /> 今日の予定を見る
            </span>
            <ChevronDown
              className={cn(
                'size-4 transition-transform',
                showSchedule && 'rotate-180',
              )}
            />
          </button>

          {showSchedule && (
            <div className="mt-3 space-y-3">
              {replanChanges.length > 0 && (
                <RescheduleSummaryCard
                  changes={replanChanges}
                  onViewDetails={onOpenReschedule}
                />
              )}
              <div className="rounded-[20px] border border-ink/8 bg-surface-subtle px-3 py-2 sm:px-4">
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
              {tasks.some((task) => task.status === 'todo') && (
                <button
                  onClick={onEndDay}
                  className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-ink/10 bg-surface px-4 py-3 text-[11px] font-bold text-ink/55 transition hover:border-ink/20 hover:text-ink"
                >
                  今日を終えて、未完了を整理する
                </button>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
