'use client';

import { Plus, Repeat2, Trash2 } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { cn } from '@/lib/utils';
import { toTime } from '@/lib/planner-utils';
import type { Recurrence, SavedItem } from '@/lib/planner-types';

const weekdays = ['日', '月', '火', '水', '木', '金', '土'];

export function RoutineSheet({
  open,
  onOpenChange,
  recurringItems,
  title,
  onTitleChange,
  time,
  onTimeChange,
  duration,
  onDurationChange,
  recurrence,
  onRecurrenceChange,
  days,
  onToggleDay,
  onSave,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recurringItems: SavedItem[];
  title: string;
  onTitleChange: (value: string) => void;
  time: string;
  onTimeChange: (value: string) => void;
  duration: string;
  onDurationChange: (value: string) => void;
  recurrence: Recurrence;
  onRecurrenceChange: (value: Recurrence) => void;
  days: number[];
  onToggleDay: (day: number) => void;
  onSave: () => void;
  onDelete: (item: SavedItem) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[88vh] gap-0 overflow-y-auto rounded-t-[26px] border-ink/8 bg-paper p-0"
      >
        <SheetHeader className="gap-1 px-5 pt-5">
          <div className="mb-1 grid size-11 place-items-center rounded-2xl bg-mint-soft text-mint-dark">
            <Repeat2 className="size-5" />
          </div>
          <SheetTitle className="text-xl font-bold text-ink">
            繰り返し予定
          </SheetTitle>
          <SheetDescription className="text-[12px] text-text-muted">
            決まった予定を、毎日の時間割へ自動で入れます。
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-5 pb-6">
          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <label htmlFor="routine-title" className="text-xs font-bold">
              予定名
              <Input
                id="routine-title"
                value={title}
                onChange={(event) => onTitleChange(event.target.value)}
                className="mt-1.5 h-11 rounded-xl bg-surface"
                placeholder="朝の散歩"
              />
            </label>
            <label htmlFor="routine-time" className="text-xs font-bold">
              開始時刻
              <Input
                id="routine-time"
                type="time"
                value={time}
                onChange={(event) => onTimeChange(event.target.value)}
                className="mt-1.5 h-11 rounded-xl bg-surface"
              />
            </label>
            <label htmlFor="routine-repeat" className="text-xs font-bold">
              くり返し
              <NativeSelect
                id="routine-repeat"
                value={recurrence}
                onChange={(event) =>
                  onRecurrenceChange(event.target.value as Recurrence)
                }
                className="mt-1.5 w-full [&_select]:h-11 [&_select]:rounded-xl [&_select]:bg-surface"
              >
                <NativeSelectOption value="daily">毎日</NativeSelectOption>
                <NativeSelectOption value="weekdays">平日</NativeSelectOption>
                <NativeSelectOption value="custom">
                  曜日を選ぶ
                </NativeSelectOption>
              </NativeSelect>
            </label>
            <label htmlFor="routine-duration" className="text-xs font-bold">
              所要時間
              <Input
                id="routine-duration"
                type="number"
                min="5"
                step="5"
                value={duration}
                onChange={(event) => onDurationChange(event.target.value)}
                className="mt-1.5 h-11 rounded-xl bg-surface"
              />
            </label>
          </div>
          {recurrence === 'custom' && (
            <div>
              <p className="mb-2 text-xs font-bold">曜日</p>
              <div className="flex gap-1.5">
                {weekdays.map((day, index) => (
                  <button
                    key={day}
                    onClick={() => onToggleDay(index)}
                    className={cn(
                      'grid size-9 place-items-center rounded-full border text-xs font-bold transition',
                      days.includes(index)
                        ? 'border-mint bg-mint text-white'
                        : 'border-ink/10 bg-surface text-ink/45',
                    )}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            onClick={onSave}
            disabled={!title.trim()}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-ink text-[13px] font-bold text-white transition hover:bg-ink/88 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="size-4" /> 保存する
          </button>
          {recurringItems.length > 0 && (
            <div className="border-t border-ink/8 pt-4">
              <p className="mb-2 text-xs font-bold text-ink/45">保存済み</p>
              <div className="max-h-40 space-y-2 overflow-auto">
                {recurringItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl bg-surface px-3 py-2.5"
                  >
                    <span className="font-mono text-xs font-bold">
                      {item.fixedStart === null
                        ? '--:--'
                        : toTime(item.fixedStart)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                      {item.title}
                    </span>
                    <Badge variant="outline" className="text-[9px]">
                      {item.recurrence === 'daily'
                        ? '毎日'
                        : item.recurrence === 'weekdays'
                          ? '平日'
                          : item.recurrenceDays
                              .map((day) => weekdays[day])
                              .join('・')}
                    </Badge>
                    <button
                      aria-label="削除"
                      onClick={() => onDelete(item)}
                      className="grid size-8 place-items-center rounded-full text-ink/28 hover:bg-coral-soft hover:text-coral"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
