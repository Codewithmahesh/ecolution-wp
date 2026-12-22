import { evolution, INSTANCE } from '@/lib/evolution';
import { ok, fail } from '@/lib/http';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const s = await evolution.connectionState();
    let owner: string | null = null;
    if (s?.instance?.state === 'open') {
      try { const l = await evolution.fetchInstances(); owner = (l.find((i: any) => i.name === INSTANCE())?.ownerJid || '').split('@')[0] || null; } catch {}
    }
    return ok({ instance: INSTANCE(), state: s?.instance?.state ?? 'unknown', exists: true, owner });
  } catch (e: any) {
    if (e?.status === 404) return ok({ instance: INSTANCE(), state: 'missing', exists: false });
    return fail(e);
  }
}
