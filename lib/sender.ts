import fs from 'fs';
import path from 'path';
import { evolution, MediaType, Button, ListSection } from './evolution';
import { logs, UPLOAD_DIR } from './store';

export type Payload =
  | { type: 'text'; text: string }
  | { type: 'media'; caption?: string; fileId: string; fileName: string; mimetype: string }
  | { type: 'buttons'; title: string; description: string; footer?: string; buttons: Button[]; headerFileId?: string }
  | { type: 'list'; title: string; description: string; buttonText: string; footer?: string; sections: ListSection[] };

export function mediaTypeOf(mime: string): MediaType {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'document';
}

export function saveUpload(buf: Buffer, originalName: string): string {
  const id = crypto.randomUUID() + path.extname(originalName).slice(0, 10).replace(/[^.\w]/g, '');
  fs.writeFileSync(path.join(UPLOAD_DIR, id), buf);
  return id;
}
export const readUpload = (id: string) => fs.readFileSync(path.join(UPLOAD_DIR, path.basename(id))).toString('base64');

const preview = (p: Payload) =>
  p.type === 'text' ? p.text : p.type === 'media' ? `[${p.fileName}] ${p.caption || ''}` : p.type === 'buttons' ? `${p.title}: ${p.description}` : `${p.title}: ${p.description}`;

export async function sendOne(number: string, p: Payload, opts: { delay?: number; campaignId?: string } = {}) {
  try {
    let result: any;
    if (p.type === 'text') result = await evolution.sendText(number, p.text, opts.delay);
    else if (p.type === 'media') {
      const b64 = readUpload(p.fileId);
      const mt = mediaTypeOf(p.mimetype);
      result = mt === 'audio' && p.mimetype.includes('ogg')
        ? await evolution.sendAudio(number, b64, opts.delay)
        : await evolution.sendMedia({ number, mediatype: mt, mimetype: p.mimetype, media: b64, fileName: p.fileName, caption: p.caption, delay: opts.delay });
    } else if (p.type === 'buttons') {
      result = await evolution.sendButtons({ number, title: p.title, description: p.description, footer: p.footer, buttons: p.buttons, thumbnailUrl: p.headerFileId ? readUpload(p.headerFileId) : undefined, delay: opts.delay });
    } else {
      result = await evolution.sendList({ number, title: p.title, description: p.description, buttonText: p.buttonText, footerText: p.footer ?? ' ', values: p.sections, delay: opts.delay });
    }
    logs.add({ direction: 'out', to: number, kind: p.type, preview: preview(p).slice(0, 200), status: 'sent', msgId: result?.key?.id, campaignId: opts.campaignId });
    return { ok: true as const, result };
  } catch (e: any) {
    let msg: string = e?.message?.slice(0, 500) || 'Unknown error';
    if (msg.includes('"exists":false')) msg = `${number} is not registered on WhatsApp. Check the number includes its country code (e.g. 91XXXXXXXXXX).`;
    logs.add({ direction: 'out', to: number, kind: p.type, preview: preview(p).slice(0, 200), status: 'failed', error: msg, campaignId: opts.campaignId });
    return { ok: false as const, error: msg };
  }
}
