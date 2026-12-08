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

let ready = false;
async function ensureEmailTables() {
  if (ready) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.email_templates_settings (
      id SERIAL PRIMARY KEY,
      enable_otp_email BOOLEAN NOT NULL DEFAULT true,
      sender_name TEXT NOT NULL DEFAULT 'Mèo Cưng Pet Shop',
      sender_email TEXT NOT NULL DEFAULT 'noreply@meocung.vn',
      otp_subject TEXT NOT NULL DEFAULT '[Mèo Cưng] Mã xác thực OTP của bạn là {{code}}',
      otp_template TEXT NOT NULL DEFAULT 'Xin chào {{name}},\n\nMã xác thực OTP của bạn tại Mèo Cưng Pet Shop là: {{code}}.\nMã có hiệu lực trong 5 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.',
      order_confirm_subject TEXT NOT NULL DEFAULT '[Mèo Cưng] Xác nhận đơn hàng #{{orderId}}',
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS public.email_logs (
      id SERIAL PRIMARY KEY,
      recipient_email TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'otp_register',
      otp_code TEXT DEFAULT '',
      subject TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'sent',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  const sCnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM public.email_templates_settings`);
  if ((sCnt.rows[0]?.cnt || 0) === 0) {
    await pool.query(`INSERT INTO public.email_templates_settings (enable_otp_email) VALUES (true)`);
  }

  const lCnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM public.email_logs`);
  if ((lCnt.rows[0]?.cnt || 0) === 0) {
    await pool.query(`
      INSERT INTO public.email_logs (recipient_email, type, otp_code, subject, status, created_at) VALUES
      ('yenle@gmail.com', 'otp_register', '482915', '[Mèo Cưng] Mã xác thực OTP của bạn là 482915', 'sent', NOW() - INTERVAL '2 hours'),
      ('minhnguyen@gmail.com', 'otp_login', '739104', '[Mèo Cưng] Mã xác thực OTP của bạn là 739104', 'sent', NOW() - INTERVAL '1 hour'),
      ('demo.minhan@example.com', 'order_confirm', '', '[Mèo Cưng] Xác nhận đơn hàng #DEMO-VENDOR_BULK_1-01', 'sent', NOW() - INTERVAL '30 minutes')
    `);
  }
  ready = true;
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET() {
  try {
    await ensureEmailTables();
    const [settingsRes, logsRes] = await Promise.all([
      pool.query(`SELECT * FROM public.email_templates_settings ORDER BY id ASC LIMIT 1`),
      pool.query(`SELECT * FROM public.email_logs ORDER BY created_at DESC LIMIT 100`),
    ]);
    return NextResponse.json(
      {
        settings: settingsRes.rows[0] || null,
        logs: logsRes.rows || [],
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Email API error' }, { status: 500, headers: corsHeaders });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureEmailTables();
    const body = await request.json();
    const res = await pool.query(
      `UPDATE public.email_templates_settings
       SET enable_otp_email = $1,
           sender_name = $2,
           sender_email = $3,
           otp_subject = $4,
           otp_template = $5,
           order_confirm_subject = $6,
           updated_at = NOW()
       WHERE id = (SELECT id FROM public.email_templates_settings ORDER BY id ASC LIMIT 1)
       RETURNING *`,
      [
        Boolean(body.enable_otp_email),
        String(body.sender_name || 'Mèo Cưng Pet Shop').trim(),
        String(body.sender_email || 'noreply@meocung.vn').trim(),
        String(body.otp_subject || '').trim(),
        String(body.otp_template || '').trim(),
        String(body.order_confirm_subject || '').trim(),
      ]
    );
    return NextResponse.json({ settings: res.rows[0] }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Save error' }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureEmailTables();
    const body = await request.json();
    const recipient = String(body.recipient_email || '').trim();
    const type = String(body.type || 'otp_register').trim();
    if (!recipient) {
      return NextResponse.json({ error: 'Vui lòng nhập email người nhận' }, { status: 400, headers: corsHeaders });
    }
    const otpCode =
      type.startsWith('otp')
        ? String(body.otp_code || Math.floor(100000 + Math.random() * 900000))
        : '';
    const subject =
      String(body.subject || '').trim() ||
      (otpCode
        ? `[Mèo Cưng] Mã xác thực OTP của bạn là ${otpCode}`
        : `[Mèo Cưng] Thông báo từ hệ thống Mèo Cưng Pet Shop`);

    const res = await pool.query(
      `INSERT INTO public.email_logs (recipient_email, type, otp_code, subject, status, created_at)
       VALUES ($1, $2, $3, $4, 'sent', NOW())
       RETURNING *`,
      [recipient, type, otpCode, subject]
    );
    return NextResponse.json({ log: res.rows[0] }, { status: 201, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Log error' }, { status: 500, headers: corsHeaders });
  }
}
