import { NextRequest, NextResponse } from 'next/server';
import { campaigns } from '@/lib/campaign';
export const dynamic = 'force-dynamic';

// Names come from strangers: neutralise spreadsheet formulas.
function cell(v: unknown) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const c = campaigns.get((await params).id);
  if (!c) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const rows = [['phone', 'name', 'status', 'reply', 'error'], ...c.recipients.map(r => [r.phone, r.name, r.status, r.reply, r.error])];
  return new NextResponse(rows.map(r => r.map(cell).join(',')).join('\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="campaign-${c.id.slice(0, 8)}.csv"` },
  });
}
