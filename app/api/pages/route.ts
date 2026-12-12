import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

export const dynamic = 'force-dynamic';

const DEFAULT_DB_URL =
  'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require';

const globalForPages = globalThis as unknown as {
  __meocungPagesPool?: Pool;
  __meocungCustomPagesReady?: boolean;
};

export function getPagesPool(): Pool {
  if (!globalForPages.__meocungPagesPool) {
    globalForPages.__meocungPagesPool = new Pool({
      connectionString: process.env.DATABASE_URL || DEFAULT_DB_URL,
      ssl: { rejectUnauthorized: false },
      max: 5,
    });
  }
  return globalForPages.__meocungPagesPool;
}

export async function ensureCustomPagesTable(): Promise<void> {
  if (globalForPages.__meocungCustomPagesReady) return;
  const pool = getPagesPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "custom_pages" (
      "id" SERIAL PRIMARY KEY,
      "slug" TEXT UNIQUE NOT NULL,
      "title" TEXT NOT NULL,
      "description" TEXT DEFAULT '',
      "status" TEXT NOT NULL DEFAULT 'draft',
      "blocks" JSONB NOT NULL DEFAULT '[]'::jsonb,
      "theme" JSONB NOT NULL DEFAULT '{}'::jsonb,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  globalForPages.__meocungCustomPagesReady = true;
}

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const TEMPLATES: Record<string, any[]> = {
  blank: [],
  about: [
    {
      id: 'blk_hero_1',
      type: 'hero',
      data: {
        badge: '🐾 VỀ CHÚNG TÔI',
        title: 'Câu Chuyện Thương Hiệu Mèo Cưng',
        subtitle: 'Sứ mệnh mang đến nguồn dinh dưỡng chuẩn khoa học và phụ kiện an toàn nhất cho mọi hoàng thượng tại Việt Nam.',
        btnText: 'Khám phá cửa hàng',
        btnLink: '/products',
        bgColor: '#ff7f5c',
        textColor: '#ffffff',
      },
    },
    {
      id: 'blk_cols_1',
      type: 'columns',
      data: {
        cols: 3,
        items: [
          { icon: '🏆', title: '100% Chính Hãng', text: 'Nhập khẩu trực tiếp từ các thương hiệu uy tín hàng đầu thế giới.', bgColor: '#FAF7CA' },
          { icon: '🚀', title: 'Giao Hỏa Tốc 2H', text: 'Đội ngũ giao hàng nhanh nội thành TP.HCM luôn sẵn sàng.', bgColor: '#E3FFD3' },
          { icon: '❤️', title: 'Tư Vấn Tận Tâm', text: 'Đội ngũ chuyên gia dinh dưỡng thú cưng hỗ trợ 24/7.', bgColor: '#FED5DC' },
        ],
      },
    },
    {
      id: 'blk_richtext_1',
      type: 'richtext',
      data: {
        heading: 'Tầm nhìn & Cam kết chất lượng',
        body: 'Chúng tôi tin rằng mỗi chú mèo đều xứng đáng được chăm sóc tốt nhất. Bấm trực tiếp vào đoạn chữ này để chỉnh sửa nội dung giới thiệu theo ý muốn của bạn.',
      },
    },
  ],
  promo: [
    {
      id: 'blk_hero_promo',
      type: 'hero',
      data: {
        badge: '🔥 SIÊU SALE ĐẶC BIỆT',
        title: 'Đại Tiệc Dinh Dưỡng — Giảm Sốc Đến 50%',
        subtitle: 'Săn ngay deal hạt cao cấp, pate Nhật Bản, cát đậu nành và phụ kiện chính hãng với ưu đãi độc quyền.',
        btnText: 'Mua ngay hôm nay',
        btnLink: '/products',
        bgColor: '#7c3aed',
        textColor: '#ffffff',
      },
    },
    {
      id: 'blk_products_promo',
      type: 'products',
      data: {
        title: 'Sản Phẩm Flash Sale Nổi Bật',
        category: 'all',
        limit: 4,
        cols: 4,
      },
    },
    {
      id: 'blk_cta_promo',
      type: 'cta',
      data: {
        badge: '🎁 VOUCHER ĐỘC QUYỀN',
        title: 'Freeship Hỏa Tốc Cho Đơn Từ 299K!',
        subtitle: 'Áp dụng đồng thời Voucher Sàn + Voucher Shop ngay trong giỏ hàng.',
        btnText: 'Đi đến cửa hàng →',
        btnLink: '/products',
        bgColor: '#ff7f5c',
      },
    },
  ],
};

export async function GET(request: NextRequest) {
  try {
    await ensureCustomPagesTable();
    const pool = getPagesPool();
    const { searchParams } = new URL(request.url);
    const onlyPublic = searchParams.get('public') === '1';
    const query = onlyPublic
      ? `SELECT id, slug, title, description, status, updated_at, created_at FROM "custom_pages" WHERE status = 'published' ORDER BY updated_at DESC`
      : `SELECT id, slug, title, description, status, blocks, theme, updated_at, created_at FROM "custom_pages" ORDER BY updated_at DESC`;
    const { rows } = await pool.query(query);
    return NextResponse.json({ pages: rows });
  } catch (err: any) {
    return NextResponse.json({ pages: [], error: err?.message || 'Lỗi tải danh sách trang' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureCustomPagesTable();
    const pool = getPagesPool();
    const body = await request.json();
    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ error: 'Vui lòng nhập tiêu đề trang.' }, { status: 400 });
    }
    const rawSlug = String(body.slug || '').trim() || slugify(title);
    const slug = slugify(rawSlug) || `trang-${Date.now().toString().slice(-4)}`;
    const templateKey = String(body.template || 'blank');
    const blocks = Array.isArray(body.blocks)
      ? body.blocks
      : JSON.parse(JSON.stringify(TEMPLATES[templateKey] || []));
    const status = body.status === 'published' ? 'published' : 'draft';
    const description = String(body.description || '').trim();

    const { rows } = await pool.query(
      `INSERT INTO "custom_pages" ("slug", "title", "description", "status", "blocks", "theme", "created_at", "updated_at")
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, NOW(), NOW())
       RETURNING *`,
      [slug, title, description, status, JSON.stringify(blocks), JSON.stringify(body.theme || {})]
    );
    return NextResponse.json({ page: rows[0] }, { status: 201 });
  } catch (err: any) {
    if (err?.code === '23505') {
      return NextResponse.json({ error: 'Đường dẫn (slug) này đã tồn tại. Vui lòng chọn slug khác.' }, { status: 409 });
    }
    return NextResponse.json({ error: err?.message || 'Không thể tạo trang mới.' }, { status: 500 });
  }
}
