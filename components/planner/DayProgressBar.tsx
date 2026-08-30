'use client';

import { Progress } from '@/components/ui/progress';

export function DayProgressBar({
  completed,
  skipped,
  total,
  progress,
}: {
  completed: number;
  skipped: number;
  total: number;
  progress: number;
}) {
  const remaining = Math.max(0, total - completed - skipped);
  return (
    <div className="rounded-2xl border border-ink/7 bg-surface px-4 py-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold text-text-muted">
          今日の進み具合
        </p>
        <p className="font-mono text-sm font-bold text-ink">{progress}%</p>
      </div>
      <Progress
        value={progress}
        className="mt-2.5 [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:bg-ink/8 [&_[data-slot=progress-indicator]]:bg-mint"
      />
      <div className="mt-2.5 flex items-center gap-4 text-[11px] text-text-muted">
        <span>
          完了 <strong className="text-ink">{completed}</strong>
        </span>
        <span>
          残り <strong className="text-ink">{remaining}</strong>
        </span>
        {skipped > 0 && (
          <span>
            スキップ <strong className="text-ink">{skipped}</strong>
          </span>
        )}
      </div>
    </div>
  );
}
