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
  'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const DEFAULT_NAVBAR_LINKS = [
  { label: 'Danh má»¥c sáº£n pháº©m', href: '/products' },
  { label: 'Trang chá»§', href: '/' },
  { label: 'Thá»©c Äƒn háº¡t', href: '/collections/thuc-an-hat' },
  { label: 'Pate cho mÃ¨o', href: '/collections/pate-cho-meo' },
  { label: 'CÃ¡t vá»‡ sinh', href: '/collections/cat-ve-sinh' },
  { label: 'Cáº©m nang nuÃ´i mÃ¨o', href: '/tin-tuc' },
];

const DEFAULT_PAGES_CONFIG = {
  home: {
    hero_badge: 'ðŸ¾ MÃ¨o CÆ°ng Pet Shop TP.HCM',
    hero_title: 'Thá»©c Ä‚n & Cáº©m Nang ChÄƒm SÃ³c MÃ¨o CÆ°ng HoÃ n Háº£o',
    hero_subtitle:
      'Cung cáº¥p cÃ¡c dÃ²ng thá»©c Äƒn háº¡t, pate thÆ¡m ngon, cÃ¡t vá»‡ sinh cao cáº¥p vÃ  toÃ n bá»™ kiáº¿n thá»©c nuÃ´i dÆ°á»¡ng mÃ¨o chuáº©n khoa há»c cho cÃ¡c "sen"!',
    hero_btn_text: 'KhÃ¡m phÃ¡ sáº£n pháº©m',
    hero_btn_link: '/products',
    hero_bg_color: '#ff7f5c',
    bg_color: '#ffffff',
    text_color: '#111827',
    accent_color: '#ff7f5c',
    font_family: 'inherit',
    categories_title: 'Danh Má»¥c Ná»•i Báº­t',
    featured_title: 'Sáº£n Pháº©m Ná»•i Báº­t',
    blog_title: 'Cáº©m Nang NuÃ´i MÃ¨o Má»›i Nháº¥t',
    sections: [
      { id: 'hero', label: 'Hero Banner Äáº§u Trang', visible: true },
      { id: 'policies', label: '4 Tháº» ChÃ­nh SÃ¡ch Pastel', visible: true },
      { id: 'banners', label: 'Dáº£i Banner Quáº£ng CÃ¡o & Slider', visible: true },
      { id: 'categories', label: 'Danh Má»¥c Ná»•i Báº­t', visible: true },
      { id: 'products', label: 'Sáº£n Pháº©m Ná»•i Báº­t', visible: true },
      { id: 'blog', label: 'Cáº©m Nang NuÃ´i MÃ¨o Má»›i Nháº¥t', visible: true },
    ],
  },
  product_detail: {
    in_stock_text: 'CÃ²n hÃ ng',
    add_cart_text: 'ThÃªm vÃ o giá» hÃ ng',
    buy_now_text: 'Mua ngay',
    badge_shipping: 'Giao 2H TP.HCM',
    badge_authentic: '100% ChÃ­nh hÃ£ng',
    badge_return: 'Äá»•i tráº£ 7 ngÃ y',
    custom_note: '',
    show_breadcrumb: true,
    show_rating: true,
    show_guarantees: true,
    bg_color: '#ffffff',
    text_color: '#111827',
    accent_color: '#ff7f5c',
    font_family: 'inherit',
  },
  news_page: {
    badge_text: 'PayloadCMS 3.0 Headless CMS',
    title: 'Cáº©m Nang ChÄƒm SÃ³c MÃ¨o & Tin Tá»©c Má»›i',
    subtitle:
      'Tá»•ng há»£p 100+ kiáº¿n thá»©c dinh dÆ°á»¡ng, cÃ¡ch phÃ²ng bá»‡nh vÃ  cáº©m nang nuÃ´i dÆ°á»¡ng thÃº cÆ°ng chuáº©n khoa há»c tá»« PayloadCMS',
    read_more_text: 'Äá»c tiáº¿p',
    show_banner: true,
    columns_count: 4,
    bg_color: '#ffffff',
    text_color: '#111827',
    accent_color: '#ff7f5c',
    font_family: 'inherit',
  },
  footer: {
    col2_title: 'Danh Má»¥c Ná»•i Báº­t',
    col2_links: [
      { label: 'Thá»©c Äƒn háº¡t dinh dÆ°á»¡ng', href: '/products?category=thuc-an-hat' },
      { label: 'Pate & SÃºp thÆ°á»Ÿng cho mÃ¨o', href: '/products?category=pate-cho-meo' },
      { label: 'CÃ¡t vá»‡ sinh khá»­ mÃ¹i', href: '/products?category=cat-ve-sinh' },
      { label: 'Cáº©m nang chÄƒm sÃ³c mÃ¨o cÆ°ng', href: '/tin-tuc' },
    ],
    col3_title: 'ChÃ­nh SÃ¡ch & Há»— Trá»£',
    col3_links: [
      { label: 'ChÃ­nh sÃ¡ch giao hÃ ng 2H', href: '/chinh-sach#giao-hang' },
      { label: 'ChÃ­nh sÃ¡ch Ä‘á»•i tráº£ trong 7 ngÃ y', href: '/chinh-sach#doi-tra' },
      { label: 'HÆ°á»›ng dáº«n mua hÃ ng & thanh toÃ¡n', href: '/chinh-sach#mua-hang' },
      { label: 'Cam káº¿t sáº£n pháº©m chÃ­nh hÃ£ng', href: '/chinh-sach#chinh-hang' },
    ],
    col4_title: 'Káº¿t Ná»‘i Vá»›i MÃ¨o CÆ°ng',
    col4_desc: 'ÄÄƒng kÃ½ nháº­n thÃ´ng tin khuyáº¿n mÃ£i vÃ  bÃ­ quyáº¿t chÄƒm sÃ³c hoÃ ng thÆ°á»£ng khá»e máº¡nh!',
    col4_btn: 'Gá»­i',
    columns: [
      { id: 'col-brand', type: 'brand', title: 'ThÃ´ng Tin Shop' },
      {
        id: 'col-cat',
        type: 'links',
        title: 'Danh Má»¥c Ná»•i Báº­t',
        links: [
          { label: 'Thá»©c Äƒn háº¡t dinh dÆ°á»¡ng', href: '/products?category=thuc-an-hat' },
          { label: 'Pate & SÃºp thÆ°á»Ÿng cho mÃ¨o', href: '/products?category=pate-cho-meo' },
          { label: 'CÃ¡t vá»‡ sinh khá»­ mÃ¹i', href: '/products?category=cat-ve-sinh' },
          { label: 'Cáº©m nang chÄƒm sÃ³c mÃ¨o cÆ°ng', href: '/tin-tuc' },
        ],
      },
      {
        id: 'col-policy',
        type: 'links',
        title: 'ChÃ­nh SÃ¡ch & Há»— Trá»£',
        links: [
          { label: 'ChÃ­nh sÃ¡ch giao hÃ ng 2H', href: '/chinh-sach#giao-hang' },
          { label: 'ChÃ­nh sÃ¡ch Ä‘á»•i tráº£ trong 7 ngÃ y', href: '/chinh-sach#doi-tra' },
          { label: 'HÆ°á»›ng dáº«n mua hÃ ng & thanh toÃ¡n', href: '/chinh-sach#mua-hang' },
          { label: 'Cam káº¿t sáº£n pháº©m chÃ­nh hÃ£ng', href: '/chinh-sach#chinh-hang' },
        ],
      },
      {
        id: 'col-news',
        type: 'newsletter',
        title: 'Káº¿t Ná»‘i Vá»›i MÃ¨o CÆ°ng',
        desc: 'ÄÄƒng kÃ½ nháº­n thÃ´ng tin khuyáº¿n mÃ£i vÃ  bÃ­ quyáº¿t chÄƒm sÃ³c hoÃ ng thÆ°á»£ng khá»e máº¡nh!',
        btn_text: 'Gá»­i',
      },
    ],
  },
};

let schemaReady = false;
async function ensureSiteSettingsColumns() {
  if (schemaReady) return;
  await pool.query(`
    ALTER TABLE site_settings
      ADD COLUMN IF NOT EXISTS logo_url TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS logo_emoji TEXT DEFAULT 'ðŸ±',
      ADD COLUMN IF NOT EXISTS tagline TEXT DEFAULT 'Thá»©c Äƒn & Cáº©m nang mÃ¨o',
      ADD COLUMN IF NOT EXISTS top_notice TEXT DEFAULT 'MÃ¨o CÆ°ng - Há»‡ thá»‘ng phÃ¢n phá»‘i thá»©c Äƒn & cáº©m nang chÄƒm sÃ³c mÃ¨o hÃ ng Ä‘áº§u TP.HCM â€¢ Giao hÃ ng há»a tá»‘c 2H!',
      ADD COLUMN IF NOT EXISTS shipping_badge TEXT DEFAULT 'Giao nhanh 2h táº¡i TP.HCM',
      ADD COLUMN IF NOT EXISTS navbar_links JSONB,
      ADD COLUMN IF NOT EXISTS footer_about TEXT DEFAULT 'MÃ¨o CÆ°ng - Äá»‹a chá»‰ tin cáº­y chuyÃªn cung cáº¥p thá»©c Äƒn háº¡t, pate dinh dÆ°á»¡ng, cÃ¡t vá»‡ sinh vÃ  cáº©m nang nuÃ´i dÆ°á»¡ng thÃº cÆ°ng hÃ ng Ä‘áº§u táº¡i TP. Há»“ ChÃ­ Minh.',
      ADD COLUMN IF NOT EXISTS footer_copyright TEXT DEFAULT 'Báº£n quyá»n thuá»™c vá» MÃ¨o CÆ°ng Storefront.',
      ADD COLUMN IF NOT EXISTS primary_color TEXT DEFAULT '#ff7f5c',
      ADD COLUMN IF NOT EXISTS pages_config JSONB;
  `);
  schemaReady = true;
}

function normalizeSettings(row: any) {
  const rawPages = row?.pages_config || {};
  return {
    id: row?.id || 1,
    site_name: row?.site_name || 'MÃ¨o CÆ°ng',
    hotline: row?.hotline || '0382 542 737',
    address: row?.address || 'Quáº­n 1, TP. Há»“ ChÃ­ Minh, Viá»‡t Nam',
    facebook_url: row?.facebook_url || 'https://facebook.com/meocung',
    logo_url: row?.logo_url || '',
    logo_emoji: row?.logo_emoji || 'ðŸ±',
    tagline: row?.tagline || 'Thá»©c Äƒn & Cáº©m nang mÃ¨o',
    top_notice:
      row?.top_notice ||
      'MÃ¨o CÆ°ng - Há»‡ thá»‘ng phÃ¢n phá»‘i thá»©c Äƒn & cáº©m nang chÄƒm sÃ³c mÃ¨o hÃ ng Ä‘áº§u TP.HCM â€¢ Giao hÃ ng há»a tá»‘c 2H!',
    shipping_badge: row?.shipping_badge || 'Giao nhanh 2h táº¡i TP.HCM',
    navbar_links:
      Array.isArray(row?.navbar_links) && row.navbar_links.length > 0
        ? row.navbar_links
        : DEFAULT_NAVBAR_LINKS,
    footer_about:
      row?.footer_about ||
      'MÃ¨o CÆ°ng - Äá»‹a chá»‰ tin cáº­y chuyÃªn cung cáº¥p thá»©c Äƒn háº¡t, pate dinh dÆ°á»¡ng, cÃ¡t vá»‡ sinh vÃ  cáº©m nang nuÃ´i dÆ°á»¡ng thÃº cÆ°ng hÃ ng Ä‘áº§u táº¡i TP. Há»“ ChÃ­ Minh.',
    footer_copyright: row?.footer_copyright || 'Báº£n quyá»n thuá»™c vá» MÃ¨o CÆ°ng Storefront.',
    primary_color: row?.primary_color || '#ff7f5c',
    pages_config: {
      home: {
        ...DEFAULT_PAGES_CONFIG.home,
        ...(rawPages.home || {}),
        sections:
          Array.isArray(rawPages.home?.sections) && rawPages.home.sections.length > 0
            ? rawPages.home.sections
            : DEFAULT_PAGES_CONFIG.home.sections,
      },
      product_detail: { ...DEFAULT_PAGES_CONFIG.product_detail, ...(rawPages.product_detail || {}) },
      news_page: { ...DEFAULT_PAGES_CONFIG.news_page, ...(rawPages.news_page || {}) },
      footer: {
        ...DEFAULT_PAGES_CONFIG.footer,
        ...(rawPages.footer || {}),
        col2_links:
          Array.isArray(rawPages.footer?.col2_links) && rawPages.footer.col2_links.length > 0
            ? rawPages.footer.col2_links
            : DEFAULT_PAGES_CONFIG.footer.col2_links,
        col3_links:
          Array.isArray(rawPages.footer?.col3_links) && rawPages.footer.col3_links.length > 0
            ? rawPages.footer.col3_links
            : DEFAULT_PAGES_CONFIG.footer.col3_links,
        columns:
          Array.isArray(rawPages.footer?.columns) && rawPages.footer.columns.length > 0
            ? rawPages.footer.columns
            : DEFAULT_PAGES_CONFIG.footer.columns,
      },
    },
    updated_at: row?.updated_at || null,
  };
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET() {
  try {
    await ensureSiteSettingsColumns();
    const res = await pool.query('SELECT * FROM site_settings ORDER BY id ASC LIMIT 1');
    const settings = normalizeSettings(res.rows[0]);
    return NextResponse.json({ settings }, { headers: corsHeaders });
  } catch (err: any) {
    console.error('[GET /api/admin/site-settings]:', err);
    return NextResponse.json(
      { settings: normalizeSettings(null), error: err.message },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureSiteSettingsColumns();
    const body = await request.json();

    const navbarLinksJson = Array.isArray(body.navbar_links)
      ? JSON.stringify(body.navbar_links.filter((x: any) => x && x.label && x.href))
      : JSON.stringify(DEFAULT_NAVBAR_LINKS);
    const pagesConfigJson = JSON.stringify(body.pages_config || DEFAULT_PAGES_CONFIG);

    const existing = await pool.query('SELECT id FROM site_settings ORDER BY id ASC LIMIT 1');
    let res;
    if (existing.rows.length > 0) {
      res = await pool.query(
        `UPDATE site_settings
         SET site_name = $2,
             hotline = $3,
             address = $4,
             facebook_url = $5,
             logo_url = $6,
             logo_emoji = $7,
             tagline = $8,
             top_notice = $9,
             shipping_badge = $10,
             navbar_links = $11::jsonb,
             footer_about = $12,
             footer_copyright = $13,
             primary_color = $14,
             pages_config = $15::jsonb,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [
          existing.rows[0].id,
          body.site_name || 'MÃ¨o CÆ°ng',
          body.hotline || '0382 542 737',
          body.address || '',
          body.facebook_url || '',
          body.logo_url || '',
          body.logo_emoji || 'ðŸ±',
          body.tagline || '',
          body.top_notice || '',
          body.shipping_badge || '',
          navbarLinksJson,
          body.footer_about || '',
          body.footer_copyright || '',
          body.primary_color || '#ff7f5c',
          pagesConfigJson,
        ]
      );
    } else {
      res = await pool.query(
        `INSERT INTO site_settings (
           site_name, hotline, address, facebook_url, logo_url, logo_emoji, tagline,
           top_notice, shipping_badge, navbar_links, footer_about, footer_copyright, primary_color, pages_config,
           created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14::jsonb,NOW(),NOW())
         RETURNING *`,
        [
          body.site_name || 'MÃ¨o CÆ°ng',
          body.hotline || '0382 542 737',
          body.address || '',
          body.facebook_url || '',
          body.logo_url || '',
          body.logo_emoji || 'ðŸ±',
          body.tagline || '',
          body.top_notice || '',
          body.shipping_badge || '',
          navbarLinksJson,
          body.footer_about || '',
          body.footer_copyright || '',
          body.primary_color || '#ff7f5c',
          pagesConfigJson,
        ]
      );
    }

    return NextResponse.json(
      { success: true, settings: normalizeSettings(res.rows[0]) },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    console.error('[PUT /api/admin/site-settings]:', err);
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function POST(request: NextRequest) {
  return PUT(request);
}
