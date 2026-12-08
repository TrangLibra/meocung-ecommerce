'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { PRODUCTS, type Product } from '@/lib/products';
import { useCart } from '@/context/CartContext';
import { getProductDiscount, useActiveVouchers } from '@/lib/useActiveVouchers';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard';
import ProductImageGallery from '@/components/ProductImageGallery';
import { ShoppingCart, Star, ShieldCheck, Truck, RotateCcw, Phone, Check, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

function getBaseProductName(name: string): string {
  return name
    .replace(/\s*\(\s*(?:Size\s+[A-Za-z0-9]+|\d+(?:\.\d+)?\s*(?:kg|g|l|ml)(?:\s*\([^)]+\))?|Lốc\s+\d+\s+gói|Thùng\s+\d+\s+lon)\s*\)\s*$/i, '')
    .trim()
    .toLowerCase();
}

function extractSizeLabel(name: string, weight?: string): string {
  const mSize = name.match(/\(\s*Size\s+([A-Za-z0-9]+)\s*\)/i);
  if (mSize) return `Size ${mSize[1].toUpperCase()}`;
  const mWeight = name.match(/\(\s*(\d+(?:\.\d+)?\s*(?:kg|g|l|ml)|Lốc\s+\d+\s+gói|Thùng\s+\d+\s+lon)\s*\)/i);
  if (mWeight) return mWeight[1];
  const w = (weight || '').trim();
  if (SIZE_ORDER.includes(w.toUpperCase())) return `Size ${w.toUpperCase()}`;
  return w || 'Tiêu chuẩn';
}

function mapNeonToProduct(found: any): Product & { vendor_id?: string; vendor?: string } {
  return {
    id: String(found.id),
    name: String(found.name || 'Sản phẩm Mèo Cưng'),
    categorySlug: String(found.category || 'thuc-an-hat'),
    categoryName: String(found.category_name || 'Sản phẩm Mèo Cưng'),
    price: Number(found.price) || 0,
    originalPrice: Number(found.price) || 0,
    weight: String(found.actual_weight || found.weight || '1kg'),
    image: String(found.image || 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=800&auto=format&fit=crop&q=80'),
    description: String(found.description || ''),
    rating: 5,
    reviews: 12,
    sold: 25,
    inStock: (Number(found.inventory) || 0) > 0,
    ...(Array.isArray(found.variants) ? { variants: found.variants } : {}),
    ...(Array.isArray(found.bulk_tiers) ? { bulk_tiers: found.bulk_tiers } : {}),
    ...(found.size_guide ? { size_guide: found.size_guide } : {}),
    tag: found.sku || undefined,
    vendor_id: found.vendor_id || found.metadata?.vendor_id || undefined,
    vendor: found.vendor || found.metadata?.vendor || undefined,
    specs: [
      `Mã SKU: ${found.sku || found.id}`,
      `Quy cách / Size: ${found.weight || 'Tiêu chuẩn'}`,
      `Tồn kho: ${found.inventory ?? 50} sản phẩm`,
    ],
  };
}

function extractWeightBadge(actualWeight?: string, weight?: string, description?: string): string {
  const aw = (actualWeight || '').trim();
  if (aw) return aw;
  const w = (weight || '').trim();
  if (w && !SIZE_ORDER.includes(w.toUpperCase()) && !/^size\s+/i.test(w)) {
    return w;
  }
  const desc = description || '';
  const m = desc.match(/(?:trên\s+\d+(?:\.\d+)?\s*(?:kg|g|l|ml)(?![a-zA-ZÀ-ỹ])|\d+(?:\.\d+)?\s*-\s*\d+(?:\.\d+)?\s*(?:kg|g|l|ml)(?![a-zA-ZÀ-ỹ])|\d+(?:\.\d+)?\s*(?:kg|g|l|ml)(?![a-zA-ZÀ-ỹ]))/i);
  return m ? m[0].trim() : '';
}

export default function ProductDetailPage() {
  const params = useParams();
  const idStr = String(params?.id || '');
  const staticProduct = PRODUCTS.find((p) => p.id === idStr) || null;
  const [product, setProduct] = useState<(Product & { vendor_id?: string; vendor?: string }) | null>(staticProduct);
  const [allProducts, setAllProducts] = useState<(Product & { vendor_id?: string; vendor?: string })[]>([]);
  const [sizeVariants, setSizeVariants] = useState<{ size: string; product: Product }[]>([]);
  const [loading, setLoading] = useState(!staticProduct);
  const { addToCart } = useCart();
  const vouchers = useActiveVouchers();
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [added, setAdded] = useState(false);
  const [reviewsList, setReviewsList] = useState<any[]>([]);
  const [reviewFilter, setReviewFilter] = useState<'all' | '5' | '4' | '3' | '2' | '1' | 'with_comment' | 'with_images'>('all');
  const shopScrollRef = useRef<HTMLDivElement | null>(null);
  const featuredScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/reviews?product_id=${encodeURIComponent(idStr)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data?.reviews)) {
          setReviewsList(data.reviews);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [idStr]);

  useEffect(() => {
    let active = true;
    if (staticProduct) {
      setProduct(staticProduct);
      setSizeVariants([]);
      setLoading(false);
    } else {
      setLoading(true);
    }
    fetch('/api/admin/products')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.products)
          ? data.products.filter((p: any) => !p.status || p.status === 'published')
          : [];
        setAllProducts(list.map(mapNeonToProduct));
        if (staticProduct) return;
        const found = list.find((p: any) => String(p.id) === idStr);
        if (found) {
          const mapped = mapNeonToProduct(found);
          setProduct(mapped);
          const baseName = getBaseProductName(mapped.name);
          const siblings = list
            .filter((item: any) => getBaseProductName(String(item.name || '')) === baseName)
            .map((item: any) => {
              const p = mapNeonToProduct(item);
              return { size: extractSizeLabel(p.name, p.weight), product: p };
            })
            .sort((a: { size: string }, b: { size: string }) => {
              const ia = SIZE_ORDER.indexOf(a.size);
              const ib = SIZE_ORDER.indexOf(b.size);
              return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
            });
          setSizeVariants(siblings.length > 1 ? siblings : []);
        } else {
          setProduct(null);
          setSizeVariants([]);
        }
      })
      .catch(() => {
        if (active) {
          setProduct(null);
          setSizeVariants([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [idStr, staticProduct]);

  if (loading) {
    return (
      <div className="py-20 text-center text-sm text-gray-500 font-medium">
        Đang tải thông tin sản phẩm...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="py-20 text-center space-y-4">
        <p className="text-lg font-bold text-gray-800">Không tìm thấy sản phẩm này</p>
        <Link href="/products" className="inline-block px-5 py-2.5 rounded-full bg-[#ff7f5c] text-white text-sm font-bold">
          Xem tất cả sản phẩm
        </Link>
      </div>
    );
  }

  const { finalPrice, originalPrice, discountPercent, voucherCode } = getProductDiscount(
    product,
    vouchers
  );

  const productVariants: any[] = Array.isArray((product as any).variants) ? (product as any).variants : [];
  const activeVariant =
    productVariants.find((v) => v.id === selectedVariantId) || productVariants[0] || null;
  const bulkTiers: any[] = Array.isArray((product as any).bulk_tiers) ? (product as any).bulk_tiers : [];
  const sizeGuide: any = (product as any).size_guide || null;

  const baseVariantPrice = activeVariant ? Number(activeVariant.price) || finalPrice : finalPrice;
  const nowMs = Date.now();
  const applicableTiers = bulkTiers
    .filter((t) => {
      const inVariant =
        !Array.isArray(t.applies_to_variants) ||
        t.applies_to_variants.length === 0 ||
        (activeVariant && t.applies_to_variants.includes(activeVariant.id));
      const startOk = !t.start_at || new Date(t.start_at).getTime() <= nowMs;
      const endOk = !t.end_at || new Date(t.end_at).getTime() >= nowMs;
      return inVariant && startOk && endOk;
    })
    .sort((a, b) => Number(a.min_qty) - Number(b.min_qty));

  const matchedTier = [...applicableTiers]
    .reverse()
    .find((t) => quantity >= Number(t.min_qty || 0)) || null;
  const bulkDiscountPerUnit = matchedTier ? Math.max(0, Number(matchedTier.discount_per_unit || 0)) : 0;
  const effectiveUnitPrice = Math.max(0, baseVariantPrice - bulkDiscountPerUnit);
  const totalBulkSavings = bulkDiscountPerUnit * quantity;

  const handleAddToCart = () => {
    const cartProduct: any = activeVariant
      ? {
          ...product,
          id: `${product.id}__${activeVariant.id}`,
          variantId: activeVariant.id,
          sku: activeVariant.sku,
          name: `${product.name} (${activeVariant.title})`,
          weight: activeVariant.unit_label || activeVariant.title,
          price: effectiveUnitPrice,
          originalPrice: baseVariantPrice,
        }
      : { ...product, price: effectiveUnitPrice };
    addToCart(cartProduct, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const related = PRODUCTS.filter((p) => p.categorySlug === product.categorySlug && p.id !== product.id).slice(0, 3);

  return (
    <div className="space-y-10">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link href="/" className="hover:text-[#ff7f5c]">Trang chủ</Link>
        <span>/</span>
        <Link href="/products" className="hover:text-[#ff7f5c]">Sản phẩm</Link>
        <span>/</span>
        <Link href={`/collections/${product.categorySlug}`} className="hover:text-[#ff7f5c]">{product.categoryName}</Link>
        <span>/</span>
        <span className="text-gray-900 font-bold truncate max-w-xs">{product.name}</span>
      </div>

      {/* Product Main Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 bg-white p-6 sm:p-10 rounded-3xl border border-gray-200">
        {/* Left: Auto-playing Multi-Image Gallery */}
        <ProductImageGallery
          primaryImage={product.image}
          images={(product as any).images}
          alt={product.name}
        />

        {/* Right: Info */}
        <div className="space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            <span className="px-3 py-1 rounded-full bg-orange-50 text-[#ff7f5c] text-xs font-bold border border-orange-200">
              {product.categoryName}
            </span>

            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-snug">
              {product.name}
            </h1>

            {/* Rating */}
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <div className="flex items-center gap-1 text-amber-500 font-bold">
                <Star className="w-4 h-4 fill-amber-500" />
                <span>{product.rating}</span>
              </div>
              <span>•</span>
              <span>Đã bán {product.soldCount} lượt</span>
              <span>•</span>
              <span className="text-emerald-600 font-semibold">Còn hàng</span>
            </div>

            {/* Price */}
            <div className="p-4 rounded-2xl bg-orange-50/60 border border-orange-100 flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-black text-[#ff7f5c]">
                {finalPrice.toLocaleString('vi-VN')}₫
              </span>
              {originalPrice && (
                <>
                  <span className="text-sm text-gray-400 line-through">
                    {originalPrice.toLocaleString('vi-VN')}₫
                  </span>
                  <span className="bg-red-500 text-white text-xs font-black px-2.5 py-0.5 rounded-full">
                    -{discountPercent}%{voucherCode ? ` (${voucherCode})` : ''}
                  </span>
                </>
              )}
            </div>

            {sizeVariants.length > 1 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                  {['thuc-an-hat', 'pate-cho-meo', 'cat-ve-sinh'].includes(product.categorySlug)
                    ? 'Chọn khối lượng / quy cách:'
                    : 'Chọn phân loại / Size:'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {sizeVariants.map((v) => {
                    const isSelected = v.product.id === product.id;
                    const weightBadge = extractWeightBadge((v.product as any).actual_weight, v.product.weight, v.product.description);
                    return (
                      <button
                        key={v.product.id}
                        type="button"
                        onClick={() => setProduct(v.product)}
                        className={`px-4 py-2 rounded-xl text-xs font-extrabold border-2 transition-all ${
                          isSelected
                            ? 'bg-[#ff7f5c] text-white border-[#ff7f5c] shadow-sm'
                            : 'bg-white text-gray-700 border-gray-200 hover:border-[#ff7f5c]'
                        }`}
                      >
                        {v.size}{weightBadge && weightBadge.toLowerCase() !== v.size.toLowerCase() ? ` • ${weightBadge}` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                    Khối lượng / Quy cách:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#ff7f5c] text-white border-2 border-[#ff7f5c] shadow-sm inline-flex items-center gap-1.5">
                      <span>⚖️</span>
                      <span>{extractWeightBadge((product as any).actual_weight, product.weight, product.description) || product.weight || 'Tiêu chuẩn'}</span>
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                    <span className="text-gray-400 block text-[11px]">Thương hiệu</span>
                    <span className="font-bold text-gray-800">Mèo Cưng Official</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                    <span className="text-gray-400 block text-[11px]">Tình trạng kho</span>
                    <span className="font-bold text-emerald-600">Sẵn hàng • Giao ngay</span>
                  </div>
                </div>
              </div>
            )}

            {productVariants.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                    Chọn phân loại / Quy cách:
                  </p>
                  {sizeGuide && (
                    <button
                      type="button"
                      onClick={() => setShowSizeGuide(true)}
                      className="text-xs font-bold text-[#ff7f5c] hover:underline flex items-center gap-1"
                    >
                      📏 Hướng dẫn chọn size
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {productVariants.map((v) => {
                    const isSel = activeVariant?.id === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border-2 transition cursor-pointer ${
                          isSel
                            ? 'bg-[#ff7f5c] text-white border-[#ff7f5c] shadow-sm'
                            : 'bg-white text-gray-700 border-gray-200 hover:border-[#ff7f5c]'
                        }`}
                      >
                        <div>{v.title}</div>
                        <div className={`text-[10px] font-medium ${isSel ? 'text-orange-100' : 'text-gray-400'}`}>
                          {Number(v.price).toLocaleString('vi-VN')}đ • Kho: {v.stock}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {activeVariant && (
                  <div className="text-xs text-gray-600 bg-orange-50/70 border border-orange-100 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>Đơn vị bán:</strong> {activeVariant.unit_label} • <strong>SKU:</strong> {activeVariant.sku}
                    </span>
                    <span className="font-black text-[#ff7f5c] text-sm">
                      {effectiveUnitPrice.toLocaleString('vi-VN')}đ / đơn vị
                    </span>
                  </div>
                )}
              </div>
            )}

            {applicableTiers.length > 0 && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2">
                <div className="text-xs font-black text-emerald-800 uppercase tracking-wide">
                  🎁 Ưu đãi mua nhiều (tự động áp dụng khi thanh toán)
                </div>
                <div className="space-y-1.5">
                  {applicableTiers.map((t, i) => {
                    const isActive = matchedTier === t;
                    const tierUnitPrice = Math.max(0, baseVariantPrice - Number(t.discount_per_unit || 0));
                    return (
                      <div
                        key={i}
                        className={`text-xs px-2.5 py-1.5 rounded-lg flex items-center justify-between ${
                          isActive ? 'bg-emerald-600 text-white font-bold' : 'bg-white text-emerald-900 border border-emerald-100'
                        }`}
                      >
                        <span>{t.label}</span>
                        <span className="font-black">{tierUnitPrice.toLocaleString('vi-VN')}đ/đv</span>
                      </div>
                    );
                  })}
                </div>
                {totalBulkSavings > 0 && (
                  <div className="text-xs font-bold text-emerald-700 pt-1">
                    ✅ Với số lượng {quantity}, bạn tiết kiệm được {totalBulkSavings.toLocaleString('vi-VN')}đ (Tổng tạm tính: {(effectiveUnitPrice * quantity).toLocaleString('vi-VN')}đ)
                  </div>
                )}
              </div>
            )}

            {showSizeGuide && sizeGuide && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 text-gray-900 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between border-b pb-3">
                    <h3 className="text-lg font-black">📏 {sizeGuide.title || 'Hướng dẫn chọn size'}</h3>
                    <button type="button" onClick={() => setShowSizeGuide(false)} className="text-gray-400 hover:text-gray-800 text-lg font-bold">✕</button>
                  </div>
                  <div className="space-y-2 text-xs text-gray-700">
                    <p className="font-bold text-gray-900">Cách đo số đo cho mèo (đơn vị: cm):</p>
                    <ul className="list-disc pl-5 space-y-1">
                      {(sizeGuide.how_to_measure || []).map((m: any, idx: number) => (
                        <li key={idx}><strong>{m.part}:</strong> {m.guide}</li>
                      ))}
                    </ul>
                    {sizeGuide.between_sizes_tip && (
                      <p className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                        💡 {sizeGuide.between_sizes_tip}
                      </p>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border border-gray-200 rounded-xl overflow-hidden">
                      <thead className="bg-orange-50 text-gray-800">
                        <tr>
                          <th className="p-2 text-left border-b">Size</th>
                          <th className="p-2 text-left border-b">Vòng cổ</th>
                          <th className="p-2 text-left border-b">Vòng ngực</th>
                          <th className="p-2 text-left border-b">Dài lưng</th>
                          <th className="p-2 text-left border-b">Cân nặng tham khảo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(sizeGuide.rows || []).map((r: any) => (
                          <tr key={r.size} className="border-b last:border-0">
                            <td className="p-2 font-black text-[#ff7f5c]">{r.size}</td>
                            <td className="p-2">{r.neck_cm}</td>
                            <td className="p-2 font-bold">{r.chest_cm}</td>
                            <td className="p-2">{r.back_cm}</td>
                            <td className="p-2">{r.weight_kg}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {sizeGuide.disclaimer && (
                    <p className="text-[11px] text-gray-500 italic">{sizeGuide.disclaimer}</p>
                  )}
                </div>
              </div>
            )}

            {product.weight && (
              <div className="text-xs text-gray-500">
                <strong>Quy cách đóng gói:</strong> {product.weight}
              </div>
            )}
          </div>

          {/* Quantity & Buy Buttons */}
          <div className="space-y-4 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-4">
              <span className="text-xs font-bold text-gray-700">Số lượng:</span>
              <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-gray-50">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-1.5 hover:bg-gray-200 font-bold text-gray-600"
                >
                  -
                </button>
                <span className="px-4 py-1.5 font-bold text-sm bg-white">{quantity}</span>
                <button
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-3 py-1.5 hover:bg-gray-200 font-bold text-gray-600"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleAddToCart}
                className="flex-1 py-3.5 px-6 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-md shadow-orange-200 cursor-pointer"
              >
                {added ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Đã thêm vào giỏ hàng!</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="w-4 h-4" />
                    <span>Thêm vào giỏ hàng</span>
                  </>
                )}
              </button>

              <Link
                href="/cart"
                onClick={() => addToCart(product, quantity)}
                className="py-3.5 px-6 rounded-full bg-gray-900 hover:bg-black text-white font-bold text-sm flex items-center justify-center gap-2 transition"
              >
                <span>Mua ngay</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Guarantee badges */}
            <div className="grid grid-cols-3 gap-2 pt-2 text-[11px] text-gray-500 text-center">
              <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-gray-50">
                <Truck className="w-4 h-4 text-[#ff7f5c]" />
                <span>Giao 2H TP.HCM</span>
              </div>
              <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-gray-50">
                <ShieldCheck className="w-4 h-4 text-[#ff7f5c]" />
                <span>100% Chính hãng</span>
              </div>
              <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-gray-50">
                <RotateCcw className="w-4 h-4 text-[#ff7f5c]" />
                <span>Đổi trả 7 ngày</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 1. Ngay dưới sản phẩm: Khung Shop + Sản phẩm khác của Shop (dạng thẻ nhỏ gọn kiểu Shopee) */}
      {(() => {
        const pool = allProducts.length > 0 ? allProducts : PRODUCTS;
        const curVendorId = (product as any).vendor_id || '';
        const curVendorName = ((product as any).vendor || '').toLowerCase();

        const sameShopProducts = pool.filter((p: any) => {
          if (p.id === product.id) return false;
          if (curVendorId && p.vendor_id) return p.vendor_id === curVendorId;
          if (curVendorName && p.vendor) return p.vendor.toLowerCase() === curVendorName;
          return false;
        });

        const otherShopSameCat = pool.filter((p: any) => {
          if (p.id === product.id) return false;
          const isSameShop =
            (curVendorId && p.vendor_id === curVendorId) ||
            (curVendorName && (p.vendor || '').toLowerCase() === curVendorName);
          return !isSameShop && p.categorySlug === product.categorySlug;
        });

        const otherShopFallback = pool.filter((p: any) => {
          if (p.id === product.id) return false;
          const isSameShop =
            (curVendorId && p.vendor_id === curVendorId) ||
            (curVendorName && (p.vendor || '').toLowerCase() === curVendorName);
          return !isSameShop && p.categorySlug !== product.categorySlug;
        });

        const similarOtherShopProducts = [...otherShopSameCat, ...otherShopFallback].slice(0, 12);

        return (
          <>
            {/* Khung Shop + Sản phẩm nhỏ của Shop */}
            <section className="bg-white p-5 sm:p-6 rounded-3xl border border-gray-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-orange-100 text-[#ff7f5c] flex items-center justify-center text-xl font-black border border-orange-200">
                    🏬
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-black text-gray-900">
                      {(product as any).vendor || 'Mèo Cưng Official'}
                    </p>
                    <p className="text-[11px] text-emerald-600 font-semibold">
                      ✓ Gian hàng chính hãng trên sàn Mèo Cưng
                    </p>
                  </div>
                </div>
                <Link
                  href={curVendorId ? `/shop/${curVendorId}` : '/shop'}
                  className="px-4 py-2 rounded-full border border-[#ff7f5c] text-[#ff7f5c] hover:bg-orange-50 text-xs font-bold transition"
                >
                  Xem Gian Hàng →
                </Link>
              </div>

              {sameShopProducts.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs sm:text-sm font-bold text-gray-700 uppercase tracking-wide">
                      Sản phẩm khác của Shop
                    </h3>
                    <Link
                      href={curVendorId ? `/shop/${curVendorId}` : '/shop'}
                      className="text-xs font-bold text-[#ff7f5c] hover:underline"
                    >
                      Xem tất cả →
                    </Link>
                  </div>
                  <div className="relative group">
                    <button
                      type="button"
                      aria-label="Sản phẩm shop trước"
                      onClick={() => shopScrollRef.current?.scrollBy({ left: -260, behavior: 'smooth' })}
                      className="absolute -left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-[#ff7f5c] text-[#ff7f5c] hover:bg-orange-50 shadow-md flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                    </button>

                    <div
                      ref={shopScrollRef}
                      className="flex gap-3 overflow-x-auto scroll-smooth pb-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {sameShopProducts.slice(0, 12).map((item) => (
                        <Link
                          key={item.id}
                          href={`/products/${item.id}`}
                          className="w-[145px] sm:w-[165px] shrink-0 rounded-2xl border border-gray-100 hover:border-[#ff7f5c] bg-gray-50/40 hover:bg-white p-2 transition group/card"
                        >
                          <div className="aspect-square rounded-xl overflow-hidden bg-white border border-gray-100 mb-2">
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover group-hover/card:scale-105 transition-transform"
                            />
                          </div>
                          <p className="text-xs font-semibold text-gray-800 line-clamp-2 leading-snug min-h-[2.25rem]">
                            {item.name}
                          </p>
                          <p className="text-xs font-black text-[#ff7f5c] mt-1">
                            {item.price.toLocaleString('vi-VN')}₫
                          </p>
                        </Link>
                      ))}
                    </div>

                    <button
                      type="button"
                      aria-label="Sản phẩm shop tiếp theo"
                      onClick={() => shopScrollRef.current?.scrollBy({ left: 260, behavior: 'smooth' })}
                      className="absolute -right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-[#ff7f5c] text-[#ff7f5c] hover:bg-orange-50 shadow-md flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* 2. Thông Tin & Mô Tả Chi Tiết Sản Phẩm */}
            <section className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 space-y-6">
              <h2 className="text-lg sm:text-xl font-black text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                <span>📋</span>
                <span>Thông Tin &amp; Mô Tả Chi Tiết Sản Phẩm</span>
              </h2>

              <div className="rounded-2xl border border-gray-100 overflow-hidden text-xs sm:text-sm">
                <div className="bg-gray-50 px-4 py-2.5 font-bold text-gray-800 border-b border-gray-100">
                  Thông số sản phẩm
                </div>
                <div className="divide-y divide-gray-100">
                  <div className="grid grid-cols-3 px-4 py-2.5">
                    <span className="text-gray-500 font-medium">Tên sản phẩm</span>
                    <span className="col-span-2 font-semibold text-gray-900">{product.name}</span>
                  </div>
                  <div className="grid grid-cols-3 px-4 py-2.5 bg-gray-50/40">
                    <span className="text-gray-500 font-medium">Gian hàng phân phối</span>
                    <span className="col-span-2 font-semibold text-[#ff7f5c]">
                      {curVendorId ? (
                        <Link href={`/shop/${curVendorId}`} className="hover:underline">
                          🏬 {(product as any).vendor || 'Gian hàng đối tác'}
                        </Link>
                      ) : (
                        <span>🏬 {(product as any).vendor || 'Mèo Cưng Official'}</span>
                      )}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 px-4 py-2.5">
                    <span className="text-gray-500 font-medium">Danh mục</span>
                    <span className="col-span-2 text-gray-800">{product.categoryName}</span>
                  </div>
                  <div className="grid grid-cols-3 px-4 py-2.5 bg-gray-50/40">
                    <span className="text-gray-500 font-medium">Mã sản phẩm (SKU)</span>
                    <span className="col-span-2 font-mono text-gray-700">{product.tag || product.id}</span>
                  </div>
                  <div className="grid grid-cols-3 px-4 py-2.5">
                    <span className="text-gray-500 font-medium">Quy cách / Trọng lượng</span>
                    <span className="col-span-2 text-gray-800">{product.weight || 'Tiêu chuẩn'}</span>
                  </div>
                  <div className="grid grid-cols-3 px-4 py-2.5 bg-gray-50/40">
                    <span className="text-gray-500 font-medium">Tình trạng kho</span>
                    <span className={`col-span-2 font-bold ${product.inStock ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {product.inStock ? '✓ Còn hàng (Sẵn sàng giao ngay)' : '✕ Tạm hết hàng'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 px-4 py-2.5">
                    <span className="text-gray-500 font-medium">Chính sách bảo đảm</span>
                    <span className="col-span-2 text-gray-800">100% Chính hãng • Đổi trả miễn phí trong 7 ngày nếu lỗi NSX</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm sm:text-base font-bold text-gray-900">📝 Mô tả chi tiết</h3>
                <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {product.description || `Sản phẩm ${product.name} chính hãng được phân phối trên sàn Mèo Cưng Pet Shop, đảm bảo nguồn gốc rõ ràng và an toàn cho thú cưng của bạn.`}
                </div>
                {Array.isArray(product.specs) && product.specs.length > 0 && (
                  <ul className="list-disc list-inside text-xs sm:text-sm text-gray-600 space-y-1 pt-1">
                    {product.specs.map((spec, idx) => (
                      <li key={idx}>{spec}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-gray-100 text-xs text-gray-600">
                <div className="p-3.5 rounded-2xl bg-orange-50/60 border border-orange-100 space-y-1">
                  <span className="font-bold text-gray-900 block">📦 Lưu ý sử dụng &amp; bảo quản</span>
                  <p>Bảo quản nơi khô ráo, thoáng mát, tránh ánh nắng trực tiếp. Đóng kín bao bì sau khi mở để giữ hương vị và chất lượng tốt nhất cho mèo cưng.</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100 space-y-1">
                  <span className="font-bold text-gray-900 block">🚚 Giao hàng &amp; Kiểm tra</span>
                  <p>Hỗ trợ giao hỏa tốc 2H tại TP.HCM. Khách hàng được kiểm tra ngoại quan sản phẩm trước khi thanh toán và hỗ trợ đổi trả trong 7 ngày.</p>
                </div>
              </div>
            </section>

            {/* 3. Đánh Giá Sản Phẩm (Phân loại sao & bộ lọc chuẩn Shopee) */}
            {(() => {
              const totalRev = reviewsList.length;
              const avgRating =
                totalRev > 0
                  ? (reviewsList.reduce((acc, r) => acc + Number(r.rating || 5), 0) / totalRev).toFixed(1)
                  : Number(product.rating || 5).toFixed(1);
              const countByStar = (star: number) => reviewsList.filter((r) => Number(r.rating) === star).length;
              const withCommentCount = reviewsList.filter((r) => String(r.comment || '').trim().length > 0).length;
              const withImagesCount = reviewsList.filter((r) => Array.isArray(r.images) && r.images.length > 0).length;

              const filteredReviews = reviewsList.filter((r) => {
                if (reviewFilter === 'all') return true;
                if (reviewFilter === 'with_comment') return String(r.comment || '').trim().length > 0;
                if (reviewFilter === 'with_images') return Array.isArray(r.images) && r.images.length > 0;
                return Number(r.rating) === Number(reviewFilter);
              });

              const filterButtons: { key: typeof reviewFilter; label: string }[] = [
                { key: 'all', label: `Tất Cả (${totalRev})` },
                { key: '5', label: `5 Sao (${countByStar(5)})` },
                { key: '4', label: `4 Sao (${countByStar(4)})` },
                { key: '3', label: `3 Sao (${countByStar(3)})` },
                { key: '2', label: `2 Sao (${countByStar(2)})` },
                { key: '1', label: `1 Sao (${countByStar(1)})` },
                { key: 'with_comment', label: `Có Bình Luận (${withCommentCount})` },
                { key: 'with_images', label: `Có Hình Ảnh (${withImagesCount})` },
              ];

              return (
                <section className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                    <h2 className="text-lg sm:text-xl font-black text-gray-900 flex items-center gap-2">
                      <span>⭐</span>
                      <span>Đánh Giá Sản Phẩm</span>
                    </h2>
                    <Link href="/orders" className="text-xs font-bold text-[#ff7f5c] hover:underline">
                      Vào Đơn hàng của tôi để đánh giá →
                    </Link>
                  </div>

                  {/* Khung tổng quan điểm sao + bộ lọc kiểu Shopee */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#fff8f5] border border-orange-100 flex flex-col md:flex-row md:items-center gap-5">
                    <div className="shrink-0 text-center md:text-left md:pr-6 md:border-r border-orange-200/70">
                      <div className="text-3xl font-black text-[#ff7f5c]">
                        {avgRating} <span className="text-base font-bold text-gray-500">/ 5</span>
                      </div>
                      <div className="flex items-center justify-center md:justify-start gap-0.5 text-amber-400 mt-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className="w-4 h-4 fill-amber-400" />
                        ))}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">{totalRev} lượt đánh giá</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {filterButtons.map((btn) => (
                        <button
                          key={btn.key}
                          type="button"
                          onClick={() => setReviewFilter(btn.key)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            reviewFilter === btn.key
                              ? 'bg-[#ff7f5c] text-white border-[#ff7f5c] shadow-xs'
                              : 'bg-white text-gray-700 border-gray-200 hover:border-[#ff7f5c] hover:text-[#ff7f5c]'
                          }`}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs text-gray-600 flex items-center justify-between gap-2">
                    <span>🛡️ Chỉ khách hàng đã mua và nhận hàng thành công mới có thể đánh giá sản phẩm này.</span>
                  </div>

                  {filteredReviews.length === 0 ? (
                    <div className="py-8 text-center text-xs sm:text-sm text-gray-400">
                      Chưa có đánh giá nào phù hợp với bộ lọc hiện tại.
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {filteredReviews.map((rev, idx) => (
                        <div key={rev.id || idx} className="py-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-orange-100 text-[#ff7f5c] font-bold text-xs flex items-center justify-center uppercase">
                                {String(rev.reviewer_name || 'K').charAt(0)}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-gray-900">
                                    {rev.reviewer_name || 'Khách hàng'}
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                                    ✓ Đã mua hàng
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 text-amber-400 mt-0.5">
                                  {Array.from({ length: Number(rev.rating || 5) }).map((_, sIdx) => (
                                    <Star key={sIdx} className="w-3.5 h-3.5 fill-amber-400" />
                                  ))}
                                </div>
                              </div>
                            </div>
                            {rev.created_at && (
                              <span className="text-[11px] text-gray-400">
                                {new Date(rev.created_at).toLocaleDateString('vi-VN')}
                              </span>
                            )}
                          </div>

                          {rev.comment && (
                            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed pl-10">
                              {rev.comment}
                            </p>
                          )}

                          {Array.isArray(rev.images) && rev.images.length > 0 && (
                            <div className="flex flex-wrap gap-2 pl-10">
                              {rev.images.map((imgUrl: string, iIdx: number) => (
                                <img
                                  key={iIdx}
                                  src={imgUrl}
                                  alt="Ảnh đánh giá"
                                  className="w-16 h-16 rounded-xl object-cover border border-gray-200"
                                />
                              ))}
                            </div>
                          )}

                          {rev.reply && (
                            <div className="ml-10 p-3 rounded-xl bg-orange-50/70 border border-orange-100 text-xs text-gray-700 space-y-1">
                              <span className="font-bold text-[#ff7f5c] block">🏬 Phản hồi từ Shop:</span>
                              <p>{rev.reply}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })()}

            {/* 4. Dưới cùng: Sản Phẩm Tương Tự Từ Các Shop Khác */}
            {similarOtherShopProducts.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg sm:text-xl font-black text-gray-900 flex items-center gap-2">
                    <span>✨</span>
                    <span>Sản Phẩm Tương Tự Từ Các Shop Khác</span>
                  </h2>
                  <Link href="/products" className="text-xs font-bold text-[#ff7f5c] hover:underline">
                    Xem tất cả →
                  </Link>
                </div>
                <div className="relative group">
                  <button
                    type="button"
                    aria-label="Sản phẩm trước"
                    onClick={() => featuredScrollRef.current?.scrollBy({ left: -320, behavior: 'smooth' })}
                    className="absolute -left-3 sm:-left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border-2 border-[#ff7f5c] text-[#ff7f5c] hover:bg-orange-50 shadow-lg flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
                  </button>

                  <div
                    ref={featuredScrollRef}
                    className="flex gap-4 sm:gap-5 overflow-x-auto scroll-smooth pb-2 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  >
                    {similarOtherShopProducts.map((item) => (
                      <div key={item.id} className="w-[220px] sm:w-[250px] shrink-0">
                        <ProductCard product={item} />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    aria-label="Sản phẩm tiếp theo"
                    onClick={() => featuredScrollRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}
                    className="absolute -right-3 sm:-right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border-2 border-[#ff7f5c] text-[#ff7f5c] hover:bg-orange-50 shadow-lg flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>
              </section>
            )}
          </>
        );
      })()}
    </div>
  );
}
