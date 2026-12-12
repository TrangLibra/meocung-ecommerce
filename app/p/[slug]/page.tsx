import React from 'react';
import { notFound } from 'next/navigation';
import { ensureCustomPagesTable, getPagesPool } from '@/app/api/pages/route';
import { listNeonProducts } from '@/lib/neon-products';
import { listNeonNewsPosts } from '@/lib/neon-posts';
import CustomPageBuilder, { CustomPageData } from '@/components/CustomPageBuilder';

export const dynamic = 'force-dynamic';

export default async function CustomDynamicPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams?: { edit?: string };
}) {
  const slug = decodeURIComponent(params.slug || '').trim().toLowerCase();
  await ensureCustomPagesTable();
  const pool = getPagesPool();
  const { rows } = await pool.query(
    `SELECT * FROM "custom_pages" WHERE LOWER("slug") = $1 LIMIT 1`,
    [slug]
  );

  if (!rows[0]) {
    notFound();
  }

  const row = rows[0];
  const initialPage: CustomPageData = {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    description: row.description ? String(row.description) : '',
    status: row.status === 'published' ? 'published' : 'draft',
    blocks: Array.isArray(row.blocks) ? row.blocks : [],
    theme: row.theme && typeof row.theme === 'object' ? row.theme : {},
  };

  const [neonProducts, neonPosts] = await Promise.all([
    listNeonProducts().catch(() => []),
    listNeonNewsPosts().catch(() => []),
  ]);

  const approvedProducts = (neonProducts || [])
    .filter((p: any) => !p.approval_status || p.approval_status === 'approved')
    .slice(0, 24) as any[];

  return (
    <CustomPageBuilder
      initialPage={initialPage}
      products={approvedProducts}
      posts={neonPosts || []}
      startInEdit={searchParams?.edit === '1'}
    />
  );
}
