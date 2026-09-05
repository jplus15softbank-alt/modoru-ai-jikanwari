'use client';

import { useCallback, useEffect, useState } from 'react';
import { GrowthResult } from '@/components/grow/GrowthResult';
import { HistoryScreen } from '@/components/grow/HistoryScreen';
import { HomeScreen } from '@/components/grow/HomeScreen';
import { OnboardingFlow } from '@/components/grow/OnboardingFlow';
import { ProfileScreen } from '@/components/grow/ProfileScreen';
import {
  analyzeLocally,
  normalizeResult,
  ruleIdsFor,
} from '@/lib/grow/analysis';
import {
  applyAnalysis,
  createInitialState,
  loadState,
  repeatCountsFor,
  saveState,
  streakDays,
  type ApplyOutcome,
} from '@/lib/grow/state';
import type {
  AnalysisResult,
  AnalysisSource,
  GrowState,
} from '@/lib/grow/types';

type Tab = 'home' | 'history' | 'profile';

const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'ホーム' },
  { id: 'history', label: 'きろく' },
  { id: 'profile', label: '相棒' },
];

export default function GrowPage() {
  const [state, setState] = useState<GrowState | null>(null);
  const [tab, setTab] = useState<Tab>('home');
  const [outcome, setOutcome] = useState<ApplyOutcome | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // localStorageはクライアントでしか読めないため、初回描画後に復元する。
    // oxlint-disable-next-line react/react-compiler
    setState(loadState() ?? createInitialState());
  }, []);

  const update = useCallback((next: GrowState) => {
    setState(next);
    saveState(next);
  }, []);

  const handleSubmit = useCallback(
    async (text: string) => {
      if (!state) return;
      setSubmitting(true);

      const ruleIds = ruleIdsFor(text);
      const repeatCounts = repeatCountsFor(state, ruleIds);
      const streak = streakDays(state);
      const ownedTitles = state.titles.map((title) => title.name);

      let result: AnalysisResult | null = null;
      let source: AnalysisSource = 'local';

      try {
        const response = await fetch('/api/grow/analyze', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            text,
            repeatCounts,
            streakDays: streak,
            ownedTitles,
          }),
        });
        if (response.ok) {
          const data = (await response.json()) as {
            result?: unknown;
            source?: string;
          };
          result = normalizeResult(data.result, text.slice(0, 24));
          source = data.source === 'ai' ? 'ai' : 'local';
        }
      } catch {
        // オフラインでも記録を止めない。
      }

      if (!result) {
        const { ruleIds: _ids, ...local } = analyzeLocally(text, {
          repeatCounts,
          streakDays: streak,
          ownedTitles,
        });
        result = local;
        source = 'local';
      }

      const applied = applyAnalysis(state, text, result, source);
      update(applied.state);
      setOutcome(applied);
      setSubmitting(false);
    },
    [state, update],
  );

  if (!state) {
    return <div className="grow-app min-h-dvh" />;
  }

  if (!state.onboarded) {
    return (
      <OnboardingFlow
        onComplete={(name) =>
          update({ ...state, characterName: name, onboarded: true })
        }
      />
    );
  }

  return (
    <div className="grow-app min-h-dvh">
      {tab === 'home' && (
        <HomeScreen
          state={state}
          submitting={submitting}
          onSubmit={(text) => {
            void handleSubmit(text);
          }}
          onOpenProfile={() => setTab('profile')}
          onOpenHistory={() => setTab('history')}
        />
      )}
      {tab === 'history' && <HistoryScreen state={state} />}
      {tab === 'profile' && (
        <ProfileScreen
          state={state}
          onRename={(name) => update({ ...state, characterName: name })}
          onSelectTitle={(titleId) =>
            update({
              ...state,
              currentTitleId: state.currentTitleId === titleId ? null : titleId,
            })
          }
        />
      )}

      <nav className="safe-bottom fixed inset-x-0 bottom-0 border-t border-[var(--grow-line)] bg-white/95 backdrop-blur">
        <ul className="mx-auto flex w-full max-w-md">
          {TABS.map((item) => (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                onClick={() => setTab(item.id)}
                aria-current={tab === item.id ? 'page' : undefined}
                className={`w-full py-3.5 text-[13px] font-medium transition ${
                  tab === item.id
                    ? 'text-[var(--grow-ink)]'
                    : 'text-[var(--grow-soft)]'
                }`}
              >
                {item.label}
                <span
                  className={`mx-auto mt-1.5 block h-1 w-6 rounded-full ${
                    tab === item.id ? 'bg-[var(--grow-ink)]' : 'bg-transparent'
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {outcome && (
        <GrowthResult
          outcome={outcome}
          onClose={() => {
            setOutcome(null);
            setTab('home');
          }}
        />
      )}
    </div>
  );
}
