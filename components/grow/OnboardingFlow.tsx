'use client';

import { useState } from 'react';
import { CharacterArt } from '@/components/grow/CharacterArt';

type Props = {
  onComplete: (name: string) => void;
};

const STEPS = [
  {
    title: '現実で行動すると、\nもう一人の自分が育つ。',
    body: 'あなたが今日やったことが、そのまま相棒の力になります。',
  },
  {
    title: '今日やったことを\n書くだけ。',
    body: '点数をつける必要はありません。あなたの成長は、こちらで見つけます。',
  },
] as const;

export function OnboardingFlow({ onComplete }: Props) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');

  const trimmed = name.trim();
  const isNameStep = step === STEPS.length;

  return (
    <div className="grow-app flex min-h-dvh flex-col px-6 pt-16 pb-10">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        {!isNameStep && (
          <div key={step} className="grow-rise flex flex-1 flex-col">
            <div className="flex flex-1 flex-col justify-center">
              <CharacterArt stage={1} className="mx-auto h-52 w-52" />
              <h1 className="mt-10 text-center text-[26px] leading-[1.5] font-semibold whitespace-pre-line">
                {STEPS[step].title}
              </h1>
              <p className="mt-4 text-center text-[15px] leading-relaxed text-[var(--grow-soft)]">
                {STEPS[step].body}
              </p>
            </div>
          </div>
        )}

        {isNameStep && (
          <div className="grow-rise flex flex-1 flex-col">
            <div className="flex flex-1 flex-col justify-center">
              <CharacterArt stage={1} className="mx-auto h-52 w-52" />
              <h1 className="mt-10 text-center text-[24px] font-semibold">
                あなたの相棒に名前をつけよう
              </h1>
              <input
                value={name}
                onChange={(event) => setName(event.target.value.slice(0, 12))}
                placeholder="なまえ"
                autoComplete="off"
                aria-label="相棒の名前"
                className="mt-8 w-full rounded-2xl border border-[var(--grow-line)] bg-white px-5 py-4 text-center text-[18px] outline-none focus:border-[var(--grow-leaf)]"
              />
              <p className="mt-3 text-center text-[13px] text-[var(--grow-soft)]">
                あとから変えられます。
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-center gap-2">
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full transition-all ${
                index === step
                  ? 'w-5 bg-[var(--grow-ink)]'
                  : 'w-1.5 bg-[var(--grow-line)]'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isNameStep) {
              onComplete(trimmed.length > 0 ? trimmed : 'モド');
              return;
            }
            setStep((current) => current + 1);
          }}
          className="mt-6 w-full rounded-2xl bg-[var(--grow-ink)] py-4 text-[16px] font-semibold text-white transition active:scale-[0.99]"
        >
          {isNameStep ? 'はじめる' : 'つぎへ'}
        </button>
      </div>
    </div>
  );
}
