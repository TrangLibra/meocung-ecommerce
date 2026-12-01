import { NextResponse } from 'next/server';
import { Pool } from 'pg';

const DEFAULT_NEON_URL =
  'postgresql://neondb_owner:npg_X7DysxtaILK5@ep-hidden-morning-bigw8w9g-pooler.c-5.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';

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

async function ensureReviewColumns(pool: Pool) {
  await pool.query(`
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS product_id TEXT;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS product_name TEXT;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS vendor_id TEXT;
    ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS vendor_name TEXT;
  `).catch(() => {});
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const productId = (searchParams.get('product_id') || '').trim();
    const vendorId = (searchParams.get('vendor_id') || '').trim();
    const pool = getPool();
    await ensureReviewColumns(pool);

    const conditions = ['COALESCE(is_approved, true) = true'];
    const params: any[] = [];
    if (productId) {
      params.push(productId);
      conditions.push(`product_id = $${params.length}`);
    }
    if (vendorId) {
      params.push(vendorId);
      conditions.push(`vendor_id = $${params.length}`);
    }

    const { rows } = await pool.query(
      `SELECT id, reviewer_name, rating, comment, product_id, product_name, vendor_id, vendor_name, created_at
       FROM public.reviews
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT 50`,
      params
    );
    return NextResponse.json({
      reviews: rows.map((r: any) => ({
        id: String(r.id),
        reviewer_name: String(r.reviewer_name || 'Khách hàng'),
        rating: Number(r.rating) || 5,
        comment: String(r.comment || ''),
        product_id: r.product_id ? String(r.product_id) : '',
        product_name: r.product_name ? String(r.product_name) : '',
        vendor_id: r.vendor_id ? String(r.vendor_id) : '',
        vendor_name: r.vendor_name ? String(r.vendor_name) : '',
        created_at: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ reviews: [], error: err?.message }, { status: 200 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const reviewer_name = String(body.reviewer_name || 'Khách hàng Mèo Cưng').trim();
    const comment = String(body.comment || '').trim();
    const rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
    const product_id = String(body.product_id || '').trim();
    const product_name = String(body.product_name || '').trim();
    const vendor_id = String(body.vendor_id || '').trim();
    const vendor_name = String(body.vendor_name || '').trim();
    if (!comment) {
      return NextResponse.json({ error: 'Vui lòng nhập nội dung đánh giá.' }, { status: 400 });
    }
    const pool = getPool();
    await ensureReviewColumns(pool);
    const { rows } = await pool.query(
      `INSERT INTO public.reviews (reviewer_name, rating, comment, product_id, product_name, vendor_id, vendor_name, is_approved, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true, now(), now())
       RETURNING id, reviewer_name, rating, comment, product_id, product_name, vendor_id, vendor_name, created_at`,
      [reviewer_name, rating, comment, product_id || null, product_name || null, vendor_id || null, vendor_name || null]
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
          created_at: new Date(r.created_at).toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Không thể gửi đánh giá.' }, { status: 500 });
  }
}
