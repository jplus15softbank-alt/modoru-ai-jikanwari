'use client';

import { useState } from 'react';
import { CharacterArt } from '@/components/grow/CharacterArt';
import { LevelBar, StatBar } from '@/components/grow/primitives';
import {
  STAGE_LABELS,
  requiredXpFor,
  stageForLevel,
} from '@/lib/grow/leveling';
import { currentTitleName, formatDateKey } from '@/lib/grow/state';
import { STAT_KEYS, type GrowState } from '@/lib/grow/types';

type Props = {
  state: GrowState;
  onRename: (name: string) => void;
  onSelectTitle: (titleId: string) => void;
};

export function ProfileScreen({ state, onRename, onSelectTitle }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(state.characterName);
  const stage = stageForLevel(state.level);
  const title = currentTitleName(state);
  const startedAt = state.startedAt.slice(0, 10);

  return (
    <div className="mx-auto w-full max-w-md px-5 pt-8 pb-28">
      <CharacterArt stage={stage} className="mx-auto h-56 w-56" />

      {editing ? (
        <div className="mt-3 flex items-center justify-center gap-2">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, 12))}
            aria-label="相棒の名前"
            className="w-40 rounded-2xl border border-[var(--grow-line)] bg-white px-4 py-2.5 text-center text-[16px] outline-none focus:border-[var(--grow-leaf)]"
          />
          <button
            type="button"
            onClick={() => {
              const value = draft.trim();
              if (value.length > 0) onRename(value);
              setEditing(false);
            }}
            className="rounded-2xl bg-[var(--grow-ink)] px-4 py-2.5 text-[14px] font-semibold text-white"
          >
            決定
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft(state.characterName);
            setEditing(true);
          }}
          className="mx-auto mt-3 block text-center"
        >
          <span className="text-[21px] font-semibold">
            {state.characterName}
          </span>
          <span className="ml-2 text-[12px] text-[var(--grow-soft)]">
            名前を変える
          </span>
        </button>
      )}

      <p className="mt-1 text-center text-[13px] text-[var(--grow-soft)]">
        {title ?? 'まだ称号はありません'}・{STAGE_LABELS[stage]}
      </p>

      <div className="mt-6 rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(36,51,58,0.06)]">
        <LevelBar
          level={state.level}
          levelXp={state.levelXp}
          requiredXp={requiredXpFor(state.level)}
        />
        <p className="mt-2 text-[12px] text-[var(--grow-soft)] tabular-nums">
          これまでの総XP {state.totalXp}
        </p>
        <div className="mt-5 space-y-2.5">
          {STAT_KEYS.map((key) => (
            <StatBar key={key} statKey={key} value={state.stats[key]} />
          ))}
        </div>
      </div>

      <section className="mt-7">
        <h2 className="text-[16px] font-semibold">称号</h2>
        {state.titles.length === 0 ? (
          <p className="mt-2 text-[13px] text-[var(--grow-soft)]">
            行動を記録すると増えていきます。
          </p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {state.titles.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelectTitle(item.id)}
                  className={`rounded-full border px-4 py-2 text-[13px] transition ${
                    item.id === state.currentTitleId
                      ? 'border-[var(--grow-ink)] bg-[var(--grow-ink)] text-white'
                      : 'border-[var(--grow-line)] bg-white'
                  }`}
                >
                  {item.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-7">
        <h2 className="text-[16px] font-semibold">記憶</h2>
        {state.memories.length === 0 ? (
          <p className="mt-2 text-[13px] text-[var(--grow-soft)]">
            特別だった日のことが、ここに残ります。
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {state.memories.map((memory) => (
              <li
                key={memory.id}
                className="flex items-baseline justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_1px_2px_rgba(36,51,58,0.06)]"
              >
                <span className="text-[14px]">{memory.text}</span>
                <span className="shrink-0 text-[12px] text-[var(--grow-soft)] tabular-nums">
                  {formatDateKey(memory.dateKey)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <dl className="mt-7 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white px-4 py-3 shadow-[0_1px_2px_rgba(36,51,58,0.06)]">
          <dt className="text-[12px] text-[var(--grow-soft)]">総行動記録数</dt>
          <dd className="mt-1 text-[18px] font-semibold tabular-nums">
            {state.activities.length}
          </dd>
        </div>
        <div className="rounded-2xl bg-white px-4 py-3 shadow-[0_1px_2px_rgba(36,51,58,0.06)]">
          <dt className="text-[12px] text-[var(--grow-soft)]">はじめた日</dt>
          <dd className="mt-1 text-[18px] font-semibold tabular-nums">
            {formatDateKey(startedAt)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
