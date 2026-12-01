import React from 'react';
import { Pool } from 'pg';
import NewsPageClient from '@/components/NewsPageClient';

export const dynamic = 'force-dynamic';

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
});

async function getLivePosts() {
  try {
    const res = await pool.query(
      'SELECT id, title, slug, category, published_at as "publishedAt", summary, cover_image as "coverImage", status FROM posts ORDER BY id DESC LIMIT 150'
    );
    if (res.rows && res.rows.length > 0) return res.rows;
  } catch (e) {
    console.error('Error fetching live posts in tin-tuc page:', e);
  }
  return [];
}

async function getNewsPageConfig() {
  try {
    const res = await pool.query('SELECT pages_config FROM site_settings ORDER BY id ASC LIMIT 1');
    const news = res.rows[0]?.pages_config?.news_page;
    if (news) return news;
  } catch (_) {}
  return {
    badge_text: 'PayloadCMS 3.0 Headless CMS',
    title: 'Cáº©m Nang ChÄƒm SÃ³c MÃ¨o & Tin Tá»©c Má»›i',
    subtitle: 'Tá»•ng há»£p 100+ kiáº¿n thá»©c dinh dÆ°á»¡ng, cÃ¡ch phÃ²ng bá»‡nh vÃ  cáº©m nang nuÃ´i dÆ°á»¡ng thÃº cÆ°ng chuáº©n khoa há»c tá»« PayloadCMS',
    read_more_text: 'Äá»c tiáº¿p',
    show_banner: true,
    columns_count: 4,
  };
}

export default async function NewsPage() {
  const [posts, newsCfg] = await Promise.all([getLivePosts(), getNewsPageConfig()]);
  return <NewsPageClient posts={posts} initialNewsCfg={newsCfg} />;
}
