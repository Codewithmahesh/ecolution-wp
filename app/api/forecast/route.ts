import { NextRequest } from 'next/server';
import { ok } from '@/lib/http';
import { forecastFor } from '@/lib/campaign';
export const dynamic = 'force-dynamic';
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const n = (v: any, d: number) => (Number.isFinite(+v) ? +v : d);
  return ok(forecastFor(Math.max(0, n(b.count, 0)), Math.max(1, n(b.minDelay, 5)), Math.max(1, n(b.maxDelay, 12)), Math.max(0, n(b.batchSize, 0)), Math.max(0, n(b.batchPause, 0))));
}
