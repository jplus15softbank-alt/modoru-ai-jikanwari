'use client';

import { Inbox, Plus, Trash2 } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import type { Priority, WeeklyTask } from '@/lib/planner-types';

export function WeeklyBoxSheet({
  open,
  onOpenChange,
  weeklyTasks,
  title,
  onTitleChange,
  duration,
  onDurationChange,
  priority,
  onPriorityChange,
  onSave,
  onMoveToToday,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  weeklyTasks: WeeklyTask[];
  title: string;
  onTitleChange: (value: string) => void;
  duration: string;
  onDurationChange: (value: string) => void;
  priority: Priority;
  onPriorityChange: (value: Priority) => void;
  onSave: () => void;
  onMoveToToday: (item: WeeklyTask) => void;
  onDelete: (item: WeeklyTask) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[88vh] gap-0 overflow-y-auto rounded-t-[26px] border-ink/8 bg-paper p-0"
      >
        <SheetHeader className="gap-1 px-5 pt-5">
          <div className="mb-1 grid size-11 place-items-center rounded-2xl bg-sun/15 text-sun-dark">
            <Inbox className="size-5" />
          </div>
          <SheetTitle className="text-xl font-bold text-ink">
            今週やること箱
          </SheetTitle>
          <SheetDescription className="text-[12px] text-text-muted">
            日付はまだ決めず、今週中にやりたいことを預けます。
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-5 pb-6">
          <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
            <label htmlFor="weekly-title" className="text-xs font-bold">
              やること
              <Input
                id="weekly-title"
                value={title}
                onChange={(event) => onTitleChange(event.target.value)}
                className="mt-1.5 h-11 rounded-xl bg-surface"
                placeholder="資料の下書き"
              />
            </label>
            <label htmlFor="weekly-duration" className="text-xs font-bold">
              所要時間
              <Input
                id="weekly-duration"
                type="number"
                min="5"
                step="5"
                value={duration}
                onChange={(event) => onDurationChange(event.target.value)}
                className="mt-1.5 h-11 rounded-xl bg-surface"
              />
            </label>
            <label
              htmlFor="weekly-priority"
              className="text-xs font-bold sm:col-span-2"
            >
              優先度
              <NativeSelect
                id="weekly-priority"
                value={priority}
                onChange={(event) =>
                  onPriorityChange(event.target.value as Priority)
                }
                className="mt-1.5 w-full [&_select]:h-11 [&_select]:rounded-xl [&_select]:bg-surface"
              >
                <NativeSelectOption value="high">大事</NativeSelectOption>
                <NativeSelectOption value="medium">通常</NativeSelectOption>
                <NativeSelectOption value="low">
                  余裕があれば
                </NativeSelectOption>
              </NativeSelect>
            </label>
          </div>
          <button
            onClick={onSave}
            disabled={!title.trim()}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-ink text-[13px] font-bold text-white transition hover:bg-ink/88 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="size-4" /> 今週箱に預ける
          </button>
          <div className="border-t border-ink/8 pt-4">
            <p className="mb-2 text-xs font-bold text-ink/45">
              今週の残り {weeklyTasks.length}件
            </p>
            {weeklyTasks.length > 0 ? (
              <div className="max-h-56 space-y-2 overflow-auto">
                {weeklyTasks.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-[9px] text-ink/38">
                        {item.duration}分・
                        {item.priority === 'high'
                          ? '大事'
                          : item.priority === 'low'
                            ? '余裕があれば'
                            : '通常'}
                      </span>
                    </span>
                    <button
                      onClick={() => onMoveToToday(item)}
                      className="shrink-0 rounded-full bg-mint-soft px-3 py-1.5 text-[10px] font-bold text-mint-dark transition hover:bg-mint/20"
                    >
                      今日へ
                    </button>
                    <button
                      aria-label={`${item.title}を削除`}
                      onClick={() => onDelete(item)}
                      className="grid size-8 shrink-0 place-items-center rounded-full text-ink/28 hover:bg-coral-soft hover:text-coral"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-surface/70 px-3 py-6 text-center text-[11px] text-ink/38">
                今週箱は空です
              </p>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
