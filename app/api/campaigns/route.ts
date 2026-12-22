import { NextRequest } from 'next/server';
import { ok, bad, fail } from '@/lib/http';
import { campaigns } from '@/lib/campaign';
import { saveUpload, Payload } from '@/lib/sender';
import { contacts } from '@/lib/store';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = () => ok(campaigns.list());

// multipart: meta (JSON string), file? (attachment for media campaigns)
// meta: { name, payload, recipients?: [{phone,name,vars}], tags?: string[] (use saved contacts), minDelay, maxDelay, batchSize, batchPause }
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const meta = JSON.parse(String(form.get('meta') || '{}'));
    let payload: Payload = meta.payload;
    if (!payload) return bad('payload required');
    const file = form.get('file');
    if (file instanceof File && file.size && payload.type === 'buttons') {
      payload = { ...payload, headerFileId: saveUpload(Buffer.from(await file.arrayBuffer()), file.name) };
    } else if (file instanceof File && file.size) {
      const fileId = saveUpload(Buffer.from(await file.arrayBuffer()), file.name);
      payload = { type: 'media', caption: payload.type === 'media' ? payload.caption : (payload as any).text, fileId, fileName: file.name, mimetype: file.type || 'application/octet-stream' };
    }
    if (payload.type === 'buttons' && (payload.buttons?.length ?? 0) > 3) return bad('Max 3 buttons');

    let recipients: { phone: string; name?: string; vars?: Record<string, string> }[] = meta.recipients || [];
    if (meta.useContacts) {
      const tags: string[] = meta.tags || [];
      recipients = contacts.all().filter(c => !tags.length || c.tags.some(t => tags.includes(t))).map(c => ({ phone: c.phone, name: c.name, vars: c.vars }));
    }
    if (!recipients.length) return bad('No recipients');
    if (recipients.length > 5000) return bad('Max 5000 recipients per campaign');
    const c = campaigns.create({ ...meta, payload, recipients });
    return ok({ id: c.id, total: c.recipients.length });
  } catch (e) { return fail(e); }
}
