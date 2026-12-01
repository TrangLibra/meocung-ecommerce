import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';
import crypto from 'crypto';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

let vendorsReady = false;

export async function ensureMarketplaceVendorsTable() {
  if (vendorsReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS marketplace_vendors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      handle TEXT UNIQUE NOT NULL,
      logo TEXT DEFAULT '',
      banner TEXT DEFAULT '',
      description TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      address TEXT DEFAULT '',
      owner_email TEXT DEFAULT '',
      commission_rate NUMERIC(5,2) NOT NULL DEFAULT 5.00,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      deleted_at TIMESTAMPTZ NULL
    )
  `);
  await pool.query(`ALTER TABLE marketplace_vendors ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS vendor_id TEXT NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "vendor_id" text NULL;`);

  const cnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM marketplace_vendors WHERE deleted_at IS NULL`);
  if (cnt.rows[0]?.cnt === 0) {
    await pool.query(
      `INSERT INTO marketplace_vendors (id, name, handle, logo, banner, description, phone, email, address, owner_email, commission_rate, status)
       VALUES
       ('vendor_meocung_official', 'MÃ¨o CÆ°ng Official Mall', 'meo-cung-official', 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=300', 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=1200', 'Gian hÃ ng chÃ­nh hÃ£ng cá»§a há»‡ thá»‘ng MÃ¨o CÆ°ng Pet Shop.', '0382542737', 'official@meocung.vn', '123 Cáº§u Giáº¥y, HÃ  Ná»™i', 'admin@gmail.com', 0, 'approved'),
       ('vendor_royal_pet', 'Royal Pet Nutrition Store', 'royal-pet-nutrition', 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=300', 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=1200', 'ChuyÃªn phÃ¢n phá»‘i háº¡t dinh dÆ°á»¡ng vÃ  pate nháº­p kháº©u cho mÃ¨o.', '0909112233', 'royalpet@meocung.vn', 'Quáº­n 3, TP. Há»“ ChÃ­ Minh', 'seller@meocung.vn', 5, 'approved')
       ON CONFLICT (id) DO NOTHING`
    );
  }
  vendorsReady = true;
}

function slugifyHandle(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[Ä‘Ä]/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `shop-${Date.now().toString().slice(-5)}`;
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET(request: NextRequest) {
  try {
    await ensureMarketplaceVendorsTable();
    const { searchParams } = new URL(request.url);
    const handle = searchParams.get('handle');
    const id = searchParams.get('id');
    const ownerEmail = searchParams.get('owner_email');

    if (handle || id) {
      const res = await pool.query(
        `SELECT * FROM marketplace_vendors WHERE deleted_at IS NULL AND (handle = $1 OR id = $2) LIMIT 1`,
        [handle || '', id || '']
      );
      return NextResponse.json({ vendor: res.rows[0] || null }, { headers: corsHeaders });
    }

    if (ownerEmail) {
      const res = await pool.query(
        `SELECT * FROM marketplace_vendors WHERE deleted_at IS NULL AND LOWER(owner_email) = LOWER($1) LIMIT 1`,
        [ownerEmail]
      );
      return NextResponse.json({ vendor: res.rows[0] || null }, { headers: corsHeaders });
    }

    const res = await pool.query(
      `SELECT v.*,
        (SELECT COUNT(*)::int FROM product p WHERE p.deleted_at IS NULL AND (p.metadata->>'vendor_id' = v.id OR LOWER(COALESCE(p.metadata->>'vendor','')) = LOWER(v.name))) AS product_count,
        (SELECT COALESCE(SUM(o.total_amount), 0)::bigint FROM orders o WHERE o.deleted_at IS NULL AND o.vendor_id = v.id AND o.order_status <> 'cancelled') AS total_revenue
       FROM marketplace_vendors v
       WHERE v.deleted_at IS NULL
       ORDER BY v.created_at DESC`
    );
    return NextResponse.json({ vendors: res.rows }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ vendors: [], error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureMarketplaceVendorsTable();
    const sessionUser = getSessionUser();
    const body = await request.json();
    const name = String(body.name || '').trim();
    const useCurrentAccount = Boolean(sessionUser && (body.use_current_account || !body.owner_email));
    const ownerEmail = (useCurrentAccount && sessionUser
      ? sessionUser.email
      : String(body.owner_email || body.email || '')
    )
      .trim()
      .toLowerCase();
    const phone = String(body.phone || '').trim().replace(/\s+/g, '');
    const password = String(body.password || '');

    if (!name || !ownerEmail) {
      return NextResponse.json({ error: 'Vui lÃ²ng nháº­p TÃªn gian hÃ ng vÃ  Email chá»§ shop' }, { status: 400, headers: corsHeaders });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(ownerEmail)) {
      return NextResponse.json({ error: 'Äá»‹nh dáº¡ng Email khÃ´ng há»£p lá»‡ (VD: ten@gmail.com)' }, { status: 400, headers: corsHeaders });
    }

    const phoneRegex = /^(0|\+84)[35789][0-9]{8}$/;
    if (!phone || !phoneRegex.test(phone)) {
      return NextResponse.json({ error: 'Sá»‘ Ä‘iá»‡n thoáº¡i khÃ´ng há»£p lá»‡ (pháº£i lÃ  SÄT Viá»‡t Nam 10 sá»‘, VD: 0901234567)' }, { status: 400, headers: corsHeaders });
    }

    const isSameLoggedInUser = Boolean(sessionUser && sessionUser.email.trim().toLowerCase() === ownerEmail);

    if (!isSameLoggedInUser && (password.length < 6 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password))) {
      return NextResponse.json({ error: 'Máº­t kháº©u pháº£i tá»« 6 kÃ½ tá»± trá»Ÿ lÃªn, gá»“m cáº£ chá»¯ vÃ  sá»‘' }, { status: 400, headers: corsHeaders });
    }

    const dupVendor = await pool.query(
      `SELECT id, name FROM marketplace_vendors WHERE deleted_at IS NULL AND LOWER(owner_email) = $1 LIMIT 1`,
      [ownerEmail]
    );
    if (dupVendor.rows.length > 0) {
      return NextResponse.json({ error: `Email ${ownerEmail} Ä‘Ã£ Ä‘Äƒng kÃ½ gian hÃ ng "${dupVendor.rows[0].name}" rá»“i!` }, { status: 409, headers: corsHeaders });
    }

    if (!isSameLoggedInUser) {
      const dupUser = await pool.query(
        `SELECT id, role FROM users WHERE deleted_at IS NULL AND LOWER(email) = $1 LIMIT 1`,
        [ownerEmail]
      );
      if (dupUser.rows.length > 0) {
        return NextResponse.json(
          { error: `Email ${ownerEmail} Ä‘Ã£ cÃ³ tÃ i khoáº£n MÃ¨o CÆ°ng! Vui lÃ²ng Ä‘Äƒng nháº­p báº±ng tÃ i khoáº£n nÃ y rá»“i má»Ÿ Shop.` },
          { status: 409, headers: corsHeaders }
        );
      }
    }

    const id = `vendor_${Date.now()}`;
    const handle = slugifyHandle(body.handle || name);
    const status = body.auto_approve ? 'approved' : 'pending';

    const existingHandle = await pool.query(`SELECT id FROM marketplace_vendors WHERE handle = $1 AND deleted_at IS NULL`, [handle]);
    const finalHandle = existingHandle.rows.length > 0 ? `${handle}-${Date.now().toString().slice(-4)}` : handle;

    await pool.query(`
      ALTER TABLE marketplace_vendors ADD COLUMN IF NOT EXISTS cccd_image TEXT;
      ALTER TABLE marketplace_vendors ADD COLUMN IF NOT EXISTS cccd_number TEXT;
      ALTER TABLE marketplace_vendors ADD COLUMN IF NOT EXISTS cccd_name TEXT;
      ALTER TABLE marketplace_vendors ADD COLUMN IF NOT EXISTS cccd_verified BOOLEAN DEFAULT false;
    `).catch(() => {});

    const vRes = await pool.query(
      `INSERT INTO marketplace_vendors (id, name, handle, logo, banner, description, phone, email, address, owner_email, commission_rate, status, cccd_image, cccd_number, cccd_name, cccd_verified)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       RETURNING *`,
      [
        id,
        name,
        finalHandle,
        body.logo || '',
        body.banner || '',
        body.description || '',
        phone,
        body.email || ownerEmail,
        body.address || '',
        ownerEmail,
        Number(body.commission_rate ?? 5),
        status,
        body.cccd_image || '',
        body.cccd_number || '',
        body.cccd_name || '',
        Boolean(body.cccd_verified),
      ]
    );

    if (isSameLoggedInUser) {
      await pool.query(
        `UPDATE users
         SET role = CASE WHEN role = 'admin' THEN 'admin' ELSE 'vendor_admin' END,
             vendor_id = $2,
             phone = COALESCE(NULLIF(phone, ''), $3),
             updated_at = NOW()
         WHERE LOWER(email) = $1 AND deleted_at IS NULL`,
        [ownerEmail, id, phone]
      );
    } else if (password.length >= 6) {
      const salt = crypto.randomBytes(32).toString('hex');
      const hash = crypto.pbkdf2Sync(password, salt, 25000, 512, 'sha256').toString('hex');
      const userCheck = await pool.query(`SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`, [ownerEmail]);
      if (userCheck.rows.length > 0) {
        await pool.query(
          `UPDATE users SET role = 'vendor_admin', vendor_id = $2, salt = $3, hash = $4, deleted_at = NULL, lock_until = NULL, updated_at = NOW() WHERE id = $1`,
          [userCheck.rows[0].id, id, salt, hash]
        );
      } else {
        await pool.query(
          `INSERT INTO users (email, role, vendor_id, salt, hash, full_name, phone, job_title, login_attempts, created_at, updated_at)
           VALUES ($1, 'vendor_admin', $2, $3, $4, $5, $6, 'Chá»§ Gian HÃ ng (Seller)', 0, NOW(), NOW())`,
          [ownerEmail, id, salt, hash, name, body.phone || '']
        );
      }
    }

    return NextResponse.json({ success: true, vendor: vRes.rows[0] }, { status: 201, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureMarketplaceVendorsTable();
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ error: 'Thiáº¿u ID gian hÃ ng' }, { status: 400, headers: corsHeaders });
    }
    const res = await pool.query(
      `UPDATE marketplace_vendors
       SET name = COALESCE($2, name),
           logo = COALESCE($3, logo),
           banner = COALESCE($4, banner),
           description = COALESCE($5, description),
           phone = COALESCE($6, phone),
           address = COALESCE($7, address),
           commission_rate = COALESCE($8, commission_rate),
           status = COALESCE($9, status),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        body.id,
        body.name ?? null,
        body.logo ?? null,
        body.banner ?? null,
        body.description ?? null,
        body.phone ?? null,
        body.address ?? null,
        body.commission_rate !== undefined ? Number(body.commission_rate) : null,
        body.status ?? null,
      ]
    );
    return NextResponse.json({ success: true, vendor: res.rows[0] }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureMarketplaceVendorsTable();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Thiáº¿u ID gian hÃ ng' }, { status: 400, headers: corsHeaders });
    }
    await pool.query(`UPDATE marketplace_vendors SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1`, [id]);
    return NextResponse.json({ success: true, softDeleted: true }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
