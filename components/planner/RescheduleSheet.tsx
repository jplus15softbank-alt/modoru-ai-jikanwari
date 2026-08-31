'use client';

import { MessageCircle, RotateCcw, Sparkles } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

const examples = [
  '途中でやめた',
  '予定より長引いた',
  'できなかった',
  '別のことをしたい',
  '急な予定が入った',
] as const;

export function RescheduleSheet({
  open,
  onOpenChange,
  input,
  onInputChange,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  input: string;
  onInputChange: (value: string) => void;
  onApply: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[88vh] gap-0 overflow-y-auto rounded-t-[28px] border-ink/8 bg-paper p-0"
      >
        <SheetHeader className="gap-1 px-5 pt-5 sm:px-6">
          <div className="mb-1 grid size-11 place-items-center rounded-2xl bg-coral-soft text-coral">
            <MessageCircle className="size-5" />
          </div>
          <SheetTitle className="text-xl font-bold tracking-[-0.02em] text-ink">
            予定と違ったことを、そのまま教えて
          </SheetTitle>
          <SheetDescription className="text-[12px] leading-5 text-text-muted">
            反省は不要です。今から先をこちらで組み直します。
          </SheetDescription>
        </SheetHeader>

        <div className="px-5 pb-7 sm:px-6">
          <label className="mt-5 block">
            <span className="sr-only">予定と違ったこと</span>
            <textarea
              value={input}
              onChange={(event) => onInputChange(event.target.value)}
              rows={4}
              placeholder="例：2時間やる予定だったけど、1時間しかできなかった"
              className="w-full resize-none rounded-[20px] border border-ink/10 bg-surface px-4 py-4 text-[15px] leading-6 text-ink shadow-sm outline-none transition placeholder:text-ink/28 focus:border-coral/55 focus:ring-4 focus:ring-coral/10"
            />
          </label>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {examples.map((example) => (
              <button
                key={example}
                onClick={() => onInputChange(example)}
                className="min-h-10 rounded-2xl border border-ink/8 bg-surface px-3 py-2 text-[11px] font-semibold leading-snug text-ink/58 transition hover:border-coral/30 hover:bg-coral-soft hover:text-coral"
              >
                {example}
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-mint-soft px-4 py-3 text-[11px] leading-5 text-mint-dark">
            <Sparkles className="mt-0.5 size-3.5 shrink-0" />
            <span>
              大事な予定と固定予定を優先し、入りきらない分は短縮または明日へ送ります。
            </span>
          </div>

          <button
            disabled={!input.trim()}
            onClick={onApply}
            className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink text-[14px] font-bold text-white transition hover:bg-ink/88 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <RotateCcw className="size-4" /> 今からの予定を直す
          </button>
          <p className="mt-3 text-center text-[10px] text-ink/35">
            できなかった分も、失敗にはしません。
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
