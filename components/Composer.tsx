'use client';
import { useRef } from 'react';

export type Kind = 'text' | 'media' | 'buttons' | 'list';
export interface BtnState { type: 'reply' | 'url' | 'call' | 'copy'; displayText: string; url?: string; phoneNumber?: string; copyCode?: string }
export interface ComposerState {
  kind: Kind; text: string; file: File | null;
  title: string; description: string; footer: string; buttons: BtnState[];
  buttonText: string; sections: { title: string; rows: { title: string; description: string }[] }[];
}
export const emptyComposer = (): ComposerState => ({
  kind: 'text', text: '', file: null, title: '', description: '', footer: '',
  buttons: [{ type: 'reply', displayText: '' }], buttonText: 'Choose',
  sections: [{ title: 'Options', rows: [{ title: '', description: '' }] }],
});

// Validate + convert to API payload (media file is sent separately).
export function buildPayload(s: ComposerState): { payload?: any; error?: string } {
  if (s.kind === 'text') return s.text.trim() ? { payload: { type: 'text', text: s.text } } : { error: 'Message is empty' };
  if (s.kind === 'media') return s.file ? { payload: { type: 'media', caption: s.text } } : { error: 'Choose a file to attach' };
  if (s.kind === 'buttons') {
    const buttons = s.buttons.filter(b => b.displayText.trim()).map((b, i) => ({ ...b, id: `btn_${i + 1}` }));
    if (!s.title.trim() || !s.description.trim()) return { error: 'Title and body are required' };
    if (!buttons.length) return { error: 'Add at least one button' };
    return { payload: { type: 'buttons', title: s.title, description: s.description, footer: s.footer || undefined, buttons } };
  }
  const sections = s.sections.map((sec, si) => ({ title: sec.title || 'Options', rows: sec.rows.filter(r => r.title.trim()).map((r, ri) => ({ title: r.title, description: r.description || undefined, rowId: `row_${si + 1}_${ri + 1}` })) })).filter(sec => sec.rows.length);
  if (!s.title.trim() || !s.description.trim()) return { error: 'Title and body are required' };
  if (!sections.length) return { error: 'Add at least one list row' };
  return { payload: { type: 'list', title: s.title, description: s.description, buttonText: s.buttonText || 'Choose', footer: s.footer || undefined, sections } };
}

export default function Composer({ value: s, onChange }: { value: ComposerState; onChange: (v: ComposerState) => void }) {
  const set = (p: Partial<ComposerState>) => onChange({ ...s, ...p });
  const fileRef = useRef<HTMLInputElement>(null);
  const kinds: [Kind, string][] = [['text', 'Text'], ['media', 'Attachment'], ['buttons', 'Buttons'], ['list', 'List menu']];
  const setBtn = (i: number, p: Partial<BtnState>) => set({ buttons: s.buttons.map((b, j) => (j === i ? { ...b, ...p } : b)) });

  return (
    <div>
      <div className="seg">
        {kinds.map(([k, l]) => (<button key={k} type="button" className={`btn ${s.kind === k ? '' : 'ghost'}`} onClick={() => set({ kind: k, file: null })}>{l}</button>))}
      </div>

      {(s.kind === 'text' || s.kind === 'media') && (<>
        {s.kind === 'media' && (<>
          <label>File (image, video, audio, PDF, doc… up to ~50 MB)</label>
          <input ref={fileRef} type="file" onChange={e => set({ file: e.target.files?.[0] ?? null })} />
        </>)}
        <label>{s.kind === 'media' ? 'Caption (optional)' : 'Message'}</label>
        <textarea value={s.text} onChange={e => set({ text: e.target.value })} placeholder={'Hi {{name}}, …'} />
      </>)}

      {(s.kind === 'buttons' || s.kind === 'list') && (<>
        <div className="row">
          <div><label>Title</label><input value={s.title} onChange={e => set({ title: e.target.value })} /></div>
          <div><label>Footer (optional)</label><input value={s.footer} onChange={e => set({ footer: e.target.value })} /></div>
        </div>
        {s.kind === 'buttons' && (<>
          <label>Header image (optional — helps buttons render on more phones)</label>
          <input type="file" accept="image/*" onChange={e => set({ file: e.target.files?.[0] ?? null })} />
        </>)}
        <label>Body</label>
        <textarea value={s.description} onChange={e => set({ description: e.target.value })} placeholder={'Hi {{name}}, please choose…'} />
      </>)}

      {s.kind === 'buttons' && (<>
        <label>Buttons (max 3)</label>
        {s.buttons.map((b, i) => (
          <div className="row" key={i} style={{ marginBottom: 6, flexWrap: 'nowrap' }}>
            <select style={{ flex: '0 0 120px' }} value={b.type} onChange={e => setBtn(i, { type: e.target.value as any })}>
              <option value="reply">Reply</option><option value="url">URL</option><option value="call">Call</option><option value="copy">Copy code</option>
            </select>
            <input placeholder="Button text" maxLength={25} value={b.displayText} onChange={e => setBtn(i, { displayText: e.target.value })} />
            {b.type === 'url' && <input placeholder="https://…" value={b.url || ''} onChange={e => setBtn(i, { url: e.target.value })} />}
            {b.type === 'call' && <input placeholder="+91…" value={b.phoneNumber || ''} onChange={e => setBtn(i, { phoneNumber: e.target.value })} />}
            {b.type === 'copy' && <input placeholder="Code" value={b.copyCode || ''} onChange={e => setBtn(i, { copyCode: e.target.value })} />}
            <button type="button" className="x" onClick={() => set({ buttons: s.buttons.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        {s.buttons.length < 3 && <button type="button" className="btn ghost" onClick={() => set({ buttons: [...s.buttons, { type: 'reply', displayText: '' }] })}>+ Add button</button>}
        <p className="small">Interactive buttons depend on WhatsApp/Baileys support for your account type. If they don't render, use List menu or the Cloud API integration.</p>
      </>)}

      {s.kind === 'list' && (<>
        <label>Open-list button label</label>
        <input value={s.buttonText} onChange={e => set({ buttonText: e.target.value })} />
        {s.sections.map((sec, si) => (
          <div key={si} className="card" style={{ margin: '10px 0 0', padding: 10 }}>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <input placeholder="Section title" value={sec.title} onChange={e => set({ sections: s.sections.map((x, j) => j === si ? { ...x, title: e.target.value } : x) })} />
              <button type="button" className="x" onClick={() => set({ sections: s.sections.filter((_, j) => j !== si) })}>×</button>
            </div>
            {sec.rows.map((r, ri) => (
              <div className="row" key={ri} style={{ marginTop: 6, flexWrap: 'nowrap' }}>
                <input placeholder="Row title" value={r.title} onChange={e => set({ sections: s.sections.map((x, j) => j === si ? { ...x, rows: x.rows.map((y, k) => k === ri ? { ...y, title: e.target.value } : y) } : x) })} />
                <input placeholder="Description (optional)" value={r.description} onChange={e => set({ sections: s.sections.map((x, j) => j === si ? { ...x, rows: x.rows.map((y, k) => k === ri ? { ...y, description: e.target.value } : y) } : x) })} />
                <button type="button" className="x" onClick={() => set({ sections: s.sections.map((x, j) => j === si ? { ...x, rows: x.rows.filter((_, k) => k !== ri) } : x) })}>×</button>
              </div>
            ))}
            <button type="button" className="btn ghost mt" onClick={() => set({ sections: s.sections.map((x, j) => j === si ? { ...x, rows: [...x.rows, { title: '', description: '' }] } : x) })}>+ Row</button>
          </div>
        ))}
        <button type="button" className="btn ghost mt" onClick={() => set({ sections: [...s.sections, { title: '', rows: [{ title: '', description: '' }] }] })}>+ Section</button>
      </>)}

      <Preview s={s} />
    </div>
  );
}

function Preview({ s }: { s: ComposerState }) {
  const sample = (t: string) => t.replace(/\{\{\s*name\s*\}\}/g, 'Alex');
  return (
    <div className="preview mt">
      <div className="small" style={{ marginBottom: 6 }}>Preview</div>
      <div className="bubble">
        {(s.kind === 'media' || (s.kind === 'buttons' && s.file)) && <div className="small">📎 {s.file?.name || 'no file selected'}</div>}
        {(s.kind === 'buttons' || s.kind === 'list') && s.title && <b>{sample(s.title)}{'\n'}</b>}
        {sample(s.kind === 'buttons' || s.kind === 'list' ? s.description : s.text) || <span className="small">…</span>}
        {s.footer && (s.kind === 'buttons' || s.kind === 'list') && <div className="small">{s.footer}</div>}
      </div>
      {s.kind === 'buttons' && s.buttons.filter(b => b.displayText).map((b, i) => <div className="pbtn" key={i}>{b.displayText}</div>)}
      {s.kind === 'list' && <div className="pbtn">☰ {s.buttonText || 'Choose'}</div>}
    </div>
  );
}
