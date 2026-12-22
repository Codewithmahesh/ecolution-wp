import { evolution } from '@/lib/evolution';
import { ok, fail } from '@/lib/http';
export const dynamic = 'force-dynamic';

const webhookUrl = () => (process.env.APP_PUBLIC_URL ? process.env.APP_PUBLIC_URL.replace(/\/+$/, '') + '/api/webhook' : undefined);

// POST: create instance if missing, then return QR / pairing code.
export async function POST() {
  try {
    try { await evolution.connectionState(); }
    catch (e: any) { if (e?.status === 404) await evolution.createInstance(webhookUrl()); else throw e; }
    const w = webhookUrl();
    if (w) { try { await evolution.setWebhook(w); } catch {} }
    const q = await evolution.connect();
    return ok({ qr: q?.base64 ?? null, pairingCode: q?.pairingCode ?? null, code: q?.code ?? null, count: q?.count });
  } catch (e) { return fail(e); }
}
