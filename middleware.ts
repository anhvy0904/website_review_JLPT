import { NextResponse } from 'next/server';
import { localAdminEnabled } from '@/lib/auth';

export function middleware() {
  if (localAdminEnabled()) return NextResponse.next();
  return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}

export const config = { matcher: ['/admin/:path*', '/api/admin/:path*'] };
