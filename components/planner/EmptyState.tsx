'use client';

import { Plus } from 'lucide-react';

export function EmptyState({
  onAdd,
  loading = false,
}: {
  onAdd: () => void;
  loading?: boolean;
}) {
  return (
    <div className="rounded-[20px] border border-dashed border-ink/12 bg-surface/60 px-5 py-10 text-center">
      <p className="text-[13px] font-bold text-ink">
        {loading
          ? '今日の時間割を確認しています'
          : '今日はまだ予定がありません'}
      </p>
      <p className="mt-1.5 text-[11px] leading-5 text-text-muted">
        {loading
          ? '少しだけお待ちください。'
          : 'やりたいことを1つ入れてみましょう。'}
      </p>
      {!loading && (
        <button
          onClick={onAdd}
          className="mx-auto mt-4 flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-[12px] font-bold text-white transition hover:bg-ink/88"
        >
          <Plus className="size-3.5" /> 予定を追加
        </button>
      )}
    </div>
  );
}
