'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';

export default function ConnectionPanel({ onState }: { onState: (s: string) => void }) {
  const [st, setSt] = useState<{ instance: string; state: string } | null>(null);
  const [qr, setQr] = useState<{ qr: string | null; pairingCode: string | null } | null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try { const s = await api('/api/instance/status'); setSt(s); setErr(''); onState(s.state); if (s.state === 'open') setQr(null); }
    catch (e: any) { setErr(e.message); onState('error'); }
  }, [onState]);

  useEffect(() => { refresh(); const t = setInterval(refresh, 4000); return () => clearInterval(t); }, [refresh]);

  const connect = async () => {
    setBusy(true); setErr('');
    try { setQr(await api('/api/instance/connect', { method: 'POST' })); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const logout = async () => {
    if (!confirm('Log out this WhatsApp session?')) return;
    setBusy(true);
    try { await api('/api/instance/logout', { method: 'POST' }); setQr(null); await refresh(); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  const open = st?.state === 'open';
  return (
    <div className="card">
      <h2>WhatsApp connection</h2>
      <p>Instance <b>{st?.instance ?? '…'}</b> — <span className={`pill ${open ? 'ok' : st?.state === 'connecting' ? 'warn' : 'bad'}`}>{st?.state ?? 'checking'}</span></p>
      <div className="row" style={{ flex: 'none' }}>
        {!open && <button className="btn" style={{ flex: '0 0 auto' }} disabled={busy} onClick={connect}>{busy ? 'Working…' : 'Connect / show QR'}</button>}
        {open && <button className="btn danger" style={{ flex: '0 0 auto' }} disabled={busy} onClick={logout}>Log out</button>}
      </div>
      {qr?.qr && (
        <div className="mt">
          <div className="qr"><img src={qr.qr.startsWith('data:') ? qr.qr : `data:image/png;base64,${qr.qr}`} alt="QR" /></div>
          <p className="small">WhatsApp → Linked devices → Link a device → scan. {qr.pairingCode && <>Or use pairing code <b>{qr.pairingCode}</b>.</>} QR refreshes: click Connect again if it expires.</p>
        </div>
      )}
      {qr && !qr.qr && !open && <div className="msg info">No QR returned yet. Click Connect again in a few seconds.</div>}
      {err && <div className="msg err">{err}</div>}
    </div>
  );
}
