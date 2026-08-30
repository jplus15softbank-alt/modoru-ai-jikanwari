'use client';

import { Calendar, Settings2 } from 'lucide-react';
import { dateLabel } from '@/lib/planner-utils';

export function TopBar({
  settingsOpen,
  onToggleSettings,
}: {
  settingsOpen: boolean;
  onToggleSettings: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/7 bg-paper/88 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-text-secondary">
          <Calendar className="size-4" />
          <span className="text-[13px] font-semibold">{dateLabel()}</span>
        </div>
        <button
          onClick={onToggleSettings}
          aria-label={settingsOpen ? '設定を閉じる' : '設定を開く'}
          aria-expanded={settingsOpen}
          className={`grid size-9 place-items-center rounded-full transition ${settingsOpen ? 'bg-coral text-white hover:bg-coral/88' : 'bg-ink text-paper hover:bg-ink/85'}`}
        >
          <Settings2
            className={`size-4 transition-transform ${settingsOpen ? 'rotate-90' : ''}`}
          />
        </button>
      </div>
    </header>
  );
}
