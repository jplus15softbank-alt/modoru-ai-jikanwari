'use client';

import { CalendarDays } from 'lucide-react';
import { addDaysKey, todayKey } from '@/lib/planner-schedule';
import { dateFromKey, dateLabelFromKey } from '@/lib/planner-utils';
import { cn } from '@/lib/utils';

export function DateStrip({
  selectedDate,
  onChange,
  compact = false,
}: {
  selectedDate: string;
  onChange: (date: string) => void;
  compact?: boolean;
}) {
  const today = todayKey();
  const firstDate = selectedDate < today ? selectedDate : today;
  const dates = Array.from({ length: 7 }, (_, index) =>
    addDaysKey(firstDate, index),
  );
  const selectedInStrip = dates.includes(selectedDate);

  return (
    <div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {dates.map((date, index) => {
          const value = dateFromKey(date);
          const active = date === selectedDate;
          return (
            <button
              key={date}
              type="button"
              onClick={() => onChange(date)}
              aria-pressed={active}
              className={cn(
                'flex min-w-12 shrink-0 flex-col items-center rounded-xl border px-2 py-2 transition',
                active
                  ? 'border-ink bg-ink text-white shadow-sm'
                  : 'border-ink/8 bg-surface text-ink/52 hover:border-mint/40',
                compact && 'min-w-11 px-1.5 py-1.5',
              )}
            >
              <span className="text-[9px] font-semibold">
                {index === 0
                  ? '今日'
                  : new Intl.DateTimeFormat('ja-JP', {
                      weekday: 'short',
                    }).format(value)}
              </span>
              <span className="mt-0.5 font-mono text-sm font-bold">
                {value.getDate()}
              </span>
            </button>
          );
        })}
        <label
          className={cn(
            'relative flex min-w-16 shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2 transition',
            selectedInStrip
              ? 'border-ink/8 bg-surface text-ink/48 hover:border-mint/40'
              : 'border-coral/35 bg-coral-soft text-coral',
          )}
        >
          <CalendarDays className="size-3.5" />
          <span className="mt-0.5 max-w-16 truncate text-[9px] font-bold">
            {selectedInStrip ? '別の日' : dateLabelFromKey(selectedDate)}
          </span>
          <input
            type="date"
            value={selectedDate}
            min={firstDate}
            onChange={(event) =>
              event.target.value && onChange(event.target.value)
            }
            aria-label="カレンダーから日付を選ぶ"
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}
