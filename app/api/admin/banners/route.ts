import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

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

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET() {
  try {
    const res = await pool.query('SELECT * FROM banners ORDER BY id DESC');
    return NextResponse.json({ banners: res.rows }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ banners: [], error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const res = await pool.query(
      `INSERT INTO banners (title, image_url, link_url, position, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
       RETURNING *`,
      [
        body.title || 'Banner má»›i',
        body.image_url || 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=1200',
        body.link_url || '/products',
        body.position || 'home_slider',
        body.is_active !== false,
      ]
    );
    return NextResponse.json({ success: true, banner: res.rows[0] }, { status: 201, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: 'Thiáº¿u ID banner' }, { status: 400, headers: corsHeaders });
    }
    const res = await pool.query(
      `UPDATE banners
       SET title = COALESCE($2, title),
           image_url = COALESCE($3, image_url),
           link_url = COALESCE($4, link_url),
           position = COALESCE($5, position),
           is_active = COALESCE($6, is_active),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [body.id, body.title, body.image_url, body.link_url, body.position, body.is_active]
    );
    return NextResponse.json({ success: true, banner: res.rows[0] }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Thiáº¿u ID banner' }, { status: 400, headers: corsHeaders });
    }
    await pool.query('DELETE FROM banners WHERE id = $1', [id]);
    return NextResponse.json({ success: true }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: corsHeaders });
  }
}
