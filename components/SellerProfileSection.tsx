'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Store, ExternalLink, Package, FileText, Settings } from 'lucide-react';

interface SellerProfileSectionProps {
  email: string;
}

export default function SellerProfileSection({ email }: SellerProfileSectionProps) {
  const [vendor, setVendor] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [tab, setTab] = useState<'products' | 'posts'>('products');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!email) return;
    let active = true;
    fetch(`/api/marketplace/vendors?owner_email=${encodeURIComponent(email)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (!active) return;
        const v = data?.vendor || null;
        setVendor(v);
        if (v) {
          const [pRes, postRes] = await Promise.all([
            fetch('/api/admin/products', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
            fetch('/api/admin/posts', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
          ]);
          if (!active) return;
          const allProds = Array.isArray(pRes?.products) ? pRes.products : [];
          setProducts(
            allProds.filter(
              (p: any) =>
                p.vendor_id === v.id ||
                String(p.vendor || '').toLowerCase() === String(v.name || '').toLowerCase()
            )
          );
          const allPosts = Array.isArray(postRes?.posts)
            ? postRes.posts
            : Array.isArray(postRes?.docs)
            ? postRes.docs
            : [];
          setPosts(
            allPosts.filter(
              (post: any) =>
                post.vendor_id === v.id ||
                String(post.submitted_by || '').toLowerCase() === email.toLowerCase() ||
                String(post.title || '').toLowerCase().includes(String(v.name || '').toLowerCase())
            )
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [email]);

  if (!loaded || !vendor) return null;

  return (
    <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm space-y-6">
      {/* Shop Preview Banner */}
      <div className="relative h-40 sm:h-48 bg-gradient-to-r from-orange-400 to-amber-500">
        {vendor.banner && (
          <img
            src={vendor.banner}
            alt={vendor.name}
            className="w-full h-full object-cover opacity-90"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={vendor.logo || 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=200'}
              alt={vendor.name}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-white shadow-md bg-white"
            />
            <div className="text-white">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-amber-300" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  Gian Hàng Của Tôi
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    vendor.status === 'approved'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-amber-500 text-white'
                  }`}
                >
                  {vendor.status === 'approved' ? 'Đang hoạt động' : 'Chờ duyệt'}
                </span>
              </div>
              <h2 className="text-xl font-black leading-tight">{vendor.name}</h2>
              <p className="text-xs text-white/80">
                {vendor.address || 'TP. Hồ Chí Minh'} • {products.length} sản phẩm • {posts.length} bài viết
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/shop/${vendor.handle}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-gray-900 font-bold text-xs hover:bg-orange-50 transition shadow"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#ff7f5c]" />
              <span>Xem trang Shop trên web</span>
            </Link>
            <Link
              href="/kenh-nguoi-ban"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#ff7f5c] text-white font-bold text-xs hover:bg-[#f0643d] transition shadow"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Quản trị Kênh Người Bán</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 pb-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              tab === 'products'
                ? 'bg-[#ff7f5c] text-white shadow-sm'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Sản phẩm của Shop ({products.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('posts')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              tab === 'posts'
                ? 'bg-[#ff7f5c] text-white shadow-sm'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Bài viết của Shop ({posts.length})</span>
          </button>
        </div>

        {/* Tab: Products */}
        {tab === 'products' && (
          products.length === 0 ? (
            <p className="text-xs text-gray-500 py-6 text-center">Shop chưa có sản phẩm nào.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {products.slice(0, 15).map((p: any) => (
                <Link
                  key={p.id}
                  href={`/products/${p.id}`}
                  className="group rounded-2xl border border-gray-100 bg-gray-50/50 hover:bg-white hover:border-orange-200 hover:shadow-md transition overflow-hidden flex flex-col"
                >
                  <div className="aspect-square bg-gray-100 relative overflow-hidden">
                    <img
                      src={p.image || 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=400'}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition"
                    />
                    <span
                      className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        !p.status || p.status === 'published'
                          ? 'bg-emerald-500 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {!p.status || p.status === 'published' ? 'Đang bán' : 'Chờ duyệt'}
                    </span>
                  </div>
                  <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                    <p className="text-xs font-bold text-gray-900 line-clamp-2">{p.name}</p>
                    <p className="text-xs font-black text-[#ff7f5c]">
                      {Number(p.price || 0).toLocaleString('vi-VN')}đ
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )
        )}

        {/* Tab: Posts */}
        {tab === 'posts' && (
          posts.length === 0 ? (
            <p className="text-xs text-gray-500 py-6 text-center">Shop chưa có bài viết quảng bá nào.</p>
          ) : (
            <div className="space-y-3">
              {posts.slice(0, 15).map((post: any) => {
                const st = post.status || 'published';
                const badgeCls =
                  st === 'published'
                    ? 'bg-emerald-100 text-emerald-700'
                    : st === 'needs_revision'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-amber-100 text-amber-700';
                const badgeText =
                  st === 'published'
                    ? 'Đã xuất bản'
                    : st === 'needs_revision'
                    ? 'Cần chỉnh sửa'
                    : 'Chờ Admin duyệt';
                return (
                  <div
                    key={post.id || post.slug}
                    className="p-3.5 rounded-2xl border border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeCls}`}>
                          {badgeText}
                        </span>
                        <span className="text-xs font-bold text-gray-900">{post.title}</span>
                      </div>
                      {post.review_note && (
                        <p className="text-[11px] text-rose-600 font-medium">
                          💬 Phản hồi Admin: {post.review_note}
                        </p>
                      )}
                    </div>
                    {st === 'published' && post.slug && (
                      <Link
                        href={`/posts/${post.slug}`}
                        className="shrink-0 text-xs font-bold text-[#ff7f5c] hover:underline"
                      >
                        Xem bài viết →
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>
    </div>
  );
}
