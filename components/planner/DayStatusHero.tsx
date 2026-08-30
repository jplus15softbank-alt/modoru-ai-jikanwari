'use client';

import type { DayStatus } from '@/lib/planner-status';

export function DayStatusHero({ status }: { status: DayStatus }) {
  return (
    <div className="px-1">
      <p className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-2xl">
        {status.greeting}
      </p>
      <p className="mt-1 text-[13px] leading-5 text-text-secondary sm:text-sm">
        {status.message}
      </p>
    </div>
  );
}
