import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'そだつ｜現実で行動すると、もう一人の自分が育つ。',
  description:
    '今日やったことを書くと、その行動の意味を読みとって相棒キャラクターの能力が育つライフログ。',
  robots: { index: false, follow: false },
};

export default function GrowLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
