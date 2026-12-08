import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Pool } from 'pg';
import ProductCard from '@/components/ProductCard';
import FollowShopButton from '@/components/FollowShopButton';
import ShopReviewsSection from '@/components/ShopReviewsSection';
import { Store, MapPin, Phone, Package } from 'lucide-react';

export const dynamic = 'force-dynamic';

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
});

export default async function VendorShopPage({ params }: { params: { handle: string } }) {
  const vRes = await pool.query(
    `SELECT * FROM marketplace_vendors WHERE deleted_at IS NULL AND (handle = $1 OR id = $1) LIMIT 1`,
    [params.handle]
  );
  const vendor = vRes.rows[0];
  if (!vendor) notFound();

  const pRes = await pool.query(
    `SELECT id, title as name, handle as slug, thumbnail as image, description, metadata
     FROM product
     WHERE deleted_at IS NULL
       AND COALESCE(status, 'published') = 'published'
       AND (metadata->>'vendor_id' = $1 OR LOWER(COALESCE(metadata->>'vendor','')) = LOWER($2))
     ORDER BY created_at DESC`,
    [vendor.id, vendor.name]
  );

  const products = pRes.rows.map((p: any, idx: number) => {
    const meta = p.metadata || {};
    const price = Number(meta.price ?? 150000);
    return {
      id: p.id,
      name: p.name,
      slug: p.slug || `san-pham-${p.id}`,
      price,
      originalPrice: Number(meta.originalPrice ?? Math.round(price * 1.15)),
      inventory: Number(meta.inventory ?? 100),
      weight: meta.weight || '1kg',
      vendor: vendor.name,
      vendor_id: vendor.id,
      image: p.image || 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=800',
      categorySlug: meta.category || 'thuc-an-hat',
      categoryName: meta.categoryName || 'Thức ăn hạt',
      rating: 5.0,
      soldCount: 30 + idx * 5,
      inStock: Number(meta.inventory ?? 100) > 0,
      description: p.description || '',
    };
  });

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="h-40 sm:h-56 bg-gradient-to-r from-[#ff7f5c] to-amber-500 relative">
          {vendor.banner && (
            <img src={vendor.banner} alt={vendor.name} className="w-full h-full object-cover opacity-85" />
          )}
        </div>
        <div className="px-6 sm:px-8 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 relative z-10">
          <div className="flex items-end gap-4">
            <img
              src={vendor.logo || 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=200'}
              alt={vendor.name}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-4 border-white shadow-md bg-white"
            />
            <div className="pt-10 sm:pt-0 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#ff7f5c] uppercase">
                <Store className="w-3.5 h-3.5" />
                <span>Gian hàng chính thức</span>
              </div>
              <h1 className="text-xl sm:text-3xl font-black text-gray-900">{vendor.name}</h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                {vendor.address && <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {vendor.address}</span>}
                {vendor.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {vendor.phone}</span>}
                <span className="inline-flex items-center gap-1 font-bold text-gray-700"><Package className="w-3.5 h-3.5 text-[#ff7f5c]" /> {products.length} sản phẩm</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <FollowShopButton vendorId={vendor.id} />
            <Link href="/kenh-nguoi-ban" className="px-4 py-2 rounded-full bg-orange-50 text-[#ff7f5c] text-xs font-bold border border-orange-200 hover:bg-orange-100 transition">
              🏪 Mở Shop trên Mèo Cưng
            </Link>
          </div>
        </div>
        {vendor.description && (
          <div className="px-6 sm:px-8 py-4 border-t border-gray-100 text-xs sm:text-sm text-gray-600 bg-gray-50/50">
            {vendor.description}
          </div>
        )}
      </div>

      <section className="space-y-4">
        <h2 className="text-lg sm:text-xl font-black text-gray-900">Sản Phẩm Của {vendor.name} ({products.length})</h2>
        {products.length === 0 ? (
          <div className="py-12 text-center bg-white rounded-2xl border border-dashed border-gray-200 text-sm text-gray-500">
            Gian hàng này đang cập nhật thêm sản phẩm mới.
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {products.map((product: any) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <ShopReviewsSection vendorId={vendor.id} vendorName={vendor.name} />
    </div>
  );
}
