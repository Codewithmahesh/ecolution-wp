import { NextRequest, NextResponse } from 'next/server';

// Optional HTTP Basic auth. Enabled when APP_PASSWORD is set. Webhook is exempt (Evolution can't send creds).
export function middleware(req: NextRequest) {
  const pass = process.env.APP_PASSWORD;
  if (!pass) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith('/api/webhook')) return NextResponse.next();
  const h = req.headers.get('authorization') || '';
  if (h.startsWith('Basic ')) {
    const [, p] = atob(h.slice(6)).split(/:(.*)/s);
    if (p === pass) return NextResponse.next();
  }
  return new NextResponse('Auth required', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="WA Hub"' } });
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
