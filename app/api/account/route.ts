import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  accountConfigured, allowAttempt, authenticate, readProfile, SESSION_SECONDS, signOut,
} from '@/lib/accounts';

export const dynamic = 'force-dynamic';
const cookie = 'jlpt_session';
const unavailable = 'Máy chủ chưa kết nối được cơ sở dữ liệu tài khoản. Bạn vẫn có thể học ở chế độ khách.';
const expired = 'Phiên đăng nhập đã thay đổi. Vui lòng tải lại trang.';
const credentials = {
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(10).max(128).refine(s => s.trim().length >= 10),
};
const name = z.string().trim().min(1).max(60);
const requestBody = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('register'), ...credentials, name }),
  z.strictObject({ action: z.literal('login'), ...credentials }),
  z.strictObject({ action: z.literal('edit'), id: z.string().uuid(), name, goal: z.string().trim().max(160) }),
  z.strictObject({ action: z.literal('logout') }),
]);

function json(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get(cookie)?.value;
    if (!accountConfigured()) return json({ user: null, available: false });
    return json({ user: await readProfile(token), available: true });
  } catch {
    return json({ error: unavailable }, 503);
  }
}

export async function POST(req: NextRequest) {
  if (req.headers.get('x-jlpt-client') !== 'web' ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
      (req.headers.has('sec-fetch-site') && req.headers.get('sec-fetch-site') !== 'same-origin')) {
    return json({ error: 'Yêu cầu không hợp lệ.' }, 403);
  }
  if (Number(req.headers.get('content-length')) > 4096) return json({ error: 'Dữ liệu quá dài.' }, 413);
  const parsed = requestBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Hãy kiểm tra lại các trường đã nhập.' }, 400);
  const body = parsed.data;
  const token = req.cookies.get(cookie)?.value;
  const options = {
    httpOnly: true, sameSite: 'lax' as const, path: '/',
    secure: !!process.env.VERCEL || req.nextUrl.protocol === 'https:',
  };
  try {
    if (!accountConfigured()) return json({ error: unavailable }, 503);
    if (body.action === 'logout') {
      await signOut(token);
      const response = json({ user: null });
      response.cookies.set(cookie, '', { ...options, maxAge: 0 });
      return response;
    }
    if (body.action === 'edit') {
      const user = await readProfile(token, body);
      return user ? json({ user }) : json({ error: expired }, 401);
    }
    if (await readProfile(token)) return json({ error: expired }, 409);
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
    if (!await allowAttempt(ip, body.email)) {
      return json({ error: 'Bạn đã thử nhiều lần. Vui lòng đợi một phút rồi thử lại.' }, 429);
    }
    const result = await authenticate(body.email, body.password, body.action === 'register' ? body.name : undefined);
    if (!result) {
      return body.action === 'register'
        ? json({ error: 'Email đã được sử dụng. Hãy đăng nhập hoặc dùng email khác.' }, 409)
        : json({ error: 'Email hoặc mật khẩu chưa đúng.' }, 401);
    }
    const response = json({ user: result.user });
    response.cookies.set(cookie, result.token, { ...options, maxAge: SESSION_SECONDS });
    return response;
  } catch {
    return json({ error: unavailable }, 503);
  }
}
