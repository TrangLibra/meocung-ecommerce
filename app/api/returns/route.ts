import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

export const dynamic = 'force-dynamic';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

let tableReady = false;
async function ensureReturnTable() {
  if (tableReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.return_requests (
      id SERIAL PRIMARY KEY,
      order_code TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT DEFAULT '',
      customer_phone TEXT DEFAULT '',
      reason TEXT NOT NULL,
      evidence_url TEXT DEFAULT '',
      refund_amount INTEGER DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  tableReady = true;
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET(request: NextRequest) {
  try {
    await ensureReturnTable();
    const { searchParams } = new URL(request.url);
    const email = (searchParams.get('email') || '').trim().toLowerCase();
    const res = email
      ? await pool.query(
          `SELECT * FROM public.return_requests WHERE LOWER(customer_email) = $1 ORDER BY created_at DESC LIMIT 100`,
          [email]
        )
      : await pool.query(`SELECT * FROM public.return_requests ORDER BY created_at DESC LIMIT 100`);
    return NextResponse.json({ requests: res.rows }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ requests: [], error: err?.message }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureReturnTable();
    const body = await request.json();
    const orderCode = String(body.order_code || '').trim();
    const customerName = String(body.customer_name || '').trim();
    const reason = String(body.reason || '').trim();
    if (!orderCode || !customerName || !reason) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ Mã đơn hàng, Họ tên và Lý do trả hàng/hoàn tiền.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const res = await pool.query(
      `INSERT INTO public.return_requests (order_code, customer_name, customer_email, customer_phone, reason, evidence_url, refund_amount, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', NOW(), NOW())
       RETURNING *`,
      [
        orderCode,
        customerName,
        String(body.customer_email || '').trim(),
        String(body.customer_phone || '').trim(),
        reason,
        String(body.evidence_url || '').trim(),
        Math.max(0, Number(body.refund_amount || 0)),
      ]
    );
    return NextResponse.json({ request: res.rows[0] }, { status: 201, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Lỗi gửi yêu cầu' }, { status: 500, headers: corsHeaders });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureReturnTable();
    const body = await request.json();
    const id = Number(body.id);
    const status = String(body.status || '').trim();
    const adminNote = String(body.admin_note || '').trim();
    if (!id || !['pending', 'approved', 'refunded', 'rejected'].includes(status)) {
      return NextResponse.json({ error: 'Dữ liệu cập nhật không hợp lệ' }, { status: 400, headers: corsHeaders });
    }
    const res = await pool.query(
      `UPDATE public.return_requests
       SET status = $1, admin_note = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, adminNote, id]
    );
    return NextResponse.json({ request: res.rows[0] || null }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Lỗi duyệt yêu cầu' }, { status: 500, headers: corsHeaders });
  }
}
