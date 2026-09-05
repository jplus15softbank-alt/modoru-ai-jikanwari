'use client';

import { formatDateKey } from '@/lib/grow/state';
import {
  RARITY_LABELS,
  STAT_KEYS,
  STAT_LABELS,
  type Activity,
  type GrowState,
} from '@/lib/grow/types';

type Props = { state: GrowState };

function groupByDate(activities: Activity[]): [string, Activity[]][] {
  const groups = new Map<string, Activity[]>();
  for (const activity of activities) {
    const list = groups.get(activity.dateKey);
    if (list) list.push(activity);
    else groups.set(activity.dateKey, [activity]);
  }
  return [...groups.entries()];
}

export function HistoryScreen({ state }: Props) {
  const groups = groupByDate(state.activities);

  return (
    <div className="mx-auto w-full max-w-md px-5 pt-8 pb-28">
      <h1 className="text-[22px] font-semibold">きろく</h1>
      <p className="mt-1 text-[13px] text-[var(--grow-soft)]">
        これまでに{state.activities.length}回の行動を残しています。
      </p>

      {groups.length === 0 && (
        <p className="mt-16 text-center text-[14px] text-[var(--grow-soft)]">
          まだ記録はありません。
          <br />
          今日やったことを、ひとつ書いてみてください。
        </p>
      )}

      <div className="mt-7 space-y-8">
        {groups.map(([dateKey, items]) => (
          <section key={dateKey}>
            <h2 className="text-[13px] tracking-wide text-[var(--grow-soft)] tabular-nums">
              {formatDateKey(dateKey)}
            </h2>
            <ul className="mt-3 space-y-3">
              {items.map((activity) => (
                <li
                  key={activity.id}
                  className="rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(36,51,58,0.06)]"
                >
                  <p className="text-[15px] leading-relaxed">
                    「{activity.text}」
                  </p>
                  <p className="mt-3 text-[15px] font-semibold tabular-nums text-[var(--grow-sun)]">
                    +{activity.xp} XP
                  </p>
                  <ul className="mt-2 space-y-0.5">
                    {STAT_KEYS.filter((key) => activity.stats[key] > 0).map(
                      (key) => (
                        <li
                          key={key}
                          className="text-[13px] text-[var(--grow-soft)]"
                        >
                          {STAT_LABELS[key]}{' '}
                          <span className="tabular-nums">
                            +{activity.stats[key]}
                          </span>
                        </li>
                      ),
                    )}
                  </ul>
                  {activity.memory && (
                    <div className="mt-3 rounded-2xl bg-[#f6f2ea] px-4 py-3">
                      <p className="text-[11px] tracking-[0.18em] text-[var(--grow-soft)]">
                        MEMORY
                      </p>
                      <p className="mt-1 text-[14px] font-medium">
                        {activity.memory}
                      </p>
                    </div>
                  )}
                  {activity.rarity !== 'common' && (
                    <p className="mt-3 text-[12px] text-[var(--grow-soft)]">
                      {RARITY_LABELS[activity.rarity]}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
