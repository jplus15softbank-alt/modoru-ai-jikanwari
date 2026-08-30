'use client';

import { ArrowRight, Lock, Play } from 'lucide-react';
import { elapsedMinutesSince, toTime } from '@/lib/planner-utils';
import type { Task } from '@/lib/planner-types';

export function NextTaskCard({
  task,
  planningNow,
  onOpenNow,
}: {
  task: Task;
  planningNow: number;
  onOpenNow: () => void;
}) {
  const inProgress = Boolean(task.isRunning);
  const runningMinutes =
    inProgress && task.startedAt
      ? elapsedMinutesSince(task.startedAt, planningNow)
      : 0;
  const actualMinutes = (task.actualMinutes ?? 0) + runningMinutes;
  const minutesLeft = inProgress
    ? Math.max(0, task.duration - actualMinutes)
    : Math.max(0, task.start - planningNow);

  return (
    <button
      onClick={onOpenNow}
      aria-label={`${task.title}をNOW画面で開く`}
      className="block w-full overflow-hidden rounded-[22px] bg-ink px-5 py-5 text-left text-white shadow-[0_18px_48px_rgba(27,39,45,0.22)] transition hover:brightness-105 active:translate-y-px sm:px-6 sm:py-6"
    >
      <p className="text-[11px] font-semibold tracking-[0.1em] text-white/45">
        {inProgress ? '取り組み中' : '次は'}
      </p>
      <h2 className="mt-2 truncate text-[26px] font-bold leading-tight tracking-[-0.02em] sm:text-[30px]">
        {task.title}
      </h2>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <p className="font-mono text-lg font-semibold text-white/90">
            {toTime(task.start)} — {toTime(task.end)}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-white/50">
            {task.fixed && <Lock className="size-3" />}
            所要{task.duration}分・
            {inProgress
              ? `実績${actualMinutes}分・残り目安${minutesLeft}分`
              : `あと${minutesLeft}分`}
          </p>
        </div>
        <span className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-mint px-4 text-[13px] font-bold text-white">
          {inProgress ? (
            <>
              続ける <ArrowRight className="size-3.5" />
            </>
          ) : (
            <>
              <Play className="size-3.5 fill-current" /> 開始する
            </>
          )}
        </span>
      </div>
    </button>
  );
}
