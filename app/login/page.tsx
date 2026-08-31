import { LogIn, Sparkles } from 'lucide-react';
import { signIn, signUp } from '@/app/login/actions';
import { SubmitButton } from '@/app/login/submit-button';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const params = await searchParams;
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-paper px-4 py-10 text-ink">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <section className="relative w-full max-w-[430px] rounded-[28px] border border-ink/8 bg-surface p-6 shadow-[0_28px_80px_rgba(27,39,45,0.12)] sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-mint-soft text-mint-dark">
            <Sparkles className="size-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold tracking-[0.14em] text-mint-dark">
              MODORU BETA
            </p>
            <h1 className="text-[24px] font-bold tracking-[-0.03em]">
              崩れても、今から戻れる。
            </h1>
          </div>
        </div>
        <p className="mt-5 text-[13px] leading-6 text-text-secondary">
          ログインすると、予定・実績・学習データはあなた専用として保存されます。
        </p>

        {params.error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-coral-soft px-3 py-2.5 text-xs font-bold text-coral"
          >
            {params.error}
          </p>
        )}
        {params.message && (
          <p className="mt-4 rounded-xl bg-mint-soft px-3 py-2.5 text-xs font-bold text-mint-dark">
            {params.message}
          </p>
        )}

        <form className="mt-5 space-y-3">
          <label className="block text-xs font-bold">
            メールアドレス
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              className="mt-1.5 h-12 w-full rounded-2xl border border-ink/10 bg-paper px-4 text-base outline-none transition focus:border-mint focus:ring-2 focus:ring-mint/15"
            />
          </label>
          <label className="block text-xs font-bold">
            パスワード
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              minLength={8}
              required
              className="mt-1.5 h-12 w-full rounded-2xl border border-ink/10 bg-paper px-4 text-base outline-none transition focus:border-mint focus:ring-2 focus:ring-mint/15"
            />
          </label>
          <SubmitButton
            action={signIn}
            pendingLabel="送信中…"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink text-sm font-bold text-white transition hover:bg-ink/88"
          >
            <LogIn className="size-4" /> ログイン
          </SubmitButton>
          <SubmitButton
            action={signUp}
            pendingLabel="登録中…"
            className="h-12 w-full rounded-2xl border border-mint/30 bg-mint-soft text-sm font-bold text-mint-dark transition hover:border-mint/55"
          >
            はじめての方は新規登録
          </SubmitButton>
        </form>
        <p className="mt-4 text-center text-[10px] leading-5 text-text-muted">
          公開β版です。重要な機密情報は予定名に入力しないでください。
        </p>
      </section>
    </main>
  );
}
