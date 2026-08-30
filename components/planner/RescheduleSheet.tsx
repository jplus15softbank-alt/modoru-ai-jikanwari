'use client';

import { AlarmClock, Check, RotateCcw } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const reasons = [
  { id: 'overslept', label: '寝坊した', note: '今から始め直す' },
  { id: 'overrun', label: '長引いた', note: '遅れを吸収する' },
  { id: 'tired', label: '疲れた', note: '負荷を軽くする' },
  { id: 'urgent', label: '急用が入った', note: '固定予定を守る' },
  { id: 'procrastinated', label: 'サボった', note: '大丈夫、戻ろう' },
  { id: 'other', label: 'その他', note: '残りだけ整える' },
] as const;

export function RescheduleSheet({
  open,
  onOpenChange,
  selectedReason,
  onSelectReason,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedReason: string | null;
  onSelectReason: (reason: string) => void;
  onApply: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[88vh] gap-0 overflow-y-auto rounded-t-[26px] border-ink/8 bg-paper p-0"
      >
        <SheetHeader className="gap-1 px-5 pt-5">
          <div className="mb-1 grid size-11 place-items-center rounded-2xl bg-coral-soft text-coral">
            <AlarmClock className="size-5" />
          </div>
          <SheetTitle className="text-xl font-bold tracking-[-0.02em] text-ink">
            大丈夫。何がありましたか？
          </SheetTitle>
          <SheetDescription className="text-[12px] leading-5 text-text-muted">
            理由は残りの予定を整えるためだけに使います。反省会はしません。
          </SheetDescription>
        </SheetHeader>
        <div className="px-5 pb-6">
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {reasons.map((reason) => (
              <button
                key={reason.id}
                onClick={() => onSelectReason(reason.id)}
                className={cn(
                  'min-h-11 rounded-2xl border p-3.5 text-left transition',
                  selectedReason === reason.id
                    ? 'border-coral bg-coral-soft shadow-sm'
                    : 'border-ink/8 bg-surface hover:border-ink/16',
                )}
              >
                <strong className="block text-xs text-ink">
                  {reason.label}
                </strong>
                <span className="mt-0.5 block text-[9px] text-ink/38">
                  {reason.note}
                </span>
              </button>
            ))}
          </div>
          {selectedReason && (
            <div className="mt-4 rounded-2xl border border-mint/18 bg-mint-soft p-4">
              <p className="text-xs font-bold text-mint-dark">
                こんなふうに直します
              </p>
              <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-ink/56">
                <li className="flex gap-2">
                  <Check className="mt-1 size-3 shrink-0 text-mint" />
                  大事な予定と固定予定は残す
                </li>
                <li className="flex gap-2">
                  <Check className="mt-1 size-3 shrink-0 text-mint" />
                  軽いタスクは短くするか、明日へ送る
                </li>
                <li className="flex gap-2">
                  <Check className="mt-1 size-3 shrink-0 text-mint" />
                  現在時刻から10分の余白つきで並べ直す
                </li>
              </ul>
            </div>
          )}
          <button
            disabled={!selectedReason}
            onClick={onApply}
            className="mt-5 flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-ink text-[14px] font-bold text-white transition hover:bg-ink/88 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="size-4" /> このプランで進める
          </button>
          <p className="mt-3 text-center text-[10px] text-ink/35">
            今日できなかった分は、失敗ではありません。
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
