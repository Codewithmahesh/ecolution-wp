'use client';
import { useCallback, useEffect, useState } from 'react';
import Composer, { buildPayload, emptyComposer, ComposerState } from './Composer';
import { api, jsonInit, parseCsv } from '@/lib/client';

export default function BulkTab() {
  const [c, setC] = useState<ComposerState>(emptyComposer());
  const [name, setName] = useState('');
  const [source, setSource] = useState<'paste' | 'csv' | 'contacts'>('paste');
  const [paste, setPaste] = useState('');
  const [csvRows, setCsvRows] = useState<any[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [minDelay, setMin] = useState(5); const [maxDelay, setMax] = useState(12);
  const [batchSize, setBatch] = useState(20); const [batchPause, setPause] = useState(60);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; t: string } | null>(null);
  const [camps, setCamps] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [cfg, setCfg] = useState<any>(null);
  const [fc, setFc] = useState<any>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const [testTo, setTestTo] = useState('');
  const [testing, setTesting] = useState(false);
  useEffect(() => { api('/api/settings').then(setCfg).catch(() => {}); api('/api/instance/status').then(s => { setOwner(s.owner); if (s.owner) setTestTo(s.owner); }).catch(() => {}); }, []);

  const load = useCallback(async () => {
    setCamps(await api('/api/campaigns'));
  }, []);
  useEffect(() => { load(); api('/api/contacts').then((l: any[]) => setAllTags([...new Set(l.flatMap(x => x.tags))])); }, [load]);
  useEffect(() => {
    const t = setInterval(async () => { load(); if (detail?.id) setDetail(await api(`/api/campaigns/${detail.id}`).catch(() => null)); }, 2500);
    return () => clearInterval(t);
  }, [load, detail?.id]);

  const recipientsFromInput = () => {
    if (source === 'paste') return paste.split(/\n/).map(l => l.trim()).filter(Boolean).map(l => { const [a, b] = l.split(/[,;\t]/).map(x => x.trim()); return b !== undefined ? { name: a, phone: b } : { phone: a }; });
    return csvRows;
  };

  const nRecipients = source === 'paste' ? paste.split(/\n/).filter(l => l.trim()).length : source === 'csv' ? csvRows.length : null;
  useEffect(() => {
    const t = setTimeout(async () => {
      const count = nRecipients ?? (await api('/api/contacts').then((l: any[]) => l.filter(x => !tags.length || x.tags.some((t: string) => tags.includes(t))).length).catch(() => 0));
      if (!count) return setFc(null);
      api('/api/forecast', jsonInit('POST', { count, minDelay, maxDelay, batchSize, batchPause })).then(setFc).catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [nRecipients, source, tags, minDelay, maxDelay, batchSize, batchPause, cfg]);

  const saveCfg = async (p: any) => { const n = await api('/api/settings', jsonInit('POST', p)); setCfg(n); };

  const sendTest = async () => {
    setRes(null);
    const { payload, error } = buildPayload(c);
    if (error) return setRes({ ok: false, t: error });
    if (!testTo.trim()) return setRes({ ok: false, t: 'Enter a number for the test' });
    const fill = (s?: string) => s?.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (k === 'name' ? 'Test' : '')) ;
    const p: any = { ...payload };
    for (const k of ['text', 'caption', 'title', 'description', 'footer']) if (typeof p[k] === 'string') p[k] = fill(p[k]);
    setTesting(true);
    try {
      if (c.kind === 'media' || (c.kind === 'buttons' && c.file)) {
        const f = new FormData(); f.set('to', testTo); f.set('file', c.file!);
        if (c.kind === 'media') f.set('caption', p.caption || ''); else f.set('payload', JSON.stringify(p));
        await api('/api/send', { method: 'POST', body: f });
      } else await api('/api/send', jsonInit('POST', { to: testTo, ...p }));
      setRes({ ok: true, t: `Test sent to ${testTo}. Check how it looks on the phone before starting.` });
    } catch (e: any) { setRes({ ok: false, t: e.message }); }
    setTesting(false);
  };

  const act = async (id: string, action: 'pause' | 'resume') => { await api(`/api/campaigns/${id}`, jsonInit('POST', { action })); load(); };

  const start = async () => {
    setRes(null);
    const { payload, error } = buildPayload(c);
    if (error) return setRes({ ok: false, t: error });
    const meta: any = { name: name || `Campaign ${new Date().toLocaleString()}`, payload, minDelay, maxDelay, batchSize, batchPause };
    if (source === 'contacts') { meta.useContacts = true; meta.tags = tags; }
    else { meta.recipients = recipientsFromInput(); if (!meta.recipients.length) return setRes({ ok: false, t: 'No recipients' }); }
    if (!confirm('Start sending this campaign now?')) return;
    const f = new FormData(); f.set('meta', JSON.stringify(meta));
    if ((c.kind === 'media' || c.kind === 'buttons') && c.file) f.set('file', c.file);
    setBusy(true);
    try { const r = await api('/api/campaigns', { method: 'POST', body: f }); setRes({ ok: true, t: `Campaign started with ${r.total} recipients.` }); load(); setDetail(await api(`/api/campaigns/${r.id}`)); }
    catch (e: any) { setRes({ ok: false, t: e.message }); }
    setBusy(false);
  };

  const cancel = async (id: string) => { await api(`/api/campaigns/${id}`, { method: 'DELETE' }); load(); };
  const count = source === 'paste' ? recipientsFromInput().length : source === 'csv' ? csvRows.length : null;

  return (<>
    <div className="card">
      <h2>New bulk campaign</h2>
      <label>Campaign name</label><input value={name} onChange={e => setName(e.target.value)} placeholder="Diwali offer" />

      <label>Recipients</label>
      <div className="seg">
        {(['paste', 'csv', 'contacts'] as const).map(s => <button key={s} className={`btn ${source === s ? '' : 'ghost'}`} onClick={() => setSource(s)}>{s === 'paste' ? 'Paste numbers' : s === 'csv' ? 'Upload CSV' : 'Saved contacts'}</button>)}
      </div>
      {source === 'paste' && <textarea value={paste} onChange={e => setPaste(e.target.value)} placeholder={'One per line:\n919876543210\nAlex, 919812345678'} />}
      {source === 'csv' && <input type="file" accept=".csv,text/csv,.txt" onChange={async e => { const f = e.target.files?.[0]; if (f) setCsvRows(parseCsv(await f.text()).map(({ name, phone, number, mobile, ...vars }: any) => ({ name, phone: phone || number || mobile, vars }))); }} />}
      {source === 'contacts' && (<div>
        <p className="small">Filter by tag (none selected = everyone):</p>
        {allTags.map(t => <button key={t} className={`btn ${tags.includes(t) ? '' : 'ghost'}`} style={{ marginRight: 6, marginBottom: 6 }} onClick={() => setTags(tags.includes(t) ? tags.filter(x => x !== t) : [...tags, t])}>{t}</button>)}
      </div>)}
      {count !== null && <p className="small">{count} recipient(s) detected. Use {'{{name}}'} and any CSV column as {'{{variable}}'} in the message.</p>}

      <div className="mt"><Composer value={c} onChange={setC} /></div>

      <h2 className="mt">Anti-ban throttling</h2>
      <div className="row">
        <div><label>Min delay (sec)</label><input type="number" min={1} value={minDelay} onChange={e => setMin(+e.target.value)} /></div>
        <div><label>Max delay (sec)</label><input type="number" min={1} value={maxDelay} onChange={e => setMax(+e.target.value)} /></div>
        <div><label>Pause after N msgs (0=off)</label><input type="number" min={0} value={batchSize} onChange={e => setBatch(+e.target.value)} /></div>
        <div><label>Pause length (sec)</label><input type="number" min={0} value={batchPause} onChange={e => setPause(+e.target.value)} /></div>
      </div>
      <p className="small">Bulk-messaging people who haven't opted in can get your number banned. Send only to consenting contacts and keep delays generous.</p>

      {cfg && (<>
        <h2 className="mt">Sending hours &amp; daily limit</h2>
        <div className="row">
          <div><label>Send from</label><input type="time" value={cfg.windowStart === '24:00' ? '00:00' : cfg.windowStart} onChange={e => saveCfg({ windowStart: e.target.value })} /></div>
          <div><label>Until (00:00 = midnight)</label><input type="time" value={cfg.windowEnd === '24:00' ? '00:00' : cfg.windowEnd} onChange={e => saveCfg({ windowEnd: e.target.value === '00:00' ? '24:00' : e.target.value })} /></div>
          <div><label>Max messages / day</label><input type="number" min={1} max={2000} defaultValue={cfg.dailyCap} onBlur={e => saveCfg({ dailyCap: +e.target.value })} /></div>
          <div><label>Time zone</label><input defaultValue={cfg.timezone} onBlur={e => saveCfg({ timezone: e.target.value })} /></div>
        </div>
        <p className="small">Applies to all campaigns. Outside these hours, or after the daily limit, a running campaign waits and continues automatically.</p>
      </>)}
      {fc && (<div className="msg info">
        <b>{fc.finishAt ? `Estimated finish: ${new Date(fc.finishAt).toLocaleString('en-GB', { timeZone: fc.settings.timezone })}` : 'Delivery forecast'}</b>
        {fc.days.slice(0, 5).map((d: any) => <div key={d.date} className="small">{d.date}: {d.count} message(s), {new Date(d.from).toLocaleTimeString('en-GB', { timeZone: fc.settings.timezone, hour: '2-digit', minute: '2-digit' })} – {new Date(d.to).toLocaleTimeString('en-GB', { timeZone: fc.settings.timezone, hour: '2-digit', minute: '2-digit' })}</div>)}
        {fc.days.length > 5 && <div className="small">…and {fc.days.length - 5} more day(s)</div>}
        {fc.sentToday > 0 && <div className="small">Already sent today: {fc.sentToday}</div>}
      </div>)}

      <h2 className="mt">Test first</h2>
      <div className="row" style={{ alignItems: 'end' }}>
        <div><label>Send a test to (your own number)</label><input value={testTo} onChange={e => setTestTo(e.target.value)} placeholder={owner || '919876543210'} /></div>
        <button className="btn ghost" style={{ flex: '0 0 auto' }} disabled={testing} onClick={sendTest}>{testing ? 'Sending…' : 'Send test'}</button>
      </div>
      <div className="mt"><button className="btn" disabled={busy} onClick={start}>{busy ? 'Starting…' : 'Start campaign'}</button></div>
      {res && <div className={`msg ${res.ok ? 'ok' : 'err'}`}>{res.t}</div>}
    </div>

    <div className="card">
      <h2>Campaigns</h2>
      <table><thead><tr><th>Name</th><th>Status</th><th>Progress</th><th /></tr></thead><tbody>
        {camps.map(k => (<tr key={k.id}>
          <td><a href="#" style={{ color: 'var(--acc)' }} onClick={async e => { e.preventDefault(); setDetail(await api(`/api/campaigns/${k.id}`)); }}>{k.name}</a><div className="small">{new Date(k.createdAt).toLocaleString()}</div></td>
          <td><span className={`pill ${k.status === 'done' ? 'ok' : k.status === 'running' || k.status === 'paused' ? 'warn' : 'bad'}`}>{k.status}</span></td>
          <td>{k.sent}/{k.total} sent · {k.delivered} delivered · {k.read} read{k.replies ? ` · ${k.replies} replies` : ''}{k.failed ? <span style={{ color: 'var(--err)' }}> · {k.failed} failed</span> : null}{k.skipped ? <span className="small"> · {k.skipped} skipped</span> : null}<div className="bar"><div style={{ width: `${k.total ? ((k.sent + k.failed + k.skipped) / k.total) * 100 : 0}%` }} /></div></td>
          <td style={{ whiteSpace: 'nowrap' }}>{k.status === 'running' && <button className="btn ghost" onClick={() => act(k.id, 'pause')}>Pause</button>} {k.status === 'paused' && <button className="btn" onClick={() => act(k.id, 'resume')}>Resume</button>} {(k.status === 'running' || k.status === 'paused') && <button className="btn danger" onClick={() => cancel(k.id)}>Stop</button>} <a className="small" style={{ color: 'var(--acc)' }} href={`/api/campaigns/${k.id}/report`}>CSV</a></td>
        </tr>))}
      </tbody></table>
      {!camps.length && <p className="small">No campaigns yet.</p>}
    </div>

    {detail && (<div className="card">
      <div className="row" style={{ alignItems: 'center' }}><h2 style={{ margin: 0 }}>{detail.name}</h2><button className="btn ghost" style={{ flex: '0 0 auto' }} onClick={() => setDetail(null)}>Close</button></div>
      <table className="mt"><thead><tr><th>Phone</th><th>Name</th><th>Status</th><th>Reply / error</th></tr></thead><tbody>
        {detail.recipients.map((r: any, i: number) => (<tr key={i}><td>{r.phone}</td><td>{r.name}</td><td><span className={`pill ${['sent', 'delivered', 'read'].includes(r.status) ? 'ok' : r.status === 'pending' ? '' : 'bad'}`}>{r.status}</span></td><td className="small">{r.reply ? `↩ ${r.reply}` : r.error}</td></tr>))}
      </tbody></table>
    </div>)}
  </>);
}
