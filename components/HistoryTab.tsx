'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';

export default function HistoryTab() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { const l = () => api('/api/history').then(setRows).catch(() => {}); l(); const t = setInterval(l, 4000); return () => clearInterval(t); }, []);
  return (
    <div className="card">
      <h2>Message log (latest 300)</h2>
      <p className="small">Incoming messages and button/list replies appear here once the webhook is configured (set APP_PUBLIC_URL and reconnect).</p>
      <table><thead><tr><th>Time</th><th>Dir</th><th>Number</th><th>Type</th><th>Content</th><th>Status</th></tr></thead><tbody>
        {rows.map(r => (<tr key={r.id}>
          <td>{new Date(r.at).toLocaleTimeString()}</td><td>{r.direction === 'out' ? '→' : '←'}</td><td>{r.to}</td><td>{r.kind}</td>
          <td>{r.preview}{r.error && <div className="small" style={{ color: 'var(--err)' }}>{r.error}</div>}</td>
          <td><span className={`pill ${r.status === 'failed' ? 'bad' : r.status === 'sent' ? 'warn' : 'ok'}`}>{r.status}</span></td>
        </tr>))}
      </tbody></table>
      {!rows.length && <p className="small">Nothing yet.</p>}
    </div>
  );
}
