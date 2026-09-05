'use client';

import { useEffect, useRef, useState } from 'react';
import { MAX_STAT, STAT_LABELS, type StatKey } from '@/lib/grow/types';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** fromからtoへ数値をカウントアップする。減速あり、遅延開始あり。 */
export function useCountUp(
  from: number,
  to: number,
  duration = 900,
  delay = 0,
): number {
  const [value, setValue] = useState(from);
  const frameRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (from === to) return;

    if (prefersReducedMotion()) {
      frameRef.current = requestAnimationFrame(() => setValue(to));
      return () => cancelAnimationFrame(frameRef.current);
    }

    const run = () => {
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - progress) ** 3;
        setValue(Math.round(from + (to - from) * eased));
        if (progress < 1) frameRef.current = requestAnimationFrame(step);
      };
      frameRef.current = requestAnimationFrame(step);
    };

    timerRef.current = setTimeout(run, delay);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      cancelAnimationFrame(frameRef.current);
    };
  }, [from, to, duration, delay]);

  return value;
}

const STAT_COLORS: Record<StatKey, string> = {
  intelligence: '#6d93c7',
  vitality: '#e0785e',
  creativity: '#c58ac0',
  social: '#e5ac4f',
  courage: '#d95f5f',
  discipline: '#5c9d87',
};

type StatBarProps = {
  statKey: StatKey;
  value: number;
  delta?: number;
  animateFrom?: number;
  delay?: number;
};

export function StatBar({
  statKey,
  value,
  delta = 0,
  animateFrom,
  delay = 0,
}: StatBarProps) {
  const animated = useCountUp(animateFrom ?? value, value, 900, delay);
  // animateFromが無いときは常に最新値を表示する（演出は成長画面だけ）。
  const shown = animateFrom === undefined ? value : animated;
  const width = Math.max(2, Math.min(100, (shown / MAX_STAT) * 100));

  return (
    <div className="flex items-center gap-3">
      <span className="w-14 shrink-0 text-[13px] text-[var(--grow-soft)]">
        {STAT_LABELS[statKey]}
      </span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#efeae0]">
        <span
          className="block h-full rounded-full transition-[width] duration-200 ease-out"
          style={{ width: `${width}%`, backgroundColor: STAT_COLORS[statKey] }}
        />
      </span>
      <span className="w-7 shrink-0 text-right text-[13px] font-semibold tabular-nums">
        {shown}
      </span>
      {delta > 0 && (
        <span className="w-9 shrink-0 text-right text-[13px] font-semibold tabular-nums text-[var(--grow-leaf)]">
          +{delta}
        </span>
      )}
    </div>
  );
}

type LevelBarProps = {
  level: number;
  levelXp: number;
  requiredXp: number;
};

export function LevelBar({ level, levelXp, requiredXp }: LevelBarProps) {
  const ratio = Math.max(0, Math.min(1, levelXp / requiredXp));

  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-end justify-between">
        <span className="text-[15px] font-semibold">Lv.{level}</span>
        <span className="text-[12px] tabular-nums text-[var(--grow-soft)]">
          {levelXp} / {requiredXp} XP
        </span>
      </div>
      <span className="block h-2.5 w-full overflow-hidden rounded-full bg-[#efeae0]">
        <span
          className="block h-full rounded-full bg-[var(--grow-sun)] transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(2, ratio * 100)}%` }}
        />
      </span>
    </div>
  );
}
