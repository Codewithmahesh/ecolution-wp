import { NextResponse } from 'next/server';
import { EvoError } from './evolution';

export const ok = (data: unknown = { ok: true }) => NextResponse.json(data);
export const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
export function fail(e: any) {
  if (e instanceof EvoError) return NextResponse.json({ error: e.message, upstreamStatus: e.status }, { status: e.status >= 400 && e.status < 600 ? e.status : 502 });
  return NextResponse.json({ error: e?.message || 'Server error' }, { status: 500 });
}
