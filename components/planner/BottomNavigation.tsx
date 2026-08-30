'use client';

import { CalendarClock, Plus, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PlannerView } from '@/lib/planner-types';

const items: Array<{
  key: Extract<PlannerView, 'today' | 'plan'>;
  label: string;
  icon: typeof Sun;
}> = [
  { key: 'today', label: 'いま', icon: Sun },
  { key: 'plan', label: '予定', icon: CalendarClock },
];

export function BottomNavigation({
  active,
  onChange,
  onQuickAdd,
}: {
  active: PlannerView;
  onChange: (view: 'today' | 'plan') => void;
  onQuickAdd: () => void;
}) {
  const [today, plan] = items;
  return (
    <nav
      aria-label="画面切り替え"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-ink/8 bg-paper/92 backdrop-blur-xl"
    >
      <div className="mx-auto grid h-14 max-w-[420px] grid-cols-3 items-center px-6">
        <NavButton item={today} active={active} onChange={onChange} />
        <button
          onClick={onQuickAdd}
          aria-label="予定をすばやく追加"
          className="mx-auto -mt-5 grid size-12 place-items-center rounded-full bg-coral text-white shadow-[0_10px_24px_rgba(233,111,87,0.35)] transition hover:bg-coral/90 active:translate-y-px"
        >
          <Plus className="size-5" />
        </button>
        <NavButton item={plan} active={active} onChange={onChange} />
      </div>
    </nav>
  );
}

function NavButton({
  item,
  active,
  onChange,
}: {
  item: (typeof items)[number];
  active: PlannerView;
  onChange: (view: 'today' | 'plan') => void;
}) {
  const Icon = item.icon;
  const isActive = active === item.key;
  return (
    <button
      onClick={() => onChange(item.key)}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold transition',
        isActive ? 'text-coral' : 'text-ink/42 hover:text-ink/70',
      )}
    >
      <Icon className={cn('size-5', isActive && 'fill-coral/15')} />
      {item.label}
    </button>
  );
}
