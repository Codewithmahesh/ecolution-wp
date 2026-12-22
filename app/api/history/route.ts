import { ok } from '@/lib/http';
import { logs } from '@/lib/store';
export const dynamic = 'force-dynamic';
export const GET = () => ok(logs.all().slice(0, 300));
