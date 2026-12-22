import './globals.css';
import type { ReactNode } from 'react';

export const metadata = { title: 'WA Hub — Evolution API', description: 'WhatsApp messaging with Evolution API' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
