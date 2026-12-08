import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

let ready = false;
async function ensureFollowTable() {
  if (ready) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.vendor_follows (
      id SERIAL PRIMARY KEY,
      user_email TEXT NOT NULL,
      vendor_id TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (user_email, vendor_id)
    );
  `);
  ready = true;
}

export async function GET(request: NextRequest) {
  try {
    await ensureFollowTable();
    const { searchParams } = new URL(request.url);
    const vendorId = searchParams.get('vendor_id');
    const mine = searchParams.get('mine');
    const sessionUser = getSessionUser();
    const userEmail = sessionUser?.email?.toLowerCase() || '';

    if (mine === '1') {
      if (!userEmail) {
        return NextResponse.json({ shops: [] });
      }
      const res = await pool.query(
        `SELECT v.id, v.name, v.handle, v.logo, v.banner, v.address, v.description,
                f.created_at AS followed_at,
                (SELECT COUNT(*)::int FROM public.vendor_follows vf WHERE vf.vendor_id = v.id) AS follower_count,
                (SELECT COUNT(*)::int FROM public.product p WHERE p.deleted_at IS NULL AND p.status = 'published' AND p.metadata->>'vendor_id' = v.id) AS product_count
         FROM public.vendor_follows f
         JOIN public.marketplace_vendors v ON v.id = f.vendor_id
         WHERE LOWER(f.user_email) = $1 AND v.deleted_at IS NULL
         ORDER BY f.created_at DESC`,
        [userEmail]
      );
      return NextResponse.json({ shops: res.rows });
    }

    if (vendorId) {
      const cntRes = await pool.query(
        `SELECT COUNT(*)::int AS cnt FROM public.vendor_follows WHERE vendor_id = $1`,
        [vendorId]
      );
      let isFollowing = false;
      if (userEmail) {
        const chk = await pool.query(
          `SELECT 1 FROM public.vendor_follows WHERE LOWER(user_email) = $1 AND vendor_id = $2 LIMIT 1`,
          [userEmail, vendorId]
        );
        isFollowing = chk.rows.length > 0;
      }
      return NextResponse.json({
        followerCount: cntRes.rows[0]?.cnt || 0,
        isFollowing,
      });
    }

    return NextResponse.json({ error: 'Missing vendor_id or mine=1' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Follow API error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureFollowTable();
    const sessionUser = getSessionUser();
    const userEmail = sessionUser?.email?.toLowerCase() || '';
    if (!userEmail) {
      return NextResponse.json({ error: 'Vui lòng đăng nhập để theo dõi gian hàng.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const vendorId = String(body.vendor_id || '').trim();
    if (!vendorId) {
      return NextResponse.json({ error: 'Thiếu vendor_id' }, { status: 400 });
    }

    const existing = await pool.query(
      `SELECT id FROM public.vendor_follows WHERE LOWER(user_email) = $1 AND vendor_id = $2 LIMIT 1`,
      [userEmail, vendorId]
    );

    let isFollowing = false;
    if (existing.rows.length > 0) {
      await pool.query(`DELETE FROM public.vendor_follows WHERE id = $1`, [existing.rows[0].id]);
      isFollowing = false;
    } else {
      await pool.query(
        `INSERT INTO public.vendor_follows (user_email, vendor_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [userEmail, vendorId]
      );
      isFollowing = true;
    }

    const cntRes = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM public.vendor_follows WHERE vendor_id = $1`,
      [vendorId]
    );

    return NextResponse.json({
      isFollowing,
      followerCount: cntRes.rows[0]?.cnt || 0,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Follow toggle error' }, { status: 500 });
  }
}
