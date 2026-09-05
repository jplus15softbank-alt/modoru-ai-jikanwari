'use client';

import { CharacterArt } from '@/components/grow/CharacterArt';
import { StatBar, useCountUp } from '@/components/grow/primitives';
import { stageForLevel } from '@/lib/grow/leveling';
import { RARITY_LABELS, STAT_KEYS } from '@/lib/grow/types';
import type { ApplyOutcome } from '@/lib/grow/state';

type Props = {
  outcome: ApplyOutcome;
  onClose: () => void;
};

export function GrowthResult({ outcome, onClose }: Props) {
  const { before, state, activity, levelUps, newTitles, newMemory } = outcome;
  const gained = STAT_KEYS.filter((key) => activity.stats[key] > 0);
  const xp = useCountUp(0, activity.xp, 900, 250);
  const stageBefore = stageForLevel(before.level);
  const stageAfter = stageForLevel(state.level);
  const stageChanged = stageBefore !== stageAfter;

  return (
    <div className="grow-app fixed inset-0 z-50 overflow-y-auto">
      <div className="mx-auto w-full max-w-md px-6 pt-10 pb-32">
        <p className="text-center text-[13px] tracking-[0.2em] text-[var(--grow-soft)]">
          {RARITY_LABELS[activity.rarity]}
        </p>
        <h1 className="mt-2 text-center text-[24px] font-semibold">
          今日の成長
        </h1>

        <CharacterArt
          stage={stageAfter}
          celebrating={levelUps > 0}
          className="mx-auto mt-4 h-48 w-48"
        />

        <p className="mt-2 text-center text-[15px] leading-relaxed">
          {activity.summary}
        </p>

        <div
          className="grow-rise mt-7 rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(36,51,58,0.06)]"
          style={{ animationDelay: '120ms' }}
        >
          {gained.length > 0 ? (
            <div className="space-y-3.5">
              {gained.map((key, index) => (
                <div key={key}>
                  <p className="mb-1 text-[13px] tabular-nums text-[var(--grow-soft)]">
                    {before.stats[key]} → {state.stats[key]}
                  </p>
                  <StatBar
                    statKey={key}
                    value={state.stats[key]}
                    delta={activity.stats[key]}
                    animateFrom={before.stats[key]}
                    delay={300 + index * 180}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-[14px] text-[var(--grow-soft)]">
              今日は静かな一日。記録できたことが次につながります。
            </p>
          )}

          <p className="mt-6 text-center text-[30px] font-semibold tabular-nums text-[var(--grow-sun)]">
            +{xp} XP
          </p>
        </div>

        {levelUps > 0 && (
          <div
            className="grow-pop mt-4 rounded-3xl bg-[var(--grow-ink)] p-5 text-center text-white"
            style={{ animationDelay: '700ms' }}
          >
            <p className="text-[12px] tracking-[0.2em] opacity-70">LEVEL UP</p>
            <p className="mt-1 text-[22px] font-semibold tabular-nums">
              Lv.{before.level} → Lv.{state.level}
            </p>
            {stageChanged && (
              <p className="mt-2 text-[13px] opacity-80">
                {state.characterName}のすがたが変わった
              </p>
            )}
          </div>
        )}

        {newMemory && (
          <div
            className="grow-rise mt-4 rounded-3xl border border-[var(--grow-line)] p-5"
            style={{ animationDelay: '850ms' }}
          >
            <p className="text-[12px] tracking-[0.18em] text-[var(--grow-soft)]">
              NEW MEMORY
            </p>
            <p className="mt-2 text-[16px] font-medium">{newMemory.text}</p>
          </div>
        )}

        {newTitles.length > 0 && (
          <div
            className="grow-rise mt-4 rounded-3xl border border-[var(--grow-sun)] bg-[#fdf6e6] p-5"
            style={{ animationDelay: '950ms' }}
          >
            <p className="text-[12px] tracking-[0.18em] text-[#a97f1f]">
              NEW TITLE
            </p>
            <ul className="mt-2 space-y-1">
              {newTitles.map((title) => (
                <li key={title.id} className="text-[16px] font-medium">
                  {title.name}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p
          className="grow-rise mt-6 text-center text-[14px] leading-relaxed text-[var(--grow-soft)]"
          style={{ animationDelay: '1050ms' }}
        >
          {activity.message}
        </p>
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 bg-gradient-to-t from-[var(--grow-bg)] via-[var(--grow-bg)] to-transparent px-6 pt-8 pb-6">
        <div className="mx-auto w-full max-w-md">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-[var(--grow-ink)] py-4 text-[16px] font-semibold text-white transition active:scale-[0.99]"
          >
            ホームへ
          </button>
        </div>
      </div>
    </div>
  );
}
