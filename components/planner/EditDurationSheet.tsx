'use client';

import { Pencil } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import type { Task } from '@/lib/planner-types';

export function EditDurationSheet({
  task,
  duration,
  onDurationChange,
  onOpenChange,
  onSave,
}: {
  task: Task | null;
  duration: string;
  onDurationChange: (value: string) => void;
  onOpenChange: (open: boolean) => void;
  onSave: () => void;
}) {
  return (
    <Sheet open={Boolean(task)} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="gap-0 rounded-t-[26px] border-ink/8 bg-paper p-0"
      >
        <SheetHeader className="gap-1 px-5 pt-5">
          <div className="mb-1 grid size-11 place-items-center rounded-2xl bg-sun/20 text-ink">
            <Pencil className="size-5" />
          </div>
          <SheetTitle className="text-lg font-bold text-ink">
            所要時間を変える
          </SheetTitle>
          <SheetDescription className="text-[12px] text-text-muted">
            {task?.title}のあとも、自動で並べ直します。
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-5 pb-6">
          <label htmlFor="edit-duration" className="text-xs font-bold">
            所要時間（分）
            <Input
              id="edit-duration"
              type="number"
              min="5"
              max="720"
              step="5"
              value={duration}
              onChange={(event) => onDurationChange(event.target.value)}
              className="mt-1.5 h-12 rounded-xl bg-surface text-lg font-bold"
            />
          </label>
          <button
            onClick={onSave}
            className="flex h-11 w-full items-center justify-center rounded-2xl bg-ink text-[13px] font-bold text-white transition hover:bg-ink/88"
          >
            変更して組み直す
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
