import { NextRequest } from 'next/server';
import { ok, bad } from '@/lib/http';
import { contacts, uid, Contact } from '@/lib/store';
import { normalizePhone } from '@/lib/phone';
export const dynamic = 'force-dynamic';

export const GET = () => ok(contacts.all());

// POST {contacts:[{name,phone,tags?,vars?}]} -> adds (dedupes by phone). Returns counts.
export async function POST(req: NextRequest) {
  const { contacts: incoming } = await req.json();
  if (!Array.isArray(incoming)) return bad('contacts array required');
  const list = contacts.all();
  const byPhone = new Map(list.map(c => [c.phone, c]));
  let added = 0, updated = 0, invalid = 0;
  for (const r of incoming) {
    const phone = normalizePhone(r.phone);
    if (!phone) { invalid++; continue; }
    const tags: string[] = Array.isArray(r.tags) ? r.tags : String(r.tags || '').split(/[;,|]/).map((t: string) => t.trim()).filter(Boolean);
    const ex = byPhone.get(phone);
    if (ex) { ex.name = r.name || ex.name; ex.tags = [...new Set([...ex.tags, ...tags])]; ex.vars = { ...ex.vars, ...r.vars }; updated++; }
    else { const c: Contact = { id: uid(), name: r.name || '', phone, tags, vars: r.vars }; list.push(c); byPhone.set(phone, c); added++; }
  }
  contacts.save(list);
  return ok({ added, updated, invalid, total: list.length });
}

// DELETE ?id=..  or  ?all=1  or body {ids:[]}
export async function DELETE(req: NextRequest) {
  const u = req.nextUrl.searchParams;
  if (u.get('all')) { contacts.save([]); return ok(); }
  const ids = new Set<string>(u.get('id') ? [u.get('id')!] : (await req.json().catch(() => ({}))).ids || []);
  contacts.save(contacts.all().filter(c => !ids.has(c.id)));
  return ok();
}
