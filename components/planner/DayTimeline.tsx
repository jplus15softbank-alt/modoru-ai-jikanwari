'use client';

import {
  Check,
  Lock,
  Pencil,
  Play,
  RotateCcw,
  SkipForward,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toTime } from '@/lib/planner-utils';
import type { Task } from '@/lib/planner-types';

export function DayTimeline({
  tasks,
  activeTaskId,
  favoriteTitles,
  onEdit,
  onFavorite,
  onOpenNow,
  onStart,
}: {
  tasks: Task[];
  activeTaskId: number | undefined;
  favoriteTitles: Set<string>;
  onEdit: (task: Task) => void;
  onFavorite: (task: Task) => void;
  onOpenNow: () => void;
  onStart?: (task: Task) => void;
}) {
  return (
    <div className="space-y-0">
      {tasks.map((task, index) => (
        <TimelineItem
          key={task.id}
          task={task}
          isLast={index === tasks.length - 1}
          active={task.id === activeTaskId}
          favorite={favoriteTitles.has(task.title)}
          onEdit={() => onEdit(task)}
          onFavorite={() => onFavorite(task)}
          onOpenNow={task.id === activeTaskId ? onOpenNow : undefined}
          onStart={onStart ? () => onStart(task) : undefined}
        />
      ))}
    </div>
  );
}

export function TimelineItem({
  task,
  isLast,
  active,
  favorite,
  onEdit,
  onFavorite,
  onOpenNow,
  onStart,
}: {
  task: Task;
  isLast: boolean;
  active: boolean;
  favorite: boolean;
  onEdit: () => void;
  onFavorite: () => void;
  onOpenNow?: () => void;
  onStart?: () => void;
}) {
  const done = task.status === 'done';
  const skipped = task.status === 'skipped';
  return (
    <article
      className={cn(
        'group relative grid grid-cols-[52px_16px_minmax(0,1fr)] gap-x-1 py-2.5',
        onOpenNow && 'cursor-pointer',
      )}
    >
      {onOpenNow && (
        <button
          aria-label={`${task.title}をNOW画面で開く`}
          onClick={onOpenNow}
          className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
        />
      )}
      <div className="pt-0.5 text-right font-mono text-[12px] leading-tight text-ink/45">
        {task.tomorrow ? '明日' : toTime(task.start)}
      </div>
      <div className="flex flex-col items-center">
        <span
          className={cn(
            'mt-1 grid size-4 shrink-0 place-items-center rounded-full border-2',
            done
              ? 'border-mint bg-mint text-white'
              : skipped
                ? 'border-ink/25 bg-ink/8 text-ink/45'
                : active
                  ? 'border-coral bg-coral'
                  : 'border-ink/20 bg-paper',
          )}
        >
          {done && <Check className="size-2.5" />}
          {skipped && <SkipForward className="size-2.5" />}
        </span>
        {!isLast && <span className="w-px flex-1 bg-ink/10" />}
      </div>
      <div
        className={cn(
          'min-w-0 pb-3',
          done && 'opacity-50',
          skipped && 'opacity-60',
        )}
      >
        <div className="flex items-center gap-2">
          <h3
            className={cn(
              'truncate text-[14px] font-semibold text-ink sm:text-[15px]',
              done && 'line-through',
              skipped && 'line-through decoration-dashed',
              active && 'font-bold',
            )}
          >
            {task.title}
          </h3>
          {(task.segmentCount ?? 1) > 1 && (
            <span className="shrink-0 text-[9px] font-bold text-ink/35">
              {task.segmentIndex}/{task.segmentCount}
            </span>
          )}
          {active && task.status === 'todo' && (
            <span className="shrink-0 rounded-full bg-coral-soft px-2 py-0.5 text-[9px] font-bold text-coral">
              いまやる
            </span>
          )}
          {skipped && (
            <span className="shrink-0 rounded-full bg-ink/8 px-2 py-0.5 text-[9px] font-bold text-ink/55">
              スキップ
            </span>
          )}
          {task.fixed && (
            <Lock
              className="size-3 shrink-0 text-ink/30"
              aria-label="固定予定"
            />
          )}
          {task.changeReason && (
            <RotateCcw
              className="size-3 shrink-0 text-coral"
              aria-label="変更あり"
            />
          )}
        </div>
        <p className="mt-0.5 truncate text-[11px] text-text-muted">
          {toTime(task.start)}〜{toTime(task.end)}・{task.duration}分
          {task.shortened && '・短縮'}
          {(task.actualMinutes ?? 0) > 0 && `・実績${task.actualMinutes}分`}
          {task.flexible &&
            task.windowStart !== undefined &&
            task.windowEnd !== undefined &&
            `・柔軟 ${toTime(task.windowStart)}〜${toTime(task.windowEnd)}`}
        </p>
        {task.status === 'todo' && !active && onStart && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onStart();
            }}
            className="relative z-20 mt-2 flex min-h-8 items-center gap-1.5 rounded-full bg-mint-soft px-3 text-[10px] font-bold text-mint-dark transition hover:bg-mint/20"
          >
            <Play className="size-3 fill-current" /> 今から始める
          </button>
        )}
        <div className="pointer-events-none absolute right-0 top-1.5 z-20 flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100 sm:opacity-100">
          <button
            aria-label="所要時間を編集"
            onClick={(event) => {
              event.stopPropagation();
              onEdit();
            }}
            className="pointer-events-auto grid size-8 place-items-center rounded-full text-ink/28 transition hover:bg-ink/5 hover:text-ink"
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            aria-label={favorite ? '定番から外す' : '定番に保存'}
            onClick={(event) => {
              event.stopPropagation();
              onFavorite();
            }}
            className={cn(
              'pointer-events-auto grid size-8 place-items-center rounded-full transition hover:bg-sun/15',
              favorite ? 'text-sun-dark' : 'text-ink/25 hover:text-sun-dark',
            )}
          >
            <Star className={cn('size-3.5', favorite && 'fill-current')} />
          </button>
        </div>
      </div>
    </article>
  );
}
