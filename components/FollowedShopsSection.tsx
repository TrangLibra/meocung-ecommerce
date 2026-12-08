'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, Store, Users, Package, ExternalLink } from 'lucide-react';

export default function FollowedShopsSection() {
  const [shops, setShops] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);

  const loadShops = () => {
    fetch('/api/marketplace/follow?mine=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.shops)) setShops(data.shops);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  };

  useEffect(() => {
    loadShops();
  }, []);

  const handleUnfollow = async (vendorId: string) => {
    setShops((prev) => prev.filter((s) => s.id !== vendorId));
    await fetch('/api/marketplace/follow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendor_id: vendorId }),
    }).catch(() => {});
  };

  if (!loaded) return null;

  return (
    <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b border-gray-100 pb-3">
        <div className="flex items-center gap-2">
          <Heart className="w-5 h-5 text-[#ff7f5c] fill-[#ff7f5c]" />
          <h2 className="text-base sm:text-lg font-black text-gray-900">
            Gian Hàng Đang Theo Dõi ({shops.length})
          </h2>
        </div>
        <Link href="/products" className="text-xs font-bold text-[#ff7f5c] hover:underline">
          Khám phá thêm shop →
        </Link>
      </div>

      {shops.length === 0 ? (
        <div className="py-8 text-center space-y-2">
          <Store className="w-8 h-8 text-gray-300 mx-auto" />
          <p className="text-xs text-gray-500">
            Bạn chưa theo dõi gian hàng nào. Hãy bấm <strong>&ldquo;+ Theo dõi Shop&rdquo;</strong> tại trang gian hàng để nhận cập nhật sản phẩm mới nhất!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {shops.map((shop) => (
            <div
              key={shop.id}
              className="rounded-2xl border border-gray-100 bg-gray-50/60 hover:bg-white hover:border-orange-200 hover:shadow-sm transition p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={shop.logo || 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=200'}
                  alt={shop.name}
                  className="w-12 h-12 rounded-xl object-cover border border-gray-200 bg-white shrink-0"
                />
                <div className="min-w-0">
                  <Link
                    href={`/shop/${shop.handle}`}
                    className="text-sm font-black text-gray-900 hover:text-[#ff7f5c] truncate block"
                  >
                    {shop.name}
                  </Link>
                  <div className="flex items-center gap-3 text-[11px] text-gray-500 mt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#ff7f5c]" /> {shop.follower_count || 0} theo dõi
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Package className="w-3 h-3 text-[#ff7f5c]" /> {shop.product_count || 0} SP
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Link
                  href={`/shop/${shop.handle}`}
                  className="px-3 py-1.5 rounded-full bg-[#ff7f5c] text-white text-[11px] font-bold hover:bg-[#f0643d] inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Vào Shop</span>
                </Link>
                <button
                  type="button"
                  onClick={() => handleUnfollow(shop.id)}
                  className="px-2.5 py-1.5 rounded-full bg-white border border-gray-200 text-gray-500 hover:text-rose-600 hover:border-rose-200 text-[11px] font-bold cursor-pointer"
                  title="Bỏ theo dõi"
                >
                  Bỏ
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
