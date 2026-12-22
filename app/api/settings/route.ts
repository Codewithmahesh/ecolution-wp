import { NextRequest } from 'next/server';
import { ok } from '@/lib/http';
import { settings } from '@/lib/settings';
export const dynamic = 'force-dynamic';
export const GET = () => ok(settings.get());
export async function POST(req: NextRequest) { return ok(settings.set(await req.json().catch(() => ({})))); }
