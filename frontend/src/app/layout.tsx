import type { Metadata, Viewport } from 'next';
import { Public_Sans } from 'next/font/google';
import 'leaflet/dist/leaflet.css';
import './globals.css';

const publicSans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  title: 'SIUE Campus Routing',
  description:
    'Watch Dijkstra and Floyd-Warshall find walking routes across the SIUE campus, step by step.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={publicSans.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
