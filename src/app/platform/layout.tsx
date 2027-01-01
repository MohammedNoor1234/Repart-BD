import type { Metadata } from 'next';
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';
import '@/styles/concept/concept.css';

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-concept-sans',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-concept-mono',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-concept-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Platform Overview',
  description:
    'Explore the RePart BD circular hardware platform — graded spare parts, transparent inspection, buyback workflows, and sustainable recovery in Bangladesh.',
};

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`concept-root ${geist.variable} ${geistMono.variable} ${instrumentSerif.variable}`}
    >
      {children}
    </div>
  );
}
