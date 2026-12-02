import type { Metadata } from 'next';
import './globals.css';
import { LangProvider } from '@/lib/LangContext';
import Starfield from '@/components/Starfield';

export const metadata: Metadata = {
  title: 'пересменка',
  description: 'Передача смены и задания диспетчеров Road Service',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head>
        <meta name="theme-color" content="#222523" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body>
        <LangProvider>
          <Starfield />
          {children}
        </LangProvider>
      </body>
    </html>
  );
}
