import { NextResponse } from 'next/server';
import { clearSessionCookie, getSessionUser } from '@/lib/auth';
import { findNeonUserByEmail, neonCustomerToPublicUser, updateNeonUser } from '@/lib/neon-users';

export async function GET() {
  const sessionUser = getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ user: null });
  }

  try {
    const neonUser = await findNeonUserByEmail(sessionUser.email);
    if (!neonUser || neonUser.status === 'blocked') {
      clearSessionCookie();
      return NextResponse.json({ user: null });
    }
    return NextResponse.json({ user: neonCustomerToPublicUser(neonUser) });
  } catch {
    clearSessionCookie();
    return NextResponse.json({ user: null });
  }
}

export async function PATCH(request: Request) {
  const sessionUser = getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: 'Vui lòng đăng nhập để cập nhật thông tin.' }, { status: 401 });
  }
  try {
    const neonUser = await findNeonUserByEmail(sessionUser.email);
    if (!neonUser || neonUser.status === 'blocked') {
      clearSessionCookie();
      return NextResponse.json({ error: 'Tài khoản không tồn tại hoặc đã bị khóa.' }, { status: 401 });
    }
    const body = await request.json();
    const updated = await updateNeonUser(neonUser.id, {
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : neonUser.name,
      phone: typeof body.phone === 'string' ? body.phone.trim() : neonUser.phone,
      address: typeof body.address === 'string' ? body.address.trim() : neonUser.address,
      avatar: typeof body.avatar === 'string' ? body.avatar.trim() : neonUser.avatar,
    });
    if (!updated) {
      return NextResponse.json({ error: 'Không thể cập nhật thông tin.' }, { status: 500 });
    }
    return NextResponse.json({ user: neonCustomerToPublicUser(updated) });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Lỗi cập nhật thông tin cá nhân.' }, { status: 500 });
  }
}
