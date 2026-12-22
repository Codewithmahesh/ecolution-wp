import { NextRequest } from 'next/server';
import { ok, bad } from '@/lib/http';
import { optouts } from '@/lib/optout';
import { normalizePhone } from '@/lib/phone';
export const dynamic = 'force-dynamic';

export const GET = () => ok(optouts.all());
// POST {phone, action:'unsubscribe'|'resubscribe'}
export async function POST(req: NextRequest) {
  const { phone, action } = await req.json().catch(() => ({}));
  const p = normalizePhone(phone);
  if (!p) return bad('Invalid phone');
  if (action === 'unsubscribe') optouts.add(p, 'manual');
  else if (action === 'resubscribe') optouts.remove(p);
  else return bad('action must be unsubscribe or resubscribe');
  return ok();
}
