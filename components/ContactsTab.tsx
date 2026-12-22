'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, jsonInit, parseCsv } from '@/lib/client';

export interface Contact { id: string; name: string; phone: string; tags: string[] }

export default function ContactsTab() {
  const [list, setList] = useState<Contact[]>([]);
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [tags, setTags] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [q, setQ] = useState('');
  const [out, setOut] = useState<Record<string, { at: string; reason: string }>>({});
  const load = useCallback(async () => { setList(await api('/api/contacts')); setOut(await api('/api/optouts')); }, []);
  const toggleOpt = async (phone: string, action: 'unsubscribe' | 'resubscribe') => { await api('/api/optouts', jsonInit('POST', { phone, action })); load(); };
  useEffect(() => { load(); }, [load]);

  const add = async (items: any[]) => {
    try { const r = await api('/api/contacts', jsonInit('POST', { contacts: items })); setMsg({ ok: true, t: `Added ${r.added}, updated ${r.updated}, invalid ${r.invalid}. Total ${r.total}.` }); load(); }
    catch (e: any) { setMsg({ ok: false, t: e.message }); }
  };
  const importCsv = async (f: File) => {
    const rows = parseCsv(await f.text());
    const items = rows.map(r => {
      const { name, phone, number, mobile, tags, ...vars } = r as any;
      return { name, phone: phone || number || mobile, tags, vars };
    });
    add(items);
  };
  const del = async (id: string) => { await api(`/api/contacts?id=${id}`, { method: 'DELETE' }); load(); };
  const shown = list.filter(c => !q || (c.name + c.phone + c.tags.join()).toLowerCase().includes(q.toLowerCase()));

  return (<>
    <div className="card">
      <h2>Add contact</h2>
      <div className="row">
        <input placeholder="Name" value={name} onChange={e => setName(e.target.value)} />
        <input placeholder="Phone (919876543210)" value={phone} onChange={e => setPhone(e.target.value)} />
        <input placeholder="Tags (comma separated)" value={tags} onChange={e => setTags(e.target.value)} />
        <button className="btn" style={{ flex: '0 0 auto' }} onClick={() => { add([{ name, phone, tags }]); setName(''); setPhone(''); setTags(''); }}>Add</button>
      </div>
      <label>Import CSV (columns: name, phone, tags — any extra columns become {'{{variables}}'})</label>
      <input type="file" accept=".csv,text/csv,.txt" onChange={e => e.target.files?.[0] && importCsv(e.target.files[0])} />
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`}>{msg.t}</div>}
    </div>
    <div className="card">
      <div className="row" style={{ alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>Contacts ({list.length})</h2>
        <input placeholder="Search…" value={q} onChange={e => setQ(e.target.value)} />
        {list.length > 0 && <button className="btn danger" style={{ flex: '0 0 auto' }} onClick={async () => { if (confirm('Delete ALL contacts?')) { await api('/api/contacts?all=1', { method: 'DELETE' }); load(); } }}>Delete all</button>}
      </div>
      <table className="mt"><thead><tr><th>Name</th><th>Phone</th><th>Tags</th><th /></tr></thead>
        <tbody>{shown.slice(0, 500).map(c => (<tr key={c.id}><td>{c.name}{out[c.phone] && <span className="pill bad" style={{ marginLeft: 6 }}>unsubscribed</span>}</td><td>{c.phone}</td><td>{c.tags.map(t => <span className="pill" key={t} style={{ marginRight: 4 }}>{t}</span>)}</td><td style={{ whiteSpace: 'nowrap' }}>{out[c.phone] ? <button className="btn ghost" onClick={() => toggleOpt(c.phone, 'resubscribe')}>Resubscribe</button> : <button className="btn ghost" onClick={() => toggleOpt(c.phone, 'unsubscribe')}>Unsubscribe</button>} <button className="x" onClick={() => del(c.id)}>×</button></td></tr>))}</tbody>
      </table>
      {!list.length && <p className="small">No contacts yet.</p>}
    </div>
    <div className="card">
      <h2>Opted-out numbers ({Object.keys(out).length})</h2>
      <p className="small">People who reply STOP / UNSUBSCRIBE (or tap a “Stop” button) are added here automatically and skipped in every campaign. They are re-added by replying START, or with Resubscribe.</p>
      <table><tbody>{Object.entries(out).map(([ph, o]) => (<tr key={ph}><td>{ph}</td><td className="small">{o.reason} · {new Date(o.at).toLocaleString()}</td><td><button className="btn ghost" onClick={() => toggleOpt(ph, 'resubscribe')}>Resubscribe</button></td></tr>))}</tbody></table>
    </div>
  </>);
}
