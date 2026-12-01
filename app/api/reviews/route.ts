import { NextResponse } from 'next/server';
import { Pool } from 'pg';

const DEFAULT_NEON_URL =
  'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require';

const globalForRevPg = globalThis as unknown as { __meocungNeonPool?: Pool };

function getPool(): Pool {
  if (!globalForRevPg.__meocungNeonPool) {
    globalForRevPg.__meocungNeonPool = new Pool({
      connectionString: process.env.DATABASE_URL || DEFAULT_NEON_URL,
      ssl: { rejectUnauthorized: false },
      max: 5,
    });
  }
  return globalForRevPg.__meocungNeonPool;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

async function ensureReviewColumns(pool: Pool) {
  await pool.query(`
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS product_id TEXT;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS product_name TEXT;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS vendor_id TEXT;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS vendor_name TEXT;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS seller_reply TEXT;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS image_url TEXT;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS order_code TEXT;
  `).catch(() => {});
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const productId = (searchParams.get('product_id') || '').trim();
    const productName = (searchParams.get('product_name') || '').trim();
    const vendorId = (searchParams.get('vendor_id') || '').trim();
    const pool = getPool();
    await ensureReviewColumns(pool);

    const conditions = ['COALESCE(is_approved, true) = true'];
    const params: any[] = [];
    if (productId && productName) {
      params.push(productId, productName);
      conditions.push(`(product_id = $${params.length - 1} OR LOWER(COALESCE(product_name, '')) = LOWER($${params.length}))`);
    } else if (productId) {
      params.push(productId);
      conditions.push(`product_id = $${params.length}`);
    } else if (productName) {
      params.push(productName);
      conditions.push(`LOWER(COALESCE(product_name, '')) = LOWER($${params.length})`);
    }
    if (vendorId) {
      params.push(vendorId);
      conditions.push(`vendor_id = $${params.length}`);
    }

    const { rows } = await pool.query(
      `SELECT id, reviewer_name, rating, comment, product_id, product_name, vendor_id, vendor_name, seller_reply, replied_at, image_url, order_code, created_at
       FROM public.reviews
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT 50`,
      params
    );
    return NextResponse.json({
      reviews: rows.map((r: any) => ({
        id: String(r.id),
        reviewer_name: String(r.reviewer_name || 'KhÃ¡ch hÃ ng'),
        rating: Number(r.rating) || 5,
        comment: String(r.comment || ''),
        product_id: r.product_id ? String(r.product_id) : '',
        product_name: r.product_name ? String(r.product_name) : '',
        vendor_id: r.vendor_id ? String(r.vendor_id) : '',
        vendor_name: r.vendor_name ? String(r.vendor_name) : '',
        seller_reply: r.seller_reply ? String(r.seller_reply) : '',
        replied_at: r.replied_at ? new Date(r.replied_at).toISOString() : '',
        image_url: r.image_url ? String(r.image_url) : '',
        order_code: r.order_code ? String(r.order_code) : '',
        created_at: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      })),
    }, { headers: CORS_HEADERS });
  } catch (err: any) {
    return NextResponse.json({ reviews: [], error: err?.message }, { status: 200 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const reviewer_name = String(body.reviewer_name || 'KhÃ¡ch hÃ ng MÃ¨o CÆ°ng').trim();
    const comment = String(body.comment || '').trim();
    const rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
    const product_id = String(body.product_id || '').trim();
    const product_name = String(body.product_name || '').trim();
    const vendor_id = String(body.vendor_id || '').trim();
    const vendor_name = String(body.vendor_name || '').trim();
    const image_url = String(body.image_url || '').trim();
    const order_code = String(body.order_code || '').trim();
    if (!comment) {
      return NextResponse.json({ error: 'Vui lÃ²ng nháº­p ná»™i dung Ä‘Ã¡nh giÃ¡.' }, { status: 400, headers: CORS_HEADERS });
    }
    const pool = getPool();
    await ensureReviewColumns(pool);
    const { rows } = await pool.query(
      `INSERT INTO public.reviews (reviewer_name, rating, comment, product_id, product_name, vendor_id, vendor_name, image_url, order_code, is_approved, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, now(), now())
       RETURNING id, reviewer_name, rating, comment, product_id, product_name, vendor_id, vendor_name, image_url, order_code, created_at`,
      [reviewer_name, rating, comment, product_id || null, product_name || null, vendor_id || null, vendor_name || null, image_url || null, order_code || null]
    );
    const r = rows[0];
    return NextResponse.json(
      {
        review: {
          id: String(r.id),
          reviewer_name: String(r.reviewer_name),
          rating: Number(r.rating) || 5,
          comment: String(r.comment),
          product_id: r.product_id ? String(r.product_id) : '',
          product_name: r.product_name ? String(r.product_name) : '',
          vendor_id: r.vendor_id ? String(r.vendor_id) : '',
          vendor_name: r.vendor_name ? String(r.vendor_name) : '',
          image_url: r.image_url ? String(r.image_url) : '',
          order_code: r.order_code ? String(r.order_code) : '',
          created_at: new Date(r.created_at).toISOString(),
        },
      },
      { status: 201, headers: CORS_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'KhÃ´ng thá»ƒ gá»­i Ä‘Ã¡nh giÃ¡.' }, { status: 500, headers: CORS_HEADERS });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const id = String(body.id || '').trim();
    const seller_reply = String(body.seller_reply || '').trim();
    if (!id || !seller_reply) {
      return NextResponse.json({ error: 'Vui lÃ²ng nháº­p ná»™i dung pháº£n há»“i.' }, { status: 400, headers: CORS_HEADERS });
    }
    const pool = getPool();
    await ensureReviewColumns(pool);
    const { rows } = await pool.query(
      `UPDATE public.reviews
       SET seller_reply = $1, replied_at = now(), updated_at = now()
       WHERE id::text = $2
       RETURNING id, seller_reply, replied_at`,
      [seller_reply, id]
    );
    if (!rows.length) {
      return NextResponse.json({ error: 'KhÃ´ng tÃ¬m tháº¥y Ä‘Ã¡nh giÃ¡.' }, { status: 404, headers: CORS_HEADERS });
    }
    return NextResponse.json({ ok: true, review: rows[0] }, { status: 200, headers: CORS_HEADERS });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'KhÃ´ng thá»ƒ gá»­i pháº£n há»“i.' }, { status: 500, headers: CORS_HEADERS });
  }
}
