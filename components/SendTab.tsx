'use client';
import { useState } from 'react';
import Composer, { buildPayload, emptyComposer, ComposerState } from './Composer';
import { api, jsonInit } from '@/lib/client';

export default function SendTab() {
  const [to, setTo] = useState('');
  const [c, setC] = useState<ComposerState>(emptyComposer());
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; text: string } | null>(null);

  const send = async () => {
    setRes(null);
    const { payload, error } = buildPayload(c);
    if (error) return setRes({ ok: false, text: error });
    if (!to.trim()) return setRes({ ok: false, text: 'Enter a phone number' });
    setBusy(true);
    try {
      if (c.kind === 'media') {
        const f = new FormData(); f.set('to', to); f.set('caption', c.text); f.set('file', c.file!);
        await api('/api/send', { method: 'POST', body: f });
      } else if (c.kind === 'buttons' && c.file) {
        const f = new FormData(); f.set('to', to); f.set('payload', JSON.stringify(payload)); f.set('file', c.file);
        await api('/api/send', { method: 'POST', body: f });
      } else await api('/api/send', jsonInit('POST', { to, ...payload }));
      setRes({ ok: true, text: 'Sent ✔' });
    } catch (e: any) { setRes({ ok: false, text: e.message }); }
    setBusy(false);
  };

  return (
    <div className="card">
      <h2>Send a single message</h2>
      <label>Phone number (international, digits only e.g. 919876543210)</label>
      <input value={to} onChange={e => setTo(e.target.value)} placeholder="919876543210" />
      <div className="mt"><Composer value={c} onChange={setC} /></div>
      <div className="mt"><button className="btn" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send'}</button></div>
      {res && <div className={`msg ${res.ok ? 'ok' : 'err'}`}>{res.text}</div>}
    </div>
  );
}
