'use client';

import { Brain, ChevronRight, LogOut, Repeat2, Settings2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { toTime } from '@/lib/planner-utils';
import type { PlannerSettings } from '@/lib/planner-types';

export function SettingsScreen({
  settings,
  settingsStart,
  onSettingsStartChange,
  settingsEnd,
  onSettingsEndChange,
  settingsSaveMessage,
  isSavingSettings,
  onSave,
  onOpenRoutine,
  learningEnabled,
  learningSampleCount,
  onLearningEnabledChange,
}: {
  settings: PlannerSettings;
  settingsStart: string;
  onSettingsStartChange: (value: string) => void;
  settingsEnd: string;
  onSettingsEndChange: (value: string) => void;
  settingsSaveMessage: string;
  isSavingSettings: boolean;
  onSave: () => void;
  onOpenRoutine: () => void;
  learningEnabled: boolean;
  learningSampleCount: number;
  onLearningEnabledChange: (enabled: boolean) => void;
}) {
  return (
    <div className="mx-auto max-w-[560px] px-4 pb-28 pt-6 sm:px-6">
      <h1 className="text-[26px] font-bold tracking-[-0.02em] text-ink">
        設定
      </h1>
      <p className="mt-1 text-[13px] text-text-secondary">
        AIが予定を組む範囲や、繰り返しの予定を管理します。
      </p>

      <section className="mt-6 rounded-[20px] border border-ink/8 bg-surface p-4">
        <div className="flex items-center gap-2 text-[13px] font-bold text-ink">
          <Settings2 className="size-4 text-coral" /> 一日の活動時間
        </div>
        <p className="mt-1 text-[11px] leading-4 text-text-muted">
          AIが予定を入れてよい、一日の開始時刻と終了時刻です。現在
          <span className="mx-1 font-mono font-semibold text-ink">
            {toTime(settings.dayStart)}〜{toTime(settings.dayEnd)}
          </span>
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label htmlFor="day-start" className="text-xs font-bold">
            一日の開始
            <Input
              id="day-start"
              type="time"
              value={settingsStart}
              onChange={(event) => onSettingsStartChange(event.target.value)}
              className="mt-1.5 h-11 rounded-xl bg-paper"
            />
          </label>
          <label htmlFor="day-end" className="text-xs font-bold">
            一日の終了
            <Input
              id="day-end"
              type="time"
              value={settingsEnd}
              onChange={(event) => onSettingsEndChange(event.target.value)}
              className="mt-1.5 h-11 rounded-xl bg-paper"
            />
          </label>
        </div>
        <p className="mt-3 rounded-xl bg-mint-soft px-3 py-2.5 text-[10px] leading-5 text-ink/52">
          終了を開始より早い時刻にすると翌日扱いになります。例：12:00〜04:00。入り切らない予定は短縮するか次の活動日へ送ります。
        </p>
        {settingsSaveMessage && (
          <output
            className={cn(
              'mt-3 block rounded-xl px-3 py-2.5 text-xs font-bold',
              settingsSaveMessage.startsWith('保存しました')
                ? 'bg-mint-soft text-mint-dark'
                : 'bg-coral-soft text-coral',
            )}
          >
            {settingsSaveMessage}
          </output>
        )}
        <button
          onClick={onSave}
          disabled={isSavingSettings}
          className="mt-3 flex h-11 w-full items-center justify-center rounded-2xl bg-ink text-[13px] font-bold text-white transition hover:bg-ink/88 disabled:opacity-60"
        >
          {isSavingSettings ? '保存しています…' : '一日の活動時間を保存'}
        </button>
      </section>

      <section className="mt-3 flex items-center gap-3 rounded-[20px] border border-ink/8 bg-surface px-4 py-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-coral-soft text-coral">
          <Brain className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block text-[12px] text-ink">
            実績に合わせて予定を調整
          </strong>
          <span className="mt-0.5 block text-[10px] leading-4 text-ink/42">
            {learningSampleCount < 5
              ? `あと${5 - learningSampleCount}件で、少しずつ学習を反映します`
              : `${learningSampleCount}件の実績を、断定せず少しずつ反映中`}
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={learningEnabled}
          aria-label="実績学習を切り替える"
          onClick={() => onLearningEnabledChange(!learningEnabled)}
          className={`relative h-7 w-12 shrink-0 overflow-hidden rounded-full transition ${learningEnabled ? 'bg-mint' : 'bg-ink/15'}`}
        >
          <span
            className={`absolute left-0 top-1 size-5 rounded-full bg-white shadow-sm transition-transform ${learningEnabled ? 'translate-x-6' : 'translate-x-1'}`}
          />
        </button>
      </section>

      <button
        onClick={onOpenRoutine}
        className="mt-3 flex w-full items-center gap-3 rounded-[20px] border border-mint/18 bg-mint-soft px-4 py-3.5 text-left transition hover:border-mint/35"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-mint-dark">
          <Repeat2 className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block text-[12px] text-mint-dark">
            繰り返し予定を管理
          </strong>
          <span className="mt-0.5 block text-[10px] text-ink/42">
            毎日・平日・曜日指定の予定を編集
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-mint-dark/50" />
      </button>

      <form action="/auth/signout" method="post" className="mt-3">
        <button
          type="submit"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-ink/10 bg-surface text-[12px] font-bold text-text-secondary transition hover:border-coral/30 hover:text-coral"
        >
          <LogOut className="size-4" /> ログアウト
        </button>
      </form>
    </div>
  );
}
