import { getPayloadPosts, getPayloadBanners } from '@/lib/payload';
import { listNeonNewsPosts } from '@/lib/neon-posts';
import { getMedusaProducts } from '@/lib/medusa';
import type { Product } from '@/lib/products';
import HomePageClient from '@/components/HomePageClient';
import { Pool } from 'pg';

export const dynamic = 'force-dynamic';

const homePool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
});

async function getHomeHeroConfig() {
  try {
    const [ssRes, hhRes, hpRes, hnRes] = await Promise.all([
      homePool.query('SELECT pages_config, hotline, home_hero_title, home_products_per_cat, home_blog_count, home_promo_title FROM site_settings ORDER BY id ASC LIMIT 1').catch(() => ({ rows: [] })),
      homePool.query('SELECT * FROM home_hero ORDER BY id ASC LIMIT 1').catch(() => ({ rows: [] })),
      homePool.query('SELECT * FROM home_products ORDER BY id ASC LIMIT 1').catch(() => ({ rows: [] })),
      homePool.query('SELECT * FROM home_news ORDER BY id ASC LIMIT 1').catch(() => ({ rows: [] })),
    ]);
    const row = ssRes.rows[0] || {};
    const hh = hhRes.rows[0] || {};
    const hp = hpRes.rows[0] || {};
    const hn = hnRes.rows[0] || {};
    const baseHome = row?.pages_config?.home || {};
    return {
      ...baseHome,
      hotline: row.hotline || '0382 542 737',
      hero_badge: hh.hero_badge || baseHome.hero_badge,
      hero_title: hh.hero_title || row.home_hero_title || baseHome.hero_title,
      hero_subtitle: hh.hero_subtitle || baseHome.hero_subtitle,
      hero_btn_text: hh.hero_btn_text || baseHome.hero_btn_text,
      hero_btn_link: hh.hero_btn_link || baseHome.hero_btn_link,
      cat_title: hp.cat_title || baseHome.cat_title,
      cat_subtitle: hp.cat_subtitle || baseHome.cat_subtitle,
      products_per_cat: Number(row.home_products_per_cat || hp.products_per_cat || baseHome.products_per_cat || 4),
      hide_empty_cats: hp.hide_empty_cats ?? baseHome.hide_empty_cats,
      blog_title: hn.blog_title || baseHome.blog_title,
      blog_count: Number(row.home_blog_count || hn.blog_count || baseHome.blog_count || 4),
      show_promo_banner: hn.show_promo_banner ?? baseHome.show_promo_banner,
      promo_title: hn.promo_title || row.home_promo_title || baseHome.promo_title,
      promo_btn_text: hn.promo_btn_text || baseHome.promo_btn_text,
    };
  } catch (_) {}
  return null;
}

async function getLiveBanners() {
  try {
    const res = await homePool.query('SELECT id, title, image_url, link_url, position FROM banners WHERE is_active = true ORDER BY id DESC');
    return res.rows || [];
  } catch (_) {
    return [];
  }
}

async function getApprovedVendors() {
  try {
    const res = await homePool.query(`
      SELECT v.id, v.name, v.handle, v.logo, v.banner, v.description, v.address,
        (SELECT COUNT(*)::int FROM product p WHERE p.deleted_at IS NULL AND (p.metadata->>'vendor_id' = v.id OR LOWER(COALESCE(p.metadata->>'vendor','')) = LOWER(v.name))) AS product_count
      FROM marketplace_vendors v
      WHERE v.deleted_at IS NULL AND v.status = 'approved' AND v.id <> 'vendor_meocung_official'
      ORDER BY v.created_at ASC
      LIMIT 12
    `);
    return res.rows || [];
  } catch (_) {
    return [];
  }
}

async function getSellerProductsDirect(): Promise<Product[]> {
  try {
    const res = await homePool.query(`
      SELECT id, title as name, handle as slug, thumbnail as image, description, metadata, created_at
      FROM product
      WHERE deleted_at IS NULL
        AND COALESCE(status, 'published') = 'published'
        AND COALESCE(metadata->>'vendor_id', '') <> ''
        AND metadata->>'vendor_id' <> 'vendor_meocung_official'
      ORDER BY created_at DESC
      LIMIT 60
    `);
    const catNames: Record<string, string> = {
      'thuc-an-hat': 'Thức ăn hạt',
      'pate-cho-meo': 'Pate cho mèo',
      'cat-ve-sinh': 'Cát vệ sinh',
      'phu-kien': 'Phụ kiện & Đồ chơi',
    };
    const inferCategorySlug = (title: string, rawCat?: string) => {
      const t = title.toLowerCase();
      if (rawCat && rawCat !== 'thuc-an-hat') return rawCat;
      if (/pate|súp thưởng|sup thuong|churu|nekko|snappy tom|sheba/.test(t)) return 'pate-cho-meo';
      if (/cát\b|cat ve sinh|tofu|bentonite|đậu nành|dau nanh/.test(t)) return 'cat-ve-sinh';
      if (/áo\b|balo|nhà cây|cat tree|bàn cào|cần câu|đồ chơi|nệm|bát ăn|vòng cổ|máy lọc|nhà vệ sinh|chuồng|lược|kìm|yếm|dây dắt|túi vận chuyển/.test(t)) return 'phu-kien';
      return rawCat || 'thuc-an-hat';
    };
    return (res.rows || []).map((p: any, idx: number) => {
      const meta = p.metadata || {};
      const price = Number(meta.price ?? 150000);
      const catSlug = inferCategorySlug(String(p.name || ''), meta.category);
      return {
        id: String(p.id),
        name: String(p.name || 'Sản phẩm'),
        slug: String(p.slug || `san-pham-${p.id}`),
        price,
        originalPrice: Number(meta.originalPrice ?? Math.round(price * 1.15)),
        inventory: Number(meta.inventory ?? 50),
        weight: String(meta.weight || '1kg'),
        vendorName: String(meta.vendor || 'Gian hàng đối tác'),
        vendor: String(meta.vendor || 'Gian hàng đối tác'),
        vendor_id: String(meta.vendor_id || ''),
        image: String(p.image || 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=800'),
        categorySlug: catSlug,
        categoryName: catNames[catSlug] || String(meta.categoryName || meta.category_name || 'Thức ăn hạt'),
        rating: 5.0,
        soldCount: 50 + idx * 5,
        inStock: Number(meta.inventory ?? 50) > 0,
        description: String(p.description || ''),
      } as Product;
    });
  } catch (_) {
    return [];
  }
}

export default async function HomePage() {
  const [banners, neonPosts, products, homeCfg, liveBanners, approvedVendors] = await Promise.all([
    getPayloadBanners().catch(() => []),
    listNeonNewsPosts().then((list) => list.slice(0, 6)).catch(() => []),
    getSellerProductsDirect().catch(() => []),
    getHomeHeroConfig().catch(() => null),
    getLiveBanners().catch(() => []),
    getApprovedVendors().catch(() => []),
  ]);
  const posts = Array.isArray(neonPosts) && neonPosts.length > 0 ? neonPosts : await getPayloadPosts(6).catch(() => []);

  const initialBanner = {
    badge: homeCfg?.hero_badge || banners[0]?.badge || '🐾 Mèo Cưng Pet Shop TP.HCM',
    title: homeCfg?.hero_title || banners[0]?.title || 'Thức Ăn & Cẩm Nang Chăm Sóc Mèo Cưng Hoàn Hảo',
    subtitle:
      homeCfg?.hero_subtitle ||
      banners[0]?.subtitle ||
      'Cung cấp các dòng thức ăn hạt, pate thơm ngon, cát vệ sinh cao cấp và toàn bộ kiến thức nuôi dưỡng mèo chuẩn khoa học cho các "sen"!',
    buttonText: homeCfg?.hero_btn_text || banners[0]?.buttonText || 'Khám phá sản phẩm',
    buttonLink: homeCfg?.hero_btn_link || banners[0]?.buttonLink || '/products',
    hotline: homeCfg?.hotline || banners[0]?.hotline || '0382 542 737',
  };

  return (
    <HomePageClient
      initialHomeCfg={homeCfg}
      initialBanner={initialBanner}
      posts={posts}
      products={products}
      liveBanners={liveBanners}
      vendors={approvedVendors}
    />
  );
}
