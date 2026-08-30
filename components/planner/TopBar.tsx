'use client';

import { Calendar, Settings2 } from 'lucide-react';
import { dateLabel } from '@/lib/planner-utils';

export function TopBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/7 bg-paper/88 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-text-secondary">
          <Calendar className="size-4" />
          <span className="text-[13px] font-semibold">{dateLabel()}</span>
        </div>
        <button
          onClick={onOpenSettings}
          aria-label="設定を開く"
          className="grid size-9 place-items-center rounded-full bg-ink text-paper transition hover:bg-ink/85"
        >
          <Settings2 className="size-4" />
        </button>
      </div>
    </header>
  );
}
