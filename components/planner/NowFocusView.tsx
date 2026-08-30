'use client';

import {
  ArrowLeft,
  Check,
  Clock,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { elapsedMinutesSince, toTime } from '@/lib/planner-utils';
import type { Task } from '@/lib/planner-types';

export function NowFocusView({
  activeTask,
  minutesNow,
  planningNow,
  progress,
  remaining,
  undoAvailable,
  onUndo,
  onBack,
  onComplete,
  onExtend,
  onPause,
  onStart,
  onSkip,
  onOpenReschedule,
}: {
  activeTask: Task | undefined;
  minutesNow: number;
  planningNow: number;
  progress: number;
  remaining: Task[];
  undoAvailable: boolean;
  onUndo: () => void;
  onBack: () => void;
  onComplete: () => void;
  onExtend: () => void;
  onPause: () => void;
  onStart: () => void;
  onSkip: () => void;
  onOpenReschedule: () => void;
}) {
  const runningMinutes =
    activeTask?.isRunning && activeTask.startedAt
      ? elapsedMinutesSince(activeTask.startedAt, planningNow)
      : 0;
  const actualMinutes = (activeTask?.actualMinutes ?? 0) + runningMinutes;
  return (
    <section className="mx-auto flex min-h-[calc(100vh-56px)] max-w-[980px] items-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid w-full gap-5 lg:grid-cols-[1fr_0.72fr]">
        <div className="relative overflow-hidden rounded-[28px] bg-ink p-6 text-white shadow-[0_35px_100px_rgba(27,39,45,0.22)] sm:p-9">
          <div className="absolute -right-20 -top-20 size-64 rounded-full bg-coral/20 blur-3xl" />
          <div className="relative">
            <button
              onClick={onBack}
              className="flex min-h-11 items-center gap-2 rounded-xl border border-white/12 bg-white/8 px-3 py-2 text-xs font-bold text-white/78 transition hover:bg-white/14 hover:text-white"
            >
              <ArrowLeft className="size-4" /> 今日の時間割へ戻る
            </button>
            <div className="mt-6 flex items-center justify-between">
              <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-mint" />
                NOW
              </span>
              <span className="font-mono text-sm text-white/55">
                {toTime(minutesNow)}
              </span>
            </div>
            {activeTask ? (
              <>
                <p className="mt-14 text-xs font-semibold tracking-[0.12em] text-white/40">
                  いまは、これだけ
                </p>
                <h1 className="mt-3 max-w-lg text-[clamp(2.2rem,6vw,4.5rem)] font-bold leading-[1.04] tracking-[-0.055em]">
                  {activeTask.title}
                </h1>
                <div className="mt-8 flex items-end justify-between gap-6">
                  <div>
                    <p className="font-mono text-2xl font-semibold">
                      {toTime(activeTask.start)} — {toTime(activeTask.end)}
                    </p>
                    <p className="mt-1 text-xs text-white/42">
                      残りは終わってから考えれば大丈夫
                    </p>
                  </div>
                  <div className="grid size-20 shrink-0 place-items-center rounded-full border border-white/15 bg-white/8 text-center">
                    <span className="font-mono text-lg font-bold">
                      {actualMinutes}
                      <small className="block text-[9px] font-normal text-white/40">
                        実績 MIN
                      </small>
                    </span>
                  </div>
                </div>
                <Progress
                  value={Math.min(
                    82,
                    Math.max(
                      14,
                      Math.round((actualMinutes / activeTask.duration) * 100),
                    ),
                  )}
                  className="mt-8 [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:bg-white/10 [&_[data-slot=progress-indicator]]:bg-coral"
                />
                <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    onClick={onComplete}
                    className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-mint text-[14px] font-bold text-white transition hover:bg-mint/90 active:translate-y-px"
                  >
                    <Check className="size-4" /> 完了
                  </button>
                  <div className="flex gap-2.5">
                    {activeTask.isRunning ? (
                      <button
                        onClick={onPause}
                        className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/7 text-[13px] font-bold text-white transition hover:bg-white/12 sm:flex-none sm:px-5"
                      >
                        <Pause className="size-4 fill-current" /> 一時停止
                      </button>
                    ) : (
                      <button
                        onClick={onStart}
                        className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-mint/35 bg-mint/15 text-[13px] font-bold text-white transition hover:bg-mint/25 sm:flex-none sm:px-5"
                      >
                        <Play className="size-4 fill-current" /> 再開
                      </button>
                    )}
                    <button
                      onClick={onExtend}
                      className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/7 text-[13px] font-bold text-white transition hover:bg-white/12 sm:flex-none sm:px-5"
                    >
                      <Clock className="size-4" /> 15分延長
                    </button>
                    <button
                      onClick={onSkip}
                      className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl text-[13px] font-bold text-white/60 transition hover:bg-white/8 hover:text-white sm:flex-none sm:px-5"
                    >
                      <FastForward className="size-4" /> スキップ
                    </button>
                  </div>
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
        <aside className="flex flex-col rounded-[26px] border border-ink/8 bg-surface/85 p-5 backdrop-blur sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.12em] text-ink/38">
                TODAY
              </p>
              <h2 className="mt-1 text-lg font-bold text-ink">
                今日の進み具合
              </h2>
            </div>
            <span className="font-mono text-2xl font-bold text-mint-dark">
              {progress}%
            </span>
          </div>
          <Progress
            value={progress}
            className="mt-5 [&_[data-slot=progress-track]]:h-2 [&_[data-slot=progress-indicator]]:bg-mint"
          />
          {undoAvailable && (
            <button
              onClick={onUndo}
              className="mt-4 flex h-9 items-center justify-center gap-1.5 rounded-full border border-mint/25 text-xs font-semibold text-mint-dark transition hover:bg-mint-soft"
            >
              <Undo2 className="size-3.5" /> ひとつ前に戻す
            </button>
          )}
          <div className="my-6 h-px bg-ink/7" />
          <p className="text-xs font-bold text-ink/45">このあと</p>
          <div className="mt-3 flex-1 space-y-3">
            {remaining
              .filter((task) => task.id !== activeTask?.id)
              .slice(0, 3)
              .map((task) => (
                <div key={task.id} className="flex items-center gap-3">
                  <span className="w-10 font-mono text-xs text-ink/38">
                    {toTime(task.start)}
                  </span>
                  <span className="h-6 w-px bg-ink/8" />
                  <span className="min-w-0 truncate text-xs font-semibold text-ink">
                    {task.title}
                  </span>
                </div>
              ))}
          </div>
          <button
            onClick={onOpenReschedule}
            className="mt-6 rounded-2xl bg-coral-soft px-4 py-4 text-left transition hover:bg-coral/15"
          >
            <span className="flex items-center justify-between text-xs font-bold text-coral">
              予定、崩れた？ <RotateCcw className="size-4" />
            </span>
            <span className="mt-1 block text-[10px] leading-4 text-ink/42">
              今からやり直すためのボタンです。
            </span>
          </button>
        </aside>
      </div>
    </section>
  );
}
