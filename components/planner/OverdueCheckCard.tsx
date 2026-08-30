'use client';

import { Check, CircleDashed, PieChart } from 'lucide-react';
import { toTime } from '@/lib/planner-utils';
import type { Task } from '@/lib/planner-types';

export type OverdueResult = 'done' | 'partial' | 'not_done';

export function OverdueCheckCard({
  task,
  onAnswer,
}: {
  task: Task;
  onAnswer: (result: OverdueResult) => void;
}) {
  return (
    <section className="rounded-[26px] border border-sun/30 bg-surface px-5 py-5 shadow-[0_16px_42px_rgba(27,39,45,0.08)] sm:px-6 sm:py-6">
      <span className="inline-flex rounded-full bg-sun/15 px-2.5 py-1 text-[10px] font-bold text-sun-dark">
        未確認
      </span>
      <p className="mt-4 text-[12px] font-semibold text-ink/50">
        {toTime(task.start)}からの予定
      </p>
      <h2 className="mt-1 text-[26px] font-bold tracking-[-0.03em] text-ink">
        {task.title}
      </h2>
      <p className="mt-2 text-[13px] text-ink/58">この予定、どうでしたか？</p>
      <div className="mt-5 grid grid-cols-3 gap-2">
        <button
          onClick={() => onAnswer('done')}
          className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl bg-mint text-[11px] font-bold text-white transition hover:bg-mint/90"
        >
          <Check className="size-4" /> できた
        </button>
        <button
          onClick={() => onAnswer('partial')}
          className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl bg-coral-soft text-[11px] font-bold text-coral transition hover:bg-coral/15"
        >
          <PieChart className="size-4" /> 途中まで
        </button>
        <button
          onClick={() => onAnswer('not_done')}
          className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl border border-ink/10 bg-paper text-[11px] font-bold text-ink/60 transition hover:bg-ink/5"
        >
          <CircleDashed className="size-4" /> できなかった
        </button>
      </div>
      <p className="mt-3 text-center text-[10px] text-ink/35">
        どの回答でも大丈夫。今からの予定だけ整えます。
      </p>
    </section>
  );
}
