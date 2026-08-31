'use client';

import {
  ArrowLeft,
  Check,
  MessageCircle,
  Pause,
  Play,
  Undo2,
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { elapsedMinutesSince, toTime } from '@/lib/planner-utils';
import type { Task } from '@/lib/planner-types';

export function NowFocusView({
  activeTask,
  minutesNow,
  planningNow,
  undoAvailable,
  onUndo,
  onBack,
  onComplete,
  onPause,
  onStart,
  onOpenReschedule,
}: {
  activeTask: Task | undefined;
  minutesNow: number;
  planningNow: number;
  undoAvailable: boolean;
  onUndo: () => void;
  onBack: () => void;
  onComplete: () => void;
  onPause: () => void;
  onStart: () => void;
  onOpenReschedule: () => void;
}) {
  const runningMinutes =
    activeTask?.isRunning && activeTask.startedAt
      ? elapsedMinutesSince(activeTask.startedAt, planningNow)
      : 0;
  const actualMinutes = (activeTask?.actualMinutes ?? 0) + runningMinutes;
  const minutesLeft = activeTask
    ? Math.max(0, activeTask.duration - actualMinutes)
    : 0;

  return (
    <section className="mx-auto flex min-h-screen max-w-[760px] items-center px-4 py-5 sm:px-6 sm:py-8">
      <div className="relative w-full overflow-hidden rounded-[30px] bg-ink p-5 text-white shadow-[0_35px_100px_rgba(27,39,45,0.24)] sm:p-9">
        <div className="absolute -right-20 -top-20 size-64 rounded-full bg-coral/20 blur-3xl" />
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={onBack}
              className="flex min-h-11 items-center gap-2 rounded-xl border border-white/12 bg-white/8 px-3 py-2 text-xs font-bold text-white/78 transition hover:bg-white/14 hover:text-white"
            >
              <ArrowLeft className="size-4" /> 戻る
            </button>
            <span className="font-mono text-sm text-white/45">
              {toTime(minutesNow)}
            </span>
          </div>

          {activeTask ? (
            <>
              <span className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-mint" />
                NOW
              </span>
              <p className="mt-10 text-xs font-semibold tracking-[0.1em] text-white/38">
                いまは、これだけ
                {(activeTask.segmentCount ?? 1) > 1 &&
                  `・${activeTask.segmentIndex}/${activeTask.segmentCount}回目`}
              </p>
              <h1 className="mt-3 text-[clamp(2.3rem,9vw,4.5rem)] font-bold leading-[1.04] tracking-[-0.055em]">
                {activeTask.title}
              </h1>

              <div className="mt-9 flex items-end justify-between gap-6">
                <div>
                  <p className="text-[11px] text-white/42">残り時間</p>
                  <p className="mt-1 font-mono text-4xl font-bold">
                    {minutesLeft}
                    <span className="ml-1 text-sm text-white/42">分</span>
                  </p>
                </div>
                <p className="pb-1 text-[11px] text-white/40">
                  実績 {actualMinutes}分
                </p>
              </div>

              <Progress
                value={Math.min(
                  100,
                  Math.max(
                    0,
                    Math.round((actualMinutes / activeTask.duration) * 100),
                  ),
                )}
                className="mt-6 [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:bg-white/10 [&_[data-slot=progress-indicator]]:bg-coral"
              />

              <div className="mt-8 grid grid-cols-2 gap-2.5">
                <button
                  onClick={onComplete}
                  className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-mint text-[15px] font-bold text-white transition hover:bg-mint/90 active:translate-y-px"
                >
                  <Check className="size-4" /> 完了
                </button>
                <button
                  onClick={onOpenReschedule}
                  className="flex h-13 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/8 text-[15px] font-bold text-white transition hover:bg-white/14 active:translate-y-px"
                >
                  <MessageCircle className="size-4" /> 予定と違う
                </button>
              </div>

              <div className="mt-4 flex items-center justify-center gap-4">
                {activeTask.isRunning ? (
                  <button
                    onClick={onPause}
                    className="flex min-h-10 items-center gap-1.5 px-3 text-[11px] font-semibold text-white/45 transition hover:text-white/75"
                  >
                    <Pause className="size-3.5 fill-current" /> 一時停止
                  </button>
                ) : (
                  <button
                    onClick={onStart}
                    className="flex min-h-10 items-center gap-1.5 px-3 text-[11px] font-semibold text-white/55 transition hover:text-white/85"
                  >
                    <Play className="size-3.5 fill-current" /> 計測を再開
                  </button>
                )}
                {undoAvailable && (
                  <button
                    onClick={onUndo}
                    className="flex min-h-10 items-center gap-1.5 px-3 text-[11px] font-semibold text-white/45 transition hover:text-white/75"
                  >
                    <Undo2 className="size-3.5" /> 元に戻す
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="py-24 text-center">
              <Check className="mx-auto size-10 text-mint" />
              <h1 className="mt-5 text-3xl font-bold">今日はここまで</h1>
              <p className="mt-2 text-sm text-white/45">
                できた分で、十分です。
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
