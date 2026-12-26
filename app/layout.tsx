import type { Metadata } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { NavigationHistoryProvider } from '@/components/NavigationHistoryProvider';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'InvoiceShield — Email & Invoice Fraud Analysis',
  description:
    'AI-powered security platform that helps individuals, shop owners, and small businesses inspect suspicious emails, fake invoices, URLs, and payment fraud attempts.',
  openGraph: {
    title: 'InvoiceShield — Email & Invoice Fraud Analysis',
    description:
      'Inspect suspicious emails, fake invoices, and payment diversion attempts with transparent evidence and clear technical checks.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'InvoiceShield — Email & Invoice Fraud Analysis',
    description:
      'Inspect suspicious emails, fake invoices, and payment diversion attempts with transparent evidence and clear technical checks.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="font-sans antialiased bg-[#070B14] text-slate-100 min-h-screen overflow-x-hidden">
        <NavigationHistoryProvider>{children}</NavigationHistoryProvider>
      </body>
    </html>
  );
}
