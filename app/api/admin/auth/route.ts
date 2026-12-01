import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, PUT, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

let profileColsReady = false;
async function ensureProfileCols() {
  if (profileColsReady) return;
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name TEXT DEFAULT '';`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS job_title TEXT DEFAULT '';`);
  profileColsReady = true;
}

const FULL_PERMISSIONS = {
  products: { view: true, create: true, edit: true, delete: true },
  inventory: { view: true, create: true, edit: true, delete: true },
  orders: { view: true, create: true, edit: true, delete: true },
  customers: { view: true, create: true, edit: true, delete: true },
  posts: { view: true, create: true, edit: true, delete: true },
  theme: { view: true, create: true, edit: true, delete: true },
  staff: { view: true, create: true, edit: true, delete: true },
  settings: { view: true, create: true, edit: true, delete: true },
};

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!salt || !expectedHash) return false;
  if (expectedHash.length === 128) {
    try {
      const derivedBuf = crypto.scryptSync(password, salt, 64);
      const expectedBuf = Buffer.from(expectedHash, 'hex');
      if (derivedBuf.length === expectedBuf.length && crypto.timingSafeEqual(derivedBuf, expectedBuf)) {
        return true;
      }
    } catch {
      return false;
    }
  }
  const derived = crypto.pbkdf2Sync(password, salt, 25000, 512, 'sha256').toString('hex');
  return derived === expectedHash;
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(request: NextRequest) {
  try {
    await ensureProfileCols();
    const body = await request.json();
    const ssoToken = String(body.sso_token || '').trim();
    let email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    let isSsoVerified = false;

    if (ssoToken) {
      const [payloadB64, sig] = ssoToken.split('.');
      if (!payloadB64 || !sig) {
        return NextResponse.json({ error: 'Token Ä‘Äƒng nháº­p nhanh khÃ´ng há»£p lá»‡' }, { status: 401, headers: corsHeaders });
      }
      const secret =
        process.env.AUTH_SECRET ||
        process.env.PAYLOAD_SECRET ||
        'meocung_auth_secret_key_2026_super_secure';
      const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
      if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
        return NextResponse.json({ error: 'Token Ä‘Äƒng nháº­p nhanh khÃ´ng há»£p lá»‡' }, { status: 401, headers: corsHeaders });
      }
      try {
        const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
        if (!parsed?.email || !parsed?.exp || Date.now() > Number(parsed.exp)) {
          return NextResponse.json({ error: 'PhiÃªn Ä‘Äƒng nháº­p nhanh Ä‘Ã£ háº¿t háº¡n' }, { status: 401, headers: corsHeaders });
        }
        email = String(parsed.email).trim().toLowerCase();
        isSsoVerified = true;
      } catch {
        return NextResponse.json({ error: 'Token Ä‘Äƒng nháº­p nhanh bá»‹ lá»—i' }, { status: 401, headers: corsHeaders });
      }
    }

    if (!email || (!isSsoVerified && !password)) {
      return NextResponse.json({ error: 'Vui lÃ²ng nháº­p Email vÃ  Máº­t kháº©u' }, { status: 400, headers: corsHeaders });
    }

    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;`);
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS vendor_id TEXT NULL;`);
    const res = await pool.query(
      `SELECT id, email, role, vendor_id, hash, salt, lock_until, full_name, phone, avatar_url, job_title FROM users WHERE LOWER(email) = $1 AND deleted_at IS NULL LIMIT 1`,
      [email]
    );

    const user = res.rows[0];
    if (!user) {
      return NextResponse.json({ error: 'Email hoáº·c máº­t kháº©u khÃ´ng Ä‘Ãºng' }, { status: 401, headers: corsHeaders });
    }

    if (user.role === 'customer') {
      return NextResponse.json({ error: 'TÃ i khoáº£n khÃ¡ch hÃ ng khÃ´ng cÃ³ quyá»n truy cáº­p trang Quáº£n trá»‹' }, { status: 403, headers: corsHeaders });
    }

    if (user.lock_until && new Date(user.lock_until).getTime() > Date.now()) {
      return NextResponse.json({ error: 'TÃ i khoáº£n Ä‘ang bá»‹ táº¡m khÃ³a' }, { status: 403, headers: corsHeaders });
    }

    if (!isSsoVerified && !verifyPassword(password, user.salt, user.hash)) {
      return NextResponse.json({ error: 'Email hoáº·c máº­t kháº©u khÃ´ng Ä‘Ãºng' }, { status: 401, headers: corsHeaders });
    }

    let roleName = user.role === 'admin' ? 'Quáº£n trá»‹ viÃªn (Super Admin)' : user.role;
    let permissions = user.role === 'admin' ? FULL_PERMISSIONS : null;
    let vendor: any = null;

    if (user.role === 'vendor_admin') {
      roleName = 'Chá»§ Gian HÃ ng (Seller)';
      permissions = {
        products: { view: true, create: true, edit: true, delete: true },
        inventory: { view: true, create: true, edit: true, delete: false },
        orders: { view: true, create: true, edit: true, delete: false },
        customers: { view: false, create: false, edit: false, delete: false },
        posts: { view: false, create: false, edit: false, delete: false },
        theme: { view: false, create: false, edit: false, delete: false },
        staff: { view: false, create: false, edit: false, delete: false },
        settings: { view: false, create: false, edit: false, delete: false },
      };
      try {
        const vRes = await pool.query(
          `SELECT * FROM marketplace_vendors WHERE deleted_at IS NULL AND (id = $1 OR LOWER(owner_email) = $2) LIMIT 1`,
          [user.vendor_id || '', email]
        );
        vendor = vRes.rows[0] || null;
        if (!vendor) {
          return NextResponse.json({ error: 'KhÃ´ng tÃ¬m tháº¥y gian hÃ ng liÃªn káº¿t vá»›i tÃ i khoáº£n Seller nÃ y.' }, { status: 403, headers: corsHeaders });
        }
        if (vendor.status === 'pending') {
          return NextResponse.json({ error: 'Gian hÃ ng cá»§a báº¡n Ä‘ang chá» Super Admin phÃª duyá»‡t.' }, { status: 403, headers: corsHeaders });
        }
        if (vendor.status === 'suspended') {
          return NextResponse.json({ error: 'Gian hÃ ng cá»§a báº¡n hiá»‡n Ä‘ang bá»‹ táº¡m khÃ³a.' }, { status: 403, headers: corsHeaders });
        }
      } catch (_) {}
    }

    try {
      const roleRes = await pool.query(
        `SELECT name, permissions FROM admin_roles WHERE code = $1 LIMIT 1`,
        [user.role]
      );
      if (roleRes.rows[0]) {
        roleName = roleRes.rows[0].name;
        permissions = roleRes.rows[0].permissions;
      }
    } catch (_) {}

    return NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          role_name: roleName,
          vendor_id: vendor?.id || user.vendor_id || null,
          vendor,
          full_name: user.full_name || '',
          phone: user.phone || '',
          avatar_url: user.avatar_url || '',
          job_title: user.job_title || '',
          permissions: permissions || FULL_PERMISSIONS,
        },
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lá»—i xÃ¡c thá»±c' }, { status: 500, headers: corsHeaders });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const currentPassword = String(body.current_password || '');
    const newPassword = String(body.new_password || '');

    if (!email || !currentPassword || newPassword.length < 6) {
      return NextResponse.json(
        { error: 'Vui lÃ²ng nháº­p Ä‘Ãºng máº­t kháº©u hiá»‡n táº¡i vÃ  máº­t kháº©u má»›i tá»‘i thiá»ƒu 6 kÃ½ tá»±' },
        { status: 400, headers: corsHeaders }
      );
    }

    const res = await pool.query(
      `SELECT id, hash, salt FROM users WHERE LOWER(email) = $1 LIMIT 1`,
      [email]
    );
    const user = res.rows[0];
    if (!user || !verifyPassword(currentPassword, user.salt, user.hash)) {
      return NextResponse.json({ error: 'Máº­t kháº©u hiá»‡n táº¡i khÃ´ng Ä‘Ãºng' }, { status: 401, headers: corsHeaders });
    }

    const nextSalt = crypto.randomBytes(32).toString('hex');
    const nextHash = crypto.pbkdf2Sync(newPassword, nextSalt, 25000, 512, 'sha256').toString('hex');
    await pool.query(`UPDATE users SET salt = $2, hash = $3, updated_at = NOW() WHERE id = $1`, [
      user.id,
      nextSalt,
      nextHash,
    ]);

    return NextResponse.json({ success: true, message: 'Äá»•i máº­t kháº©u thÃ nh cÃ´ng' }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await ensureProfileCols();
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: 'Thiáº¿u email tÃ i khoáº£n' }, { status: 400, headers: corsHeaders });
    }
    const res = await pool.query(
      `UPDATE users
       SET full_name = COALESCE($2, full_name),
           phone = COALESCE($3, phone),
           avatar_url = COALESCE($4, avatar_url),
           job_title = COALESCE($5, job_title),
           updated_at = NOW()
       WHERE LOWER(email) = $1
       RETURNING id, email, role, full_name, phone, avatar_url, job_title`,
      [
        email,
        body.full_name !== undefined ? String(body.full_name) : null,
        body.phone !== undefined ? String(body.phone) : null,
        body.avatar_url !== undefined ? String(body.avatar_url) : null,
        body.job_title !== undefined ? String(body.job_title) : null,
      ]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'KhÃ´ng tÃ¬m tháº¥y tÃ i khoáº£n' }, { status: 404, headers: corsHeaders });
    }
    return NextResponse.json({ success: true, profile: res.rows[0] }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
