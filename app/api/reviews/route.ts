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

export async function GET() {
  try {
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT id, reviewer_name, rating, comment, created_at
       FROM public.reviews
       WHERE COALESCE(is_approved, true) = true
       ORDER BY created_at DESC
       LIMIT 30`
    );
    return NextResponse.json({
      reviews: rows.map((r: any) => ({
        id: String(r.id),
        reviewer_name: String(r.reviewer_name || 'Khách hàng'),
        rating: Number(r.rating) || 5,
        comment: String(r.comment || ''),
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
    if (!comment) {
      return NextResponse.json({ error: 'Vui lòng nhập nội dung đánh giá.' }, { status: 400 });
    }
    const pool = getPool();
    const { rows } = await pool.query(
      `INSERT INTO public.reviews (reviewer_name, rating, comment, is_approved, created_at, updated_at)
       VALUES ($1, $2, $3, true, now(), now())
       RETURNING id, reviewer_name, rating, comment, created_at`,
      [reviewer_name, rating, comment]
    );
    const r = rows[0];
    return NextResponse.json(
      {
        review: {
          id: String(r.id),
          reviewer_name: String(r.reviewer_name),
          rating: Number(r.rating) || 5,
          comment: String(r.comment),
          created_at: new Date(r.created_at).toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Không thể gửi đánh giá.' }, { status: 500 });
  }
}
