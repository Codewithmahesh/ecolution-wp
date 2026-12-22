'use client';
import { useState } from 'react';
import ConnectionPanel from '@/components/ConnectionPanel';
import SendTab from '@/components/SendTab';
import BulkTab from '@/components/BulkTab';
import ContactsTab from '@/components/ContactsTab';
import HistoryTab from '@/components/HistoryTab';

const TABS = ['Connection', 'Send', 'Bulk', 'Contacts', 'History'] as const;

export default function Page() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Connection');
  const [state, setState] = useState('checking');
  return (
    <div className="wrap">
      <header>
        <h1>💬 WA Hub <span className="small">· Evolution API</span></h1>
        <span className={`pill ${state === 'open' ? 'ok' : 'bad'}`}>{state === 'open' ? 'WhatsApp connected' : `WhatsApp: ${state}`}</span>
      </header>
      <div className="tabs">{TABS.map(t => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
      <div style={{ display: tab === 'Connection' ? 'block' : 'none' }}><ConnectionPanel onState={setState} /></div>
      {tab === 'Send' && <SendTab />}
      {tab === 'Bulk' && <BulkTab />}
      {tab === 'Contacts' && <ContactsTab />}
      {tab === 'History' && <HistoryTab />}
    </div>
  );
}
