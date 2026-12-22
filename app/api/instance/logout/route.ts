import { evolution } from '@/lib/evolution';
import { ok, fail } from '@/lib/http';

export async function POST() {
  try { await evolution.logout(); return ok(); } catch (e) { return fail(e); }
}
