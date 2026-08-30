'use client';

import { ChevronRight, RotateCcw } from 'lucide-react';
import type { Task } from '@/lib/planner-types';

export function RescheduleSummaryCard({
  changes,
  onViewDetails,
}: {
  changes: Task[];
  onViewDetails: () => void;
}) {
  if (changes.length === 0) return null;
  return (
    <button
      onClick={onViewDetails}
      className="w-full min-w-0 overflow-hidden rounded-2xl border border-coral/18 bg-coral-soft/60 p-4 text-left transition hover:border-coral/32"
    >
      <div className="flex min-w-0 items-start gap-2 text-[13px] font-bold text-coral">
        <RotateCcw className="mt-0.5 size-3.5 shrink-0" />
        <span className="min-w-0 break-words">残りの予定を調整しました</span>
      </div>
      <div className="mt-2.5 space-y-1.5">
        {changes.slice(0, 3).map((task) => (
          <p
            key={task.id}
            className="min-w-0 break-words text-[11px] leading-relaxed text-ink/60 [overflow-wrap:anywhere]"
          >
            <span className="font-semibold text-ink/75">{task.title}</span>
            <span className="mx-1.5 text-ink/30">・</span>
            {task.changeReason}
          </p>
        ))}
      </div>
      <span className="mt-2.5 flex items-center gap-1 text-[11px] font-semibold text-coral">
        変更を見る <ChevronRight className="size-3.5" />
      </span>
    </button>
  );
}
