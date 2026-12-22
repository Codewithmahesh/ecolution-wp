import { NextRequest } from 'next/server';
import { ok, bad, fail } from '@/lib/http';
import { normalizePhone } from '@/lib/phone';
import { sendOne, saveUpload, Payload } from '@/lib/sender';

export const runtime = 'nodejs';
export const maxDuration = 120;

// JSON body: {to, type:'text'|'buttons'|'list', ...}
// multipart/form-data: to, type='media', caption, file
export async function POST(req: NextRequest) {
  try {
    let to: string; let payload: Payload;
    const ct = req.headers.get('content-type') || '';
    if (ct.includes('multipart/form-data')) {
      const f = await req.formData();
      to = String(f.get('to') || '');
      const file = f.get('file');
      if (!(file instanceof File)) return bad('file is required');
      const fileId = saveUpload(Buffer.from(await file.arrayBuffer()), file.name);
      const pj = f.get('payload');
      if (pj) {
        const p = JSON.parse(String(pj));
        if (p.type !== 'buttons') return bad('payload+file only supported for buttons');
        p.buttons = p.buttons.map((x: any, i: number) => ({ type: 'reply', id: `btn_${i + 1}`, ...x }));
        payload = { ...p, headerFileId: fileId };
      } else
      payload = { type: 'media', caption: String(f.get('caption') || '') || undefined, fileId, fileName: file.name, mimetype: file.type || 'application/octet-stream' };
    } else {
      const b = await req.json();
      to = String(b.to || '');
      payload = b as Payload;
      if (payload.type === 'text' && !payload.text?.trim()) return bad('text is required');
      if (payload.type === 'buttons') {
        if (!payload.buttons?.length) return bad('at least one button is required');
        if (payload.buttons.length > 3) return bad('WhatsApp allows at most 3 buttons');
        payload.buttons = payload.buttons.map((x, i) => ({ type: 'reply', id: `btn_${i + 1}`, ...x }));
      }
      if (payload.type === 'list' && !payload.sections?.length) return bad('list needs at least one section');
    }
    const number = normalizePhone(to);
    if (!number) return bad('Invalid phone number. Use international format, e.g. 919876543210');
    const r = await sendOne(number, payload);
    return r.ok ? ok({ ok: true, result: r.result }) : bad(r.error, 502);
  } catch (e) { return fail(e); }
}
