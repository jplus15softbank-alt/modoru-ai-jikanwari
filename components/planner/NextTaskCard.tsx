'use client';

import { ArrowRight, Check, MessageCircle, Play } from 'lucide-react';
import { elapsedMinutesSince } from '@/lib/planner-utils';
import type { Task } from '@/lib/planner-types';

export function NextTaskCard({
  task,
  planningNow,
  onOpenNow,
  onComplete,
  onDifferent,
}: {
  task: Task;
  planningNow: number;
  onOpenNow: () => void;
  onComplete: () => void;
  onDifferent: () => void;
}) {
  const inProgress = Boolean(task.isRunning);
  const runningMinutes =
    inProgress && task.startedAt
      ? elapsedMinutesSince(task.startedAt, planningNow)
      : 0;
  const actualMinutes = (task.actualMinutes ?? 0) + runningMinutes;
  const minutesLeft = Math.max(
    0,
    inProgress ? task.duration - actualMinutes : task.duration,
  );

  return (
    <section className="relative overflow-hidden rounded-[28px] bg-ink px-5 py-6 text-white shadow-[0_24px_70px_rgba(27,39,45,0.24)] sm:px-7 sm:py-7">
      <div className="absolute -right-14 -top-16 size-44 rounded-full bg-coral/20 blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-white/55">
            <span className="size-2 rounded-full bg-mint" /> NOW
          </span>
          <button
            onClick={onOpenNow}
            className="flex min-h-10 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-[11px] font-bold text-white/82 transition hover:bg-white/15"
          >
            {inProgress ? (
              <>
                集中画面 <ArrowRight className="size-3.5" />
              </>
            ) : (
              <>
                <Play className="size-3.5 fill-current" /> 今から始める
              </>
            )}
          </button>
        </div>

        <p className="mt-9 text-[11px] font-semibold text-white/42">
          いまは、これだけ
          {(task.segmentCount ?? 1) > 1 &&
            `・${task.segmentIndex}/${task.segmentCount}回目`}
        </p>
        <h1 className="mt-2 text-[clamp(2rem,9vw,3.4rem)] font-bold leading-[1.08] tracking-[-0.045em]">
          {task.title}
        </h1>
        <div className="mt-6 flex items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-[11px] text-white/42">残り時間</p>
            <p className="mt-1 font-mono text-3xl font-bold">
              {minutesLeft}
              <span className="ml-1 text-sm font-semibold text-white/45">
                分
              </span>
            </p>
          </div>
          {inProgress && (
            <p className="pb-1 text-[11px] text-white/42">
              実績 {actualMinutes}分
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            onClick={onComplete}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-mint text-[14px] font-bold text-white transition hover:bg-mint/90 active:translate-y-px"
          >
            <Check className="size-4" /> 完了
          </button>
          <button
            onClick={onDifferent}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/8 text-[14px] font-bold text-white transition hover:bg-white/14 active:translate-y-px"
          >
            <MessageCircle className="size-4" /> 予定と違う
          </button>
        </div>
      </div>
    </section>
  );
}
