'use client';

import { ArrowRight, Inbox, MoonStar } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { Task } from '@/lib/planner-types';

export type EndDayDestination = 'tomorrow' | 'week';

export function EndDaySheet({
  open,
  onOpenChange,
  tasks,
  destinations,
  onDestinationChange,
  onApply,
  saving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
  destinations: Record<number, EndDayDestination>;
  onDestinationChange: (taskId: number, value: EndDayDestination) => void;
  onApply: () => void;
  saving: boolean;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[88dvh] gap-0 overflow-hidden rounded-t-[26px] border-ink/8 bg-paper p-0"
      >
        <SheetHeader className="shrink-0 gap-1 px-5 pb-2 pt-5">
          <div className="mb-1 grid size-9 place-items-center rounded-xl bg-ink text-white">
            <MoonStar className="size-4" />
          </div>
          <SheetTitle className="text-xl font-bold text-ink">
            今日をここで終える
          </SheetTitle>
          <SheetDescription className="text-[12px] leading-5 text-text-muted">
            できなかった予定を責めずに、明日か今週へ預けます。
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-5 pb-4">
          {tasks.map((task) => {
            const selected = destinations[task.id] ?? 'tomorrow';
            return (
              <div
                key={task.id}
                className="rounded-2xl border border-ink/8 bg-surface p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-bold text-ink">
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-[10px] text-text-muted">
                      {task.originalDuration}分
                    </p>
                  </div>
                  <div className="flex shrink-0 rounded-xl bg-paper p-0.5">
                    <button
                      type="button"
                      onClick={() => onDestinationChange(task.id, 'tomorrow')}
                      className={cn(
                        'flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition',
                        selected === 'tomorrow'
                          ? 'bg-mint text-white shadow-sm'
                          : 'text-ink/40',
                      )}
                    >
                      <ArrowRight className="size-3" /> 明日
                    </button>
                    <button
                      type="button"
                      onClick={() => onDestinationChange(task.id, 'week')}
                      className={cn(
                        'flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition',
                        selected === 'week'
                          ? 'bg-sun text-ink shadow-sm'
                          : 'text-ink/40',
                      )}
                    >
                      <Inbox className="size-3" /> 今週
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="shrink-0 border-t border-ink/7 bg-paper px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={onApply}
            disabled={saving || tasks.length === 0}
            className="flex h-12 w-full items-center justify-center rounded-2xl bg-ink text-[13px] font-bold text-white transition hover:bg-ink/88 disabled:opacity-45"
          >
            {saving ? '整理しています…' : `${tasks.length}件を整理して終える`}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
