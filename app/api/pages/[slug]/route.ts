import { NextRequest, NextResponse } from 'next/server';
import { ensureCustomPagesTable, getPagesPool } from '../route';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    await ensureCustomPagesTable();
    const pool = getPagesPool();
    const slug = decodeURIComponent(params.slug || '').trim().toLowerCase();
    const { rows } = await pool.query(
      `SELECT * FROM "custom_pages" WHERE LOWER("slug") = $1 LIMIT 1`,
      [slug]
    );
    if (!rows[0]) {
      return NextResponse.json({ error: 'Không tìm thấy trang.' }, { status: 404 });
    }
    return NextResponse.json({ page: rows[0] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Lỗi tải trang.' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    await ensureCustomPagesTable();
    const pool = getPagesPool();
    const slug = decodeURIComponent(params.slug || '').trim().toLowerCase();
    const body = await request.json();

    const { rows } = await pool.query(
      `UPDATE "custom_pages"
       SET "title" = COALESCE($2, "title"),
           "description" = COALESCE($3, "description"),
           "status" = COALESCE($4, "status"),
           "blocks" = COALESCE($5::jsonb, "blocks"),
           "theme" = COALESCE($6::jsonb, "theme"),
           "updated_at" = NOW()
       WHERE LOWER("slug") = $1
       RETURNING *`,
      [
        slug,
        body.title !== undefined ? String(body.title) : null,
        body.description !== undefined ? String(body.description) : null,
        body.status === 'published' || body.status === 'draft' ? body.status : null,
        Array.isArray(body.blocks) ? JSON.stringify(body.blocks) : null,
        body.theme && typeof body.theme === 'object' ? JSON.stringify(body.theme) : null,
      ]
    );
    if (!rows[0]) {
      return NextResponse.json({ error: 'Không tìm thấy trang để cập nhật.' }, { status: 404 });
    }
    return NextResponse.json({ page: rows[0] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Không thể lưu trang.' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    await ensureCustomPagesTable();
    const pool = getPagesPool();
    const slug = decodeURIComponent(params.slug || '').trim().toLowerCase();
    await pool.query(`DELETE FROM "custom_pages" WHERE LOWER("slug") = $1`, [slug]);
    return NextResponse.json({ deleted: true, slug });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Không thể xóa trang.' }, { status: 500 });
  }
}
