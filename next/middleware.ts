import { NextRequest, NextResponse } from 'next/server';

const PUBLIC = ['/login', '/api/login', '/api/setup', '/api/activate'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC.some(p => pathname === p || pathname.startsWith(p + '/'))) return NextResponse.next();
  if (pathname.startsWith('/_next') || pathname.startsWith('/uploads')) return NextResponse.next();
  const token = request.cookies.get('ps_session')?.value;
  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
