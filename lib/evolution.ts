// Thin client for Evolution API v2.
const BASE = () => (process.env.EVOLUTION_API_URL || 'http://localhost:8080').replace(/\/+$/, '');
const KEY = () => process.env.EVOLUTION_API_KEY || '';
export const INSTANCE = () => process.env.EVOLUTION_INSTANCE || 'myinstance';

export class EvoError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown) {
    super(typeof body === 'string' ? body : JSON.stringify(body));
    this.status = status;
    this.body = body;
  }
}

async function evo<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE()}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', apikey: KEY() },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
  } catch (e: any) {
    throw new EvoError(0, `Cannot reach Evolution API at ${BASE()}: ${e.message}`);
  }
  const text = await res.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch {}
  if (!res.ok) throw new EvoError(res.status, data);
  return data as T;
}

export type MediaType = 'image' | 'video' | 'document' | 'audio';
export interface Button { type?: 'reply' | 'url' | 'call' | 'copy'; displayText: string; id?: string; url?: string; phoneNumber?: string; copyCode?: string }
export interface ListSection { title: string; rows: { title: string; description?: string; rowId: string }[] }

export const evolution = {
  fetchInstances: () => evo<any[]>('GET', '/instance/fetchInstances'),
  createInstance: (webhookUrl?: string) =>
    evo('POST', '/instance/create', {
      instanceName: INSTANCE(),
      qrcode: true,
      integration: 'WHATSAPP-BAILEYS',
      ...(webhookUrl && {
        webhook: { url: webhookUrl, byEvents: false, base64: false, events: ['MESSAGES_UPSERT', 'MESSAGES_UPDATE', 'CONNECTION_UPDATE'] },
      }),
    }),
  connectionState: () => evo<any>('GET', `/instance/connectionState/${INSTANCE()}`),
  connect: () => evo<any>('GET', `/instance/connect/${INSTANCE()}`),
  logout: () => evo('DELETE', `/instance/logout/${INSTANCE()}`),
  setWebhook: (url: string) =>
    evo('POST', `/webhook/set/${INSTANCE()}`, {
      webhook: { enabled: true, url, byEvents: false, base64: false, events: ['MESSAGES_UPSERT', 'MESSAGES_UPDATE', 'CONNECTION_UPDATE'] },
    }),
  checkNumbers: (numbers: string[]) => evo<{ exists: boolean; jid: string; number: string }[]>('POST', `/chat/whatsappNumbers/${INSTANCE()}`, { numbers }),

  sendText: (number: string, text: string, delay = 0) =>
    evo('POST', `/message/sendText/${INSTANCE()}`, { number, text, delay, linkPreview: true }),

  // media: URL or raw base64 (no data: prefix)
  sendMedia: (o: { number: string; mediatype: MediaType; mimetype: string; media: string; fileName: string; caption?: string; delay?: number }) =>
    evo('POST', `/message/sendMedia/${INSTANCE()}`, o),

  sendAudio: (number: string, audio: string, delay = 0) =>
    evo('POST', `/message/sendWhatsAppAudio/${INSTANCE()}`, { number, audio, delay }),

  sendButtons: (o: { number: string; title: string; description: string; footer?: string; buttons: Button[]; thumbnailUrl?: string; delay?: number }) =>
    evo('POST', `/message/sendButtons/${INSTANCE()}`, o),

  sendList: (o: { number: string; title: string; description: string; buttonText: string; footerText?: string; values: ListSection[]; delay?: number }) =>
    evo('POST', `/message/sendList/${INSTANCE()}`, { ...o, sections: o.values }),
};
