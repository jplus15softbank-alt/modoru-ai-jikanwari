'use client';

import { useState } from 'react';
import {
  ChevronDown,
  Inbox,
  Plus,
  Repeat2,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { savedLine } from '@/lib/planner-schedule';
import type { Priority, SavedItem } from '@/lib/planner-types';
import { DateStrip } from './DateStrip';

type DraftTask = {
  index: number;
  title: string;
  priority: Priority;
  timingLabel: string;
  suggestedDuration?: number;
  estimateLabel?: string;
  suggestionApplied?: boolean;
};

export function QuickAddSheet({
  open,
  onOpenChange,
  selectedDate,
  onDateChange,
  input,
  onInputChange,
  draftTasks,
  onPriorityChange,
  onApplyDurationSuggestion,
  quickItems,
  onAppendSaved,
  onDeleteSaved,
  carryoverCount,
  onCarryOver,
  onDismissCarryover,
  weeklyCount,
  onOpenWeekly,
  onOpenRoutine,
  onGenerate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDate: string;
  onDateChange: (date: string) => void;
  input: string;
  onInputChange: (value: string) => void;
  draftTasks: DraftTask[];
  onPriorityChange: (title: string, priority: Priority) => void;
  onApplyDurationSuggestion: (title: string, duration: number) => void;
  quickItems: SavedItem[];
  onAppendSaved: (item: SavedItem) => void;
  onDeleteSaved: (item: SavedItem) => void;
  carryoverCount: number;
  onCarryOver: () => void;
  onDismissCarryover: () => void;
  weeklyCount: number;
  onOpenWeekly: () => void;
  onOpenRoutine: () => void;
  onGenerate: () => void;
}) {
  const [showDetails, setShowDetails] = useState(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="h-[min(88dvh,760px)] max-h-[88dvh] gap-0 overflow-hidden overscroll-contain rounded-t-[26px] border-ink/8 bg-paper p-0"
      >
        <SheetHeader className="shrink-0 gap-1 px-5 pb-1 pt-5">
          <SheetTitle className="text-xl font-bold tracking-[-0.02em] text-ink">
            何をする？
          </SheetTitle>
          <SheetDescription className="text-[12px] text-text-muted">
            日付を選び、「ジム 18:00〜19:00」のように書けます。
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
          <div className="mt-3">
            <p className="mb-2 text-[10px] font-bold text-ink/42">追加する日</p>
            <DateStrip
              selectedDate={selectedDate}
              onChange={onDateChange}
              compact
            />
          </div>
          <Textarea
            id="quick-add-input"
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            className="mt-3 min-h-[104px] resize-none rounded-[16px] border-ink/8 bg-surface px-4 py-3.5 text-[14px] leading-7 shadow-inner shadow-ink/[0.02] focus-visible:border-mint/60 focus-visible:ring-mint/10"
            placeholder={`例：
企画書のたたき台 80分
ランチ 絶対12時 60分
読書 昼ごろならいつでも 30分`}
          />

          {carryoverCount > 0 && (
            <div className="mt-3 rounded-2xl border border-sun/30 bg-sun/10 p-3">
              <p className="text-[11px] font-bold text-ink/70">
                昨日の未完了が{carryoverCount}件あります
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  onClick={onCarryOver}
                  className="rounded-full bg-ink px-3 py-1.5 text-[10px] font-bold text-white transition hover:bg-ink/85"
                >
                  今日に持ってくる
                </button>
                <button
                  onClick={onDismissCarryover}
                  className="rounded-full px-3 py-1.5 text-[10px] font-semibold text-ink/42 transition hover:bg-white hover:text-ink"
                >
                  今回は入れない
                </button>
              </div>
            </div>
          )}

          {draftTasks.length > 0 && (
            <div className="mt-3 rounded-2xl border border-ink/7 bg-surface-subtle p-2.5">
              <div className="mb-2 flex items-center justify-between px-1">
                <p className="text-[10px] font-bold text-ink/58">
                  推定内容・優先順位
                </p>
                <p className="text-[9px] text-ink/32">タップで変更</p>
              </div>
              <div className="max-h-[180px] space-y-1.5 overflow-y-auto pr-0.5">
                {draftTasks.map((draft) => (
                  <div
                    key={`${draft.index}-${draft.title}`}
                    className="flex items-center gap-2 rounded-xl bg-surface px-2.5 py-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-semibold text-ink/68">
                        {draft.title}
                      </span>
                      <span
                        className={cn(
                          'mt-0.5 block text-[9px] font-semibold',
                          draft.timingLabel.startsWith('固定')
                            ? 'text-coral'
                            : draft.timingLabel.startsWith('柔軟')
                              ? 'text-mint-dark'
                              : 'text-ink/30',
                        )}
                      >
                        {draft.timingLabel}
                      </span>
                      {draft.estimateLabel && (
                        <button
                          type="button"
                          onClick={() =>
                            draft.suggestedDuration &&
                            onApplyDurationSuggestion(
                              draft.title,
                              draft.suggestedDuration,
                            )
                          }
                          className={cn(
                            'mt-1 rounded-full px-2 py-1 text-left text-[9px] font-bold transition',
                            draft.suggestionApplied
                              ? 'bg-mint-soft text-mint-dark'
                              : 'bg-sun/20 text-ink/58 hover:bg-sun/35',
                          )}
                        >
                          {draft.suggestionApplied
                            ? `提案の${draft.suggestedDuration}分を使用中`
                            : draft.estimateLabel}
                        </button>
                      )}
                    </span>
                    <div
                      className="flex shrink-0 rounded-lg bg-paper p-0.5"
                      aria-label={`${draft.title}の優先順位`}
                    >
                      {(
                        [
                          { value: 'high', label: '大事' },
                          { value: 'medium', label: '通常' },
                          { value: 'low', label: 'あとで' },
                        ] as const
                      ).map((choice) => (
                        <button
                          key={choice.value}
                          onClick={() =>
                            onPriorityChange(draft.title, choice.value)
                          }
                          aria-pressed={draft.priority === choice.value}
                          className={cn(
                            'rounded-md px-2 py-1 text-[9px] font-bold transition sm:px-2.5',
                            draft.priority === choice.value
                              ? choice.value === 'high'
                                ? 'bg-coral text-white shadow-sm'
                                : choice.value === 'low'
                                  ? 'bg-sun/35 text-ink shadow-sm'
                                  : 'bg-ink text-white shadow-sm'
                              : 'text-ink/35 hover:text-ink',
                          )}
                        >
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={() => setShowDetails((current) => !current)}
            aria-expanded={showDetails}
            aria-controls="quick-add-details"
            className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-ink/45 transition hover:text-ink"
          >
            <ChevronDown
              className={cn('size-3.5 transition', showDetails && 'rotate-180')}
            />
            詳細を設定
          </button>

          {showDetails && (
            <div id="quick-add-details" className="mt-2 space-y-2">
              {quickItems.length > 0 && (
                <div>
                  <p className="mb-2 text-[10px] font-bold text-ink/38">
                    よく使う予定
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {quickItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex max-w-full items-center rounded-full border border-ink/8 bg-surface text-ink/60 transition hover:border-mint/35 hover:text-ink"
                      >
                        <button
                          onClick={() => onAppendSaved(item)}
                          className="flex min-w-0 items-center gap-1.5 py-1.5 pl-2.5 pr-1 text-left text-[10px] font-semibold"
                        >
                          {item.favorite && (
                            <Star className="size-3 shrink-0 fill-sun text-sun-dark" />
                          )}
                          <span className="truncate">{savedLine(item)}</span>
                          <Plus className="size-3 shrink-0" />
                        </button>
                        <button
                          aria-label={`${item.title}を削除`}
                          onClick={() => onDeleteSaved(item)}
                          className="mr-1 grid size-6 shrink-0 place-items-center rounded-full text-ink/25 transition hover:bg-coral-soft hover:text-coral"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  onClick={onOpenWeekly}
                  className="flex items-center gap-3 rounded-2xl border border-sun/25 bg-sun/10 px-3 py-3 text-left transition hover:border-sun/45"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-surface text-sun-dark">
                    <Inbox className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-[11px] text-ink">
                      今週やること箱
                    </strong>
                    <span className="mt-0.5 block text-[9px] text-ink/42">
                      {weeklyCount}件あずかり中
                    </span>
                  </span>
                </button>
                <button
                  onClick={onOpenRoutine}
                  className="flex items-center gap-3 rounded-2xl border border-mint/18 bg-mint-soft px-3 py-3 text-left transition hover:border-mint/35"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-surface text-mint-dark">
                    <Repeat2 className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-[11px] text-mint-dark">
                      繰り返し予定
                    </strong>
                    <span className="mt-0.5 block text-[9px] text-ink/42">
                      毎日・平日・曜日指定
                    </span>
                  </span>
                </button>
              </div>
            </div>
          )}

          <p className="mt-3 text-[10px] leading-4 text-ink/38">
            「絶対12時」は固定、「昼ごろならいつでも」は柔軟に配置します
          </p>
        </div>
        <div className="shrink-0 border-t border-ink/7 bg-paper px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <button
            onClick={onGenerate}
            className="flex h-12 w-full items-center justify-center gap-1.5 rounded-[14px] bg-ink text-[14px] font-bold text-white shadow-lg shadow-ink/10 transition hover:bg-ink/88 active:translate-y-px"
          >
            <Sparkles className="size-4" /> 追加する
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
