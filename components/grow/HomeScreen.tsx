'use client';

import { useState } from 'react';
import { CharacterArt } from '@/components/grow/CharacterArt';
import { LevelBar, StatBar } from '@/components/grow/primitives';
import { requiredXpFor, stageForLevel } from '@/lib/grow/leveling';
import { currentTitleName, formatDateKey, streakDays } from '@/lib/grow/state';
import { STAT_KEYS, STAT_LABELS, type GrowState } from '@/lib/grow/types';

type Props = {
  state: GrowState;
  submitting: boolean;
  onSubmit: (text: string) => void;
  onOpenProfile: () => void;
  onOpenHistory: () => void;
};

export function HomeScreen({
  state,
  submitting,
  onSubmit,
  onOpenProfile,
  onOpenHistory,
}: Props) {
  const [text, setText] = useState('');
  const stage = stageForLevel(state.level);
  const title = currentTitleName(state);
  const streak = streakDays(state);
  const recent = state.activities.slice(0, 3);

  const submit = () => {
    const value = text.trim();
    if (value.length === 0 || submitting) return;
    onSubmit(value);
    setText('');
  };

  return (
    <div className="mx-auto w-full max-w-md px-5 pt-8 pb-28">
      <button
        type="button"
        onClick={onOpenProfile}
        aria-label={`${state.characterName}のプロフィールを見る`}
        className="block w-full rounded-3xl px-2 py-1 text-center transition active:scale-[0.99]"
      >
        <CharacterArt stage={stage} className="mx-auto h-56 w-56" />
        <p className="mt-1 text-[19px] font-semibold">{state.characterName}</p>
        {title && (
          <p className="mt-1 text-[13px] text-[var(--grow-soft)]">{title}</p>
        )}
      </button>

      <div className="mt-5 rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(36,51,58,0.06)]">
        <LevelBar
          level={state.level}
          levelXp={state.levelXp}
          requiredXp={requiredXpFor(state.level)}
        />
        <div className="mt-5 space-y-2.5">
          {STAT_KEYS.map((key) => (
            <StatBar key={key} statKey={key} value={state.stats[key]} />
          ))}
        </div>
        {streak >= 2 && (
          <p className="mt-4 text-center text-[13px] text-[var(--grow-soft)]">
            {streak}日つづけて記録しています
          </p>
        )}
      </div>

      <div className="mt-6">
        <h2 className="text-[17px] font-semibold">今日は何をした？</h2>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, 500))}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter')
              submit();
          }}
          rows={3}
          placeholder="例：初めて一人で富士山に登った。きつかったけど登頂できた。"
          aria-label="今日やったこと"
          className="mt-3 w-full resize-none rounded-3xl border border-[var(--grow-line)] bg-white px-5 py-4 text-[15px] leading-relaxed outline-none placeholder:text-[#b3aea3] focus:border-[var(--grow-leaf)]"
        />
        <button
          type="button"
          onClick={submit}
          disabled={text.trim().length === 0 || submitting}
          className="mt-3 w-full rounded-2xl bg-[var(--grow-ink)] py-4 text-[16px] font-semibold text-white transition active:scale-[0.99] disabled:opacity-35"
        >
          {submitting ? '読みとっています…' : '記録する'}
        </button>
      </div>

      {recent.length > 0 && (
        <div className="mt-9">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[17px] font-semibold">最近の成長</h2>
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-[13px] text-[var(--grow-soft)] underline underline-offset-4"
            >
              すべて見る
            </button>
          </div>
          <ul className="mt-3 space-y-3">
            {recent.map((activity) => (
              <li
                key={activity.id}
                className="rounded-3xl bg-white p-4 shadow-[0_1px_2px_rgba(36,51,58,0.06)]"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[15px] leading-snug font-medium">
                    {activity.summary}
                  </p>
                  <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[var(--grow-sun)]">
                    +{activity.xp} XP
                  </span>
                </div>
                <p className="mt-1.5 text-[12px] text-[var(--grow-soft)]">
                  {formatDateKey(activity.dateKey)}
                  {STAT_KEYS.filter((key) => activity.stats[key] > 0)
                    .map(
                      (key) => `　${STAT_LABELS[key]} +${activity.stats[key]}`,
                    )
                    .join('')}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
