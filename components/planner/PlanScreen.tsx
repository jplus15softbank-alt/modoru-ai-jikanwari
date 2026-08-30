'use client';

import { Calendar } from 'lucide-react';
import { dateLabelFromKey } from '@/lib/planner-utils';
import type { Task } from '@/lib/planner-types';
import { DayTimeline } from './DayTimeline';
import { EmptyState } from './EmptyState';
import { DateStrip } from './DateStrip';

export function PlanScreen({
  tasks,
  selectedDate,
  activeTaskId,
  favoriteTitles,
  onEdit,
  onFavorite,
  onOpenNow,
  onOpenQuickAdd,
  onDateChange,
  onStart,
}: {
  tasks: Task[];
  selectedDate: string;
  activeTaskId: number | undefined;
  favoriteTitles: Set<string>;
  onEdit: (task: Task) => void;
  onFavorite: (task: Task) => void;
  onOpenNow: () => void;
  onOpenQuickAdd: () => void;
  onDateChange: (date: string) => void;
  onStart?: (task: Task) => void;
}) {
  return (
    <div className="mx-auto max-w-[720px] px-4 pb-28 pt-6 sm:px-6">
      <div className="flex items-center gap-2 text-[12px] font-semibold text-text-muted">
        <Calendar className="size-3.5" /> {dateLabelFromKey(selectedDate, true)}
      </div>
      <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em] text-ink">
        日付ごとの時間割
      </h1>
      <div className="mt-4">
        <DateStrip selectedDate={selectedDate} onChange={onDateChange} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-[10px] font-semibold text-ink/45">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-coral" /> 固定
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-mint" /> 柔軟
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-ink/30" /> おまかせ
        </span>
      </div>
      <div className="mt-5 rounded-[22px] border border-ink/8 bg-surface-subtle px-3 py-3 sm:px-5 sm:py-4">
        {tasks.length === 0 ? (
          <EmptyState onAdd={onOpenQuickAdd} />
        ) : (
          <DayTimeline
            tasks={tasks}
            activeTaskId={activeTaskId}
            favoriteTitles={favoriteTitles}
            onEdit={onEdit}
            onFavorite={onFavorite}
            onOpenNow={onOpenNow}
            onStart={onStart}
          />
        )}
      </div>
    </div>
  );
}
