import type { Metadata } from 'next';
import { Bebas_Neue, Inter, Noto_Sans_JP } from 'next/font/google';
import { salon } from './content';
import './hype.css';

/*
 * Font substitutes recommended by the Nike DESIGN.md:
 * Bebas Neue for the 96px uppercase display tier, Inter for UI text.
 * Noto Sans JP carries the Japanese display + body weights.
 */
const display = Bebas_Neue({
  variable: '--font-hype-display',
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
});

const ui = Inter({
  variable: '--font-hype-ui',
  subsets: ['latin'],
  display: 'swap',
});

const jp = Noto_Sans_JP({
  variable: '--font-hype-jp',
  weight: ['400', '500', '700', '900'],
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: `${salon.name}｜枚方市駅 徒歩1分のメンズ専門美容室`,
  description: salon.description,
  openGraph: {
    title: `${salon.name}｜枚方市駅 徒歩1分のメンズ専門美容室`,
    description: salon.description,
    locale: 'ja_JP',
    type: 'website',
  },
};

export default function HypeLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className={`hype ${display.variable} ${ui.variable} ${jp.variable}`}>
      {children}
    </div>
  );
}
