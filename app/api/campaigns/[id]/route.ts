import { NextRequest } from 'next/server';
import { ok, bad } from '@/lib/http';
import { campaigns } from '@/lib/campaign';
export const dynamic = 'force-dynamic';

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const c = campaigns.get((await params).id);
  return c ? ok(c) : bad('Not found', 404);
}
// POST {action:'pause'|'resume'}
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { action } = await req.json().catch(() => ({}));
  const id = (await params).id;
  if (action === 'pause') campaigns.pause(id); else if (action === 'resume') campaigns.resume(id); else return bad('bad action');
  return ok();
}
// DELETE = cancel a running campaign
export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  campaigns.cancel((await params).id);
  return ok();
}
