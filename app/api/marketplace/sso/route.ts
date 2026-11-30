import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  process.env.PAYLOAD_SECRET ||
  'meocung_auth_secret_key_2026_super_secure';

export async function GET() {
  const sessionUser = getSessionUser();
  if (!sessionUser?.email) {
    return NextResponse.json({ error: 'Chưa đăng nhập tài khoản Storefront' }, { status: 401 });
  }

  const payload = Buffer.from(
    JSON.stringify({
      email: sessionUser.email.trim().toLowerCase(),
      exp: Date.now() + 2 * 60 * 1000,
    })
  ).toString('base64url');

  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return NextResponse.json({ token: `${payload}.${sig}` });
}
