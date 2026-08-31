'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

function value(formData: FormData, key: string) {
  const field = formData.get(key);
  return typeof field === 'string' ? field.trim() : '';
}

function loginRedirect(kind: 'error' | 'message', message: string): never {
  redirect(`/login?${kind}=${encodeURIComponent(message)}`);
}

export async function signIn(formData: FormData) {
  const email = value(formData, 'email');
  const password = value(formData, 'password');
  if (!email || !password)
    loginRedirect('error', 'メールアドレスとパスワードを入力してください');

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error)
    loginRedirect(
      'error',
      'ログインできませんでした。入力内容を確認してください',
    );
  redirect('/');
}

export async function signUp(formData: FormData) {
  const email = value(formData, 'email');
  const password = value(formData, 'password');
  if (!email || password.length < 8) {
    loginRedirect(
      'error',
      'メールアドレスと8文字以上のパスワードを入力してください',
    );
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${siteUrl.replace(/\/$/, '')}/auth/confirm` },
  });
  if (error) {
    if (error.status === 429 || error.code === 'over_email_send_rate_limit') {
      loginRedirect(
        'message',
        '確認メールは送信済みです。1分ほど待ってから受信箱をご確認ください',
      );
    }
    if (error.code === 'email_exists' || error.code === 'user_already_exists') {
      loginRedirect(
        'message',
        'このメールアドレスは登録済みです。確認メールを完了後、ログインしてください',
      );
    }
    loginRedirect(
      'error',
      '登録できませんでした。別のメールアドレスをお試しください',
    );
  }
  if (data.session) redirect('/');
  loginRedirect(
    'message',
    '確認メールを送りました。メール内のリンクから登録を完了してください',
  );
}
