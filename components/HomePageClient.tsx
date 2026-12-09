'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { CATEGORIES, Product } from '@/lib/products';
import FeaturedProductsSection from '@/components/FeaturedProductsSection';
import ProductCard from '@/components/ProductCard';
import InlineEditorOverlay from '@/components/InlineEditorOverlay';
import { Sparkles, ArrowRight, BookOpen, Calendar, ChevronRight } from 'lucide-react';

interface HomePageClientProps {
  initialHomeCfg: any;
  initialBanner: any;
  posts: any[];
  products: Product[];
  liveBanners: any[];
  vendors?: any[];
}

export default function HomePageClient({
  initialHomeCfg,
  initialBanner,
  posts,
  products,
  liveBanners,
  vendors = [],
}: HomePageClientProps) {
  const [homeCfg, setHomeCfg] = useState<any>(initialHomeCfg || {});
  const [hotline, setHotline] = useState<string>(initialBanner?.hotline || '0382 542 737');
  const [visualEditOn, setVisualEditOn] = useState<boolean>(false);
  const [policyEditMode, setPolicyEditMode] = useState<'content' | 'columns'>('content');
  const [draggedPolicyIdx, setDraggedPolicyIdx] = useState<number | null>(null);
  const [dragOverPolicyIdx, setDragOverPolicyIdx] = useState<number | null>(null);
  const [draggedSecId, setDraggedSecId] = useState<string | null>(null);
  const [dragOverSecId, setDragOverSecId] = useState<string | null>(null);
  const [requestEditSecId, setRequestEditSecId] = useState<string | null>(null);
  const [inlineSaveSignal, setInlineSaveSignal] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [historyStack, setHistoryStack] = useState<any[]>([]);
  const [draggedCatIdx, setDraggedCatIdx] = useState<number | null>(null);
  const [draggedBannerIdx, setDraggedBannerIdx] = useState<number | null>(null);
  const [dragOverBannerIdx, setDragOverBannerIdx] = useState<number | null>(null);
  const [draggedVendorIdx, setDraggedVendorIdx] = useState<number | null>(null);
  const [dragOverVendorIdx, setDragOverVendorIdx] = useState<number | null>(null);
  const [draggedProd, setDraggedProd] = useState<{ cat: string; idx: number } | null>(null);
  const [dragOverProd, setDragOverProd] = useState<{ cat: string; idx: number } | null>(null);
  const [draggedBlogIdx, setDraggedBlogIdx] = useState<number | null>(null);
  const [dragOverBlogIdx, setDragOverBlogIdx] = useState<number | null>(null);
  const [bannerSlide, setBannerSlide] = useState<number>(0);
  const [bannerPaused, setBannerPaused] = useState<boolean>(false);

  useEffect(() => {
    const mode = homeCfg?.theme_mode;
    if (typeof document !== 'undefined' && (mode === 'dark' || mode === 'light')) {
      document.documentElement.classList.toggle('dark-theme', mode === 'dark');
    }
  }, [homeCfg?.theme_mode]);

  useEffect(() => {
    const col = homeCfg?.accent_color || homeCfg?.primary_color;
    if (col && typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--primary', col);
      window.dispatchEvent(new CustomEvent('meocung-theme-change', { detail: { primary_color: col } }));
    }
  }, [homeCfg?.accent_color, homeCfg?.primary_color]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === 'MEOCUNG_LIVE_PREVIEW' && e.data.settings) {
        if (e.data.settings.pages_config?.home) {
          setHomeCfg(e.data.settings.pages_config.home);
        }
        if (e.data.settings.hotline) {
          setHotline(e.data.settings.hotline);
        }
      }
      if (e.data?.type === 'payload-live-preview' && e.data.data) {
        const d = e.data.data;
        setHomeCfg((prev: any) => ({
          ...prev,
          ...(d.primaryColor ? { hero_bg_color: d.primaryColor, primary_color: d.primaryColor } : {}),
          ...(d.heroBadge ? { hero_badge: d.heroBadge } : {}),
          ...(d.heroTitle ? { hero_title: d.heroTitle } : {}),
          ...(d.heroSubtitle !== undefined ? { hero_subtitle: d.heroSubtitle } : {}),
          ...(d.heroBtnText ? { hero_btn_text: d.heroBtnText } : {}),
          ...(d.heroBtnLink ? { hero_btn_link: d.heroBtnLink } : {}),
          ...(d.catTitle ? { categories_title: d.catTitle } : {}),
          ...(d.catSubtitle ? { categories_subtitle: d.catSubtitle } : {}),
          ...(d.productsPerCat ? { products_per_cat: Number(d.productsPerCat) } : {}),
          ...(d.blogTitle ? { blog_title: d.blogTitle } : {}),
          ...(d.blogCount ? { blog_count: Number(d.blogCount) } : {}),
          ...(d.promoTitle ? { promo_title: d.promoTitle } : {}),
        }));
        if (d.hotline) setHotline(d.hotline);
      }
    };
    window.addEventListener('message', onMsg);
    if (window.self !== window.top) {
      window.parent?.postMessage({ type: 'payload-live-preview', ready: true }, '*');
    }
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const activeBanner = {
    badge: homeCfg?.hero_badge || initialBanner?.badge || '🐾 Mèo Cưng Pet Shop TP.HCM',
    title: homeCfg?.hero_title || initialBanner?.title || 'Thức Ăn & Cẩm Nang Chăm Sóc Mèo Cưng',
    subtitle: homeCfg?.hero_subtitle || initialBanner?.subtitle || '',
    buttonText: homeCfg?.hero_btn_text || initialBanner?.buttonText || 'Mua sắm ngay',
    buttonLink: homeCfg?.hero_btn_link || initialBanner?.buttonLink || '/products',
    hotline,
  };

  const accent = homeCfg?.accent_color || '#ff7f5c';
  const heroBg = homeCfg?.hero_bg_color || accent;
  const pageStyle: React.CSSProperties = {
    backgroundColor: homeCfg?.bg_color && homeCfg.bg_color !== '#ffffff' ? homeCfg.bg_color : undefined,
    color: homeCfg?.text_color || undefined,
    fontFamily: homeCfg?.font_family && homeCfg.font_family !== 'inherit' ? homeCfg.font_family : undefined,
  };

  const defaultSections = [
    { id: 'hero', visible: true },
    { id: 'policies', visible: true },
    { id: 'vendors', visible: true },
    { id: 'banners', visible: true },
    { id: 'categories', visible: true },
    { id: 'category_products', visible: true },
    { id: 'products', visible: true },
    { id: 'blog', visible: true },
  ];
  const rawSections = Array.isArray(homeCfg?.sections) && homeCfg.sections.length > 0 ? homeCfg.sections : defaultSections;
  const withCatProducts = rawSections.some((s: any) => s.id === 'category_products')
    ? rawSections
    : [...rawSections.slice(0, 4), { id: 'category_products', visible: true }, ...rawSections.slice(4)];
  const sections = withCatProducts.some((s: any) => s.id === 'vendors')
    ? withCatProducts
    : [...withCatProducts.slice(0, 2), { id: 'vendors', visible: true }, ...withCatProducts.slice(2)];

  const defaultPolicies = [
    { title: 'Sản phẩm an toàn', subtitle: '100% nguồn gốc rõ ràng', bgColor: '#FAF7CA', icon: '🛡️', href: '/chinh-sach#chinh-hang' },
    { title: 'Chất lượng chính hãng', subtitle: 'Hạt & pate dinh dưỡng cao', bgColor: '#E3FFD3', icon: '✨', href: '/chinh-sach#chinh-hang' },
    { title: 'Đổi trả 7 ngày', subtitle: 'Hoàn tiền nhanh nếu lỗi NSX', bgColor: '#FED5DC', icon: '🎖️', href: '/chinh-sach#doi-tra' },
    { title: 'Giao hàng hoả tốc', subtitle: 'Nhanh chóng trong 2h tại HCM', bgColor: '#E4E7FF', icon: '🚀', href: '/chinh-sach#giao-hang' },
  ];
  const policies = Array.isArray(homeCfg?.policies) && homeCfg.policies.length === 4 ? homeCfg.policies : defaultPolicies;

  const policiesCols = Number(homeCfg?.policies_cols || 4);
  const policiesGridClass =
    policiesCols === 2
      ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
      : policiesCols === 3
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4';

  const productsCols = Number(homeCfg?.products_cols || 4);
  const productsGridClass =
    productsCols === 2
      ? 'grid grid-cols-2 gap-4 sm:gap-5'
      : productsCols === 3
      ? 'grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5'
      : 'grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5';

  const bannersCols = Number(homeCfg?.banners_cols || 2);
  const bannersGridClass =
    bannersCols === 1
      ? 'grid grid-cols-1 gap-4'
      : bannersCols === 3
      ? 'grid grid-cols-1 md:grid-cols-3 gap-4'
      : 'grid grid-cols-1 md:grid-cols-2 gap-4';

  const orderedBanners = React.useMemo(() => {
    const order = Array.isArray(homeCfg?.banner_order) ? homeCfg.banner_order.map(String) : null;
    if (!order || order.length === 0) return liveBanners;
    const map = new Map(liveBanners.map((b: any) => [String(b.id), b]));
    const sorted = order.map((id: string) => map.get(id)).filter(Boolean);
    for (const b of liveBanners) {
      if (!sorted.some((s: any) => String(s.id) === String(b.id))) sorted.push(b);
    }
    return sorted;
  }, [liveBanners, homeCfg?.banner_order]);

  const bannerTotalPages = Math.max(1, Math.ceil(orderedBanners.length / bannersCols));

  useEffect(() => {
    if (visualEditOn || bannerPaused || homeCfg?.banners_autoplay === false || bannerTotalPages <= 1) return;
    const timer = setInterval(() => {
      setBannerSlide((prev) => (prev + 1) % bannerTotalPages);
    }, 4000);
    return () => clearInterval(timer);
  }, [visualEditOn, bannerPaused, homeCfg?.banners_autoplay, bannerTotalPages]);

  const orderedVendors = React.useMemo(() => {
    const order = Array.isArray(homeCfg?.vendor_order) ? homeCfg.vendor_order.map(String) : null;
    if (!order || order.length === 0) return vendors;
    const map = new Map(vendors.map((v: any) => [String(v.id), v]));
    const sorted = order.map((id: string) => map.get(id)).filter(Boolean);
    for (const v of vendors) {
      if (!sorted.some((s: any) => String(s.id) === String(v.id))) sorted.push(v);
    }
    return sorted;
  }, [vendors, homeCfg?.vendor_order]);

  const blogCategories = React.useMemo(() => {
    const set = new Set<string>();
    for (const p of posts) {
      if (p?.category) set.add(String(p.category));
    }
    return Array.from(set);
  }, [posts]);

  const orderedCategories = React.useMemo(() => {
    const order = Array.isArray(homeCfg?.category_order) ? homeCfg.category_order : null;
    if (!order || order.length === 0) return CATEGORIES;
    const map = new Map(CATEGORIES.map((c) => [c.slug, c]));
    const sorted = order.map((slug: string) => map.get(slug)).filter(Boolean) as typeof CATEGORIES;
    for (const c of CATEGORIES) {
      if (!sorted.some((s) => s.slug === c.slug)) sorted.push(c);
    }
    return sorted;
  }, [homeCfg?.category_order]);

  const [inPreview, setInPreview] = useState(false);

  useEffect(() => {
    try {
      if (window.self !== window.top) setInPreview(true);
    } catch {}
  }, []);

  const sectionTabMap: Record<string, string> = {
    hero: 'page_home',
    policies: 'page_home',
    banners: 'page_home',
    vendors: 'page_home_products',
    categories: 'page_home_products',
    category_products: 'page_home_products',
    products: 'page_home_products',
    blog: 'page_home_news',
  };

  const renderSection = (sec: any, idx: number) => {
    if (sec.visible === false) return null;
    const node = renderSectionInner(sec, idx);
    if (!node || !inPreview) return node;
    const targetTab = sectionTabMap[sec.id] || 'page_home';
    return (
      <div
        key={`editable-${sec.id}-${idx}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          window.parent.postMessage({ type: 'MEOCUNG_SELECT_SECTION', tab: targetTab, section: sec.id }, '*');
        }}
        className="relative group/edit cursor-pointer rounded-3xl hover:ring-2 hover:ring-[#ff7f5c] hover:ring-offset-2 transition-all"
        title="Bấm để chỉnh sửa khối này"
      >
        <span className="hidden group-hover/edit:inline-flex items-center gap-1 absolute top-2 right-2 z-30 px-2.5 py-1 rounded-full bg-[#ff7f5c] text-white text-[11px] font-bold shadow-md">
          ✏️ Sửa khối này
        </span>
        {node}
      </div>
    );
  };

  const renderSectionInner = (sec: any, idx: number) => {

    if (sec.id === 'hero') {
      const heroText = homeCfg?.hero_text_color || '#ffffff';
      const showHotline = homeCfg?.hero_show_hotline !== false;
      const hotlineText = homeCfg?.hero_hotline_label || (activeBanner.hotline ? `Hotline: ${activeBanner.hotline}` : '');
      const heroMascot = homeCfg?.hero_mascot !== undefined ? homeCfg.hero_mascot : '🐱';
      const heroImage = homeCfg?.hero_image || '';
      return (
        <section
          key={`sec-hero-${idx}`}
          className="relative overflow-hidden rounded-3xl p-8 sm:p-12 shadow-xl shadow-orange-100"
          style={{
            background: heroImage
              ? `linear-gradient(135deg, ${heroBg}e6, ${heroBg}cc), url(${heroImage}) center/cover no-repeat`
              : `linear-gradient(135deg, ${heroBg}, ${heroBg}dd)`,
            color: heroText,
          }}
        >
          <div className="max-w-2xl space-y-5 relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/20 backdrop-blur-md text-xs font-bold uppercase tracking-wider border border-white/20" style={{ color: heroText }}>
              <span>{activeBanner.badge}</span>
            </div>

            <div className={visualEditOn ? 'relative rounded-xl border border-dashed border-violet-300/90 p-3 bg-black/10 transition' : ''}>
              {visualEditOn && (
                <span className="inline-flex items-center gap-1 mb-2 px-2 py-0.5 rounded bg-white text-violet-700 text-[10px] font-bold shadow-xs">
                  <span>T</span>
                  <span>HERO › RICH TEXT (Bấm trực tiếp để gõ)</span>
                </span>
              )}
              <h1
                contentEditable={visualEditOn}
                suppressContentEditableWarning
                onBlur={(e) => {
                  if (!visualEditOn) return;
                  const val = (e.currentTarget.textContent || '').trim();
                  if (val && val !== activeBanner.title) {
                    persistHomePatch({ hero_title: val });
                  }
                }}
                className={`text-3xl sm:text-5xl font-black tracking-tight leading-tight drop-shadow-sm ${
                  visualEditOn ? 'outline-none focus:bg-white/15 rounded px-1 cursor-text' : ''
                }`}
              >
                {activeBanner.title}
              </h1>

              <p
                contentEditable={visualEditOn}
                suppressContentEditableWarning
                onBlur={(e) => {
                  if (!visualEditOn) return;
                  const val = (e.currentTarget.textContent || '').trim();
                  if (val !== activeBanner.subtitle) {
                    persistHomePatch({ hero_subtitle: val });
                  }
                }}
                className={`mt-3 text-sm sm:text-base leading-relaxed max-w-xl opacity-90 ${
                  visualEditOn ? 'outline-none focus:bg-white/15 rounded px-1 cursor-text' : ''
                }`}
              >
                {activeBanner.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={activeBanner.buttonLink === '/san-pham' ? '/products' : activeBanner.buttonLink || '/products'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white font-bold text-sm hover:bg-orange-50 transition shadow-md"
                style={{ color: accent }}
              >
                <span>{activeBanner.buttonText || 'Mua sắm ngay'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              {showHotline && hotlineText && (
                <a
                  href={`tel:${(activeBanner.hotline || '0382542737').replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-black/15 hover:bg-black/25 font-semibold text-sm transition border border-white/20"
                  style={{ color: heroText }}
                >
                  <span>{hotlineText}</span>
                </a>
              )}
            </div>
          </div>

          {heroMascot && (
            <div className="absolute right-4 bottom-0 text-[160px] sm:text-[220px] select-none opacity-25 pointer-events-none transform translate-y-8">
              {heroMascot}
            </div>
          )}
        </section>
      );
    }

    if (sec.id === 'policies') {
      const reorderPolicies = (fromIdx: number, toIdx: number) => {
        if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
        const next = [...policies];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        persistHomePatch({ policies: next });
      };
      return (
        <section key={`sec-policies-${idx}`} className="space-y-3">
          {visualEditOn && (
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-white p-1 shadow-sm text-[11px] font-bold">
                <span className="px-2.5 py-1 text-violet-700">▤ LAYOUT</span>
                <button
                  type="button"
                  onClick={() => setPolicyEditMode('content')}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    policyEditMode === 'content'
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  EDIT CONTENT
                </button>
                <button
                  type="button"
                  onClick={() => setPolicyEditMode('columns')}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    policyEditMode === 'columns'
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  EDIT COLUMNS (Đổi chỗ cột)
                </button>
              </div>
              <div className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-white p-1 shadow-sm text-[11px] font-bold">
                <span className="px-2 text-gray-500">Số cột:</span>
                {[2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => persistHomePatch({ policies_cols: n })}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                      policiesCols === n ? 'bg-violet-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {n} cột
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className={policiesGridClass}>
            {policies.map((policy: any, index: number) => {
              if (visualEditOn) {
                const isColMode = policyEditMode === 'columns';
                const isOverCol = dragOverPolicyIdx === index && draggedPolicyIdx !== index;
                return (
                  <div
                    key={index}
                    draggable={isColMode}
                    onDragStart={(e) => {
                      if (!isColMode) return;
                      e.stopPropagation();
                      setDraggedPolicyIdx(index);
                    }}
                    onDragOver={(e) => {
                      if (!isColMode) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (dragOverPolicyIdx !== index) setDragOverPolicyIdx(index);
                    }}
                    onDrop={(e) => {
                      if (!isColMode) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (draggedPolicyIdx !== null) reorderPolicies(draggedPolicyIdx, index);
                      setDraggedPolicyIdx(null);
                      setDragOverPolicyIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedPolicyIdx(null);
                      setDragOverPolicyIdx(null);
                    }}
                    className={`relative flex items-center gap-4 rounded-2xl p-4 sm:p-5 transition-all ${
                      isColMode
                        ? isOverCol
                          ? 'border-2 border-violet-600 bg-violet-50 ring-4 ring-violet-200 cursor-grabbing'
                          : 'border-2 border-dashed border-violet-400 cursor-grab active:cursor-grabbing hover:shadow-md'
                        : 'border border-dashed border-violet-300'
                    }`}
                    style={{ backgroundColor: isOverCol ? '#ede9fe' : policy.bgColor }}
                  >
                    {isColMode && (
                      <div className="absolute -top-3 left-2 right-2 flex items-center justify-between gap-1 z-20">
                        <span
                          className="px-2 py-0.5 rounded-md bg-white border border-violet-300 text-violet-700 text-[10px] font-black shadow-xs select-none"
                          title="Cầm kéo thả sang cột khác"
                        >
                          ✥ Cột {index + 1}
                        </span>
                        <div className="inline-flex items-center gap-0.5 bg-white border border-violet-300 rounded-md px-1 py-0.5 shadow-xs">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              reorderPolicies(index, index - 1);
                            }}
                            className="px-1 text-[10px] font-black text-violet-700 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                            title="Đổi sang trái"
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            disabled={index === policies.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              reorderPolicies(index, index + 1);
                            }}
                            className="px-1 text-[10px] font-black text-violet-700 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                            title="Đổi sang phải"
                          >
                            →
                          </button>
                          <input
                            type="color"
                            value={policy?.bgColor || '#FAF7CA'}
                            onChange={(e) => {
                              const next = policies.map((p: any, i: number) => (i === index ? { ...p, bgColor: e.target.value } : p));
                              persistHomePatch({ policies: next });
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="w-4 h-4 rounded cursor-pointer border-0 bg-transparent p-0"
                            title="Đổi màu nền cột này"
                          />
                        </div>
                      </div>
                    )}
                    <div className="w-12 h-12 rounded-xl bg-white/90 flex items-center justify-center text-2xl shadow-sm shrink-0">
                      {policy.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3
                        contentEditable={!isColMode}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          const val = (e.currentTarget.textContent || '').trim();
                          if (val && val !== policy.title) {
                            const next = policies.map((p: any, i: number) => (i === index ? { ...p, title: val } : p));
                            persistHomePatch({ policies: next });
                          }
                        }}
                        className="font-bold text-gray-900 text-sm sm:text-base leading-snug outline-none focus:bg-white/70 rounded px-0.5"
                      >
                        {policy.title}
                      </h3>
                      <p
                        contentEditable={!isColMode}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          const val = (e.currentTarget.textContent || '').trim();
                          if (val !== policy.subtitle) {
                            const next = policies.map((p: any, i: number) => (i === index ? { ...p, subtitle: val } : p));
                            persistHomePatch({ policies: next });
                          }
                        }}
                        className="text-xs text-gray-600 mt-0.5 outline-none focus:bg-white/70 rounded px-0.5"
                      >
                        {policy.subtitle}
                      </p>
                    </div>
                  </div>
                );
              }
              return (
                <Link
                  key={index}
                  data-policy-card="true"
                  href={policy?.href || defaultPolicies[index]?.href || '/chinh-sach'}
                  className="flex items-center gap-4 rounded-2xl border border-black/5 p-4 sm:p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-md cursor-pointer"
                  style={{ backgroundColor: policy?.bgColor || defaultPolicies[index]?.bgColor || '#FAF7CA' }}
                >
                  <div className="w-12 h-12 rounded-xl bg-white/90 flex items-center justify-center text-2xl shadow-sm shrink-0">
                    {policy.icon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-gray-900 text-sm sm:text-base leading-snug">{policy.title}</h3>
                    <p className="text-xs text-gray-600 mt-0.5 truncate">{policy.subtitle}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      );
    }

    if (sec.id === 'vendors') {
      if (!orderedVendors || orderedVendors.length === 0) return null;
      const vendorsTitle = homeCfg?.vendors_title || '🏬 Gian Hàng Nổi Bật';
      const vendorsBadge = homeCfg?.vendors_badge !== undefined ? homeCfg.vendors_badge : 'Chính hãng';
      const vendorsShowAll = homeCfg?.vendors_show_all !== false;
      const vendorsLimit = Number(homeCfg?.vendors_limit || 6);
      const vendorsLayout = homeCfg?.vendors_layout || 'scroll';
      const displayedVendors = vendorsShowAll ? orderedVendors : orderedVendors.slice(0, vendorsLimit);
      const swapVendor = (from: number, to: number) => {
        if (from === to || from < 0 || to < 0 || to >= orderedVendors.length) return;
        const ids = orderedVendors.map((v: any) => String(v.id));
        const [moved] = ids.splice(from, 1);
        ids.splice(to, 0, moved);
        persistHomePatch({ vendor_order: ids });
      };
      return (
        <section key={`sec-vendors-${idx}`} className="bg-white rounded-3xl border border-gray-100 p-4 sm:p-5 shadow-sm space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2
                contentEditable={visualEditOn}
                suppressContentEditableWarning
                onBlur={(e) => {
                  if (!visualEditOn) return;
                  const val = (e.currentTarget.textContent || '').trim();
                  if (val && val !== vendorsTitle) persistHomePatch({ vendors_title: val });
                }}
                className={`text-base sm:text-lg font-black text-gray-900 flex items-center gap-1.5 ${
                  visualEditOn ? 'outline-none border border-dashed border-violet-300 rounded-lg px-2 py-0.5 cursor-text' : ''
                }`}
              >
                {vendorsTitle}
              </h2>
              {vendorsBadge && (
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-orange-50 text-[#ff7f5c] text-[10px] font-bold border border-orange-200">
                  {vendorsBadge}
                </span>
              )}
            </div>
            <Link
              href="/shop"
              className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-bold hover:underline transition shrink-0"
              style={{ color: accent }}
            >
              <span>Xem tất cả ({orderedVendors.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div
            className={
              vendorsLayout === 'grid'
                ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3 pt-2'
                : 'flex items-stretch gap-3 overflow-x-auto pb-1.5 pt-2 scrollbar-none snap-x snap-mandatory'
            }
          >
            {displayedVendors.map((v: any, vIdx: number) => {
              const isOverV = dragOverVendorIdx === vIdx && draggedVendorIdx !== vIdx;
              return (
                <div
                  key={v.id}
                  draggable={visualEditOn}
                  onDragStart={(e) => {
                    if (!visualEditOn) return;
                    e.stopPropagation();
                    setDraggedVendorIdx(vIdx);
                  }}
                  onDragOver={(e) => {
                    if (!visualEditOn) return;
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragOverVendorIdx !== vIdx) setDragOverVendorIdx(vIdx);
                  }}
                  onDrop={(e) => {
                    if (!visualEditOn) return;
                    e.preventDefault();
                    e.stopPropagation();
                    if (draggedVendorIdx !== null) swapVendor(draggedVendorIdx, vIdx);
                    setDraggedVendorIdx(null);
                    setDragOverVendorIdx(null);
                  }}
                  onDragEnd={() => {
                    setDraggedVendorIdx(null);
                    setDragOverVendorIdx(null);
                  }}
                  className={`relative rounded-2xl transition-all ${
                    vendorsLayout === 'grid' ? 'w-full' : 'snap-start shrink-0 w-36 sm:w-40'
                  } ${
                    visualEditOn
                      ? isOverV
                        ? 'ring-2 ring-violet-600 scale-[1.02] cursor-grabbing'
                        : 'ring-1 ring-dashed ring-violet-300 cursor-grab active:cursor-grabbing'
                      : ''
                  }`}
                >
                  {visualEditOn && (
                    <div className="absolute -top-2.5 right-1.5 z-20 inline-flex items-center gap-0.5 rounded-md bg-white border border-violet-300 px-1 py-0.5 text-[10px] font-black text-violet-700 shadow-xs">
                      <button
                        type="button"
                        disabled={vIdx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          swapVendor(vIdx, vIdx - 1);
                        }}
                        className="px-1 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                        title="Đổi sang trái"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        disabled={vIdx === orderedVendors.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          swapVendor(vIdx, vIdx + 1);
                        }}
                        className="px-1 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                        title="Đổi sang phải"
                      >
                        →
                      </button>
                    </div>
                  )}
                  <Link
                    href={`/shop/${v.handle || v.id}`}
                    className="group w-full h-full p-3 rounded-2xl border border-gray-100 bg-gray-50/50 hover:bg-white hover:border-[#ff7f5c]/40 hover:shadow-md transition-all flex flex-col items-center text-center gap-2"
                  >
                    <div className="w-14 h-14 rounded-2xl overflow-hidden border border-gray-200 bg-white shadow-sm shrink-0">
                      <img
                        src={v.logo || 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=200'}
                        alt={v.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    </div>
                    <div className="w-full min-w-0">
                      <h3 className="font-bold text-gray-900 text-xs truncate group-hover:text-[#ff7f5c] transition">
                        {v.name}
                      </h3>
                      <p className="text-[10px] font-semibold text-gray-400 mt-0.5">
                        {v.product_count || 0} sản phẩm
                      </p>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (sec.id === 'banners') {
      if (orderedBanners.length === 0) return null;
      const swapBanner = (from: number, to: number) => {
        if (from === to || from < 0 || to < 0 || to >= orderedBanners.length) return;
        const ids = orderedBanners.map((b: any) => String(b.id));
        const [moved] = ids.splice(from, 1);
        ids.splice(to, 0, moved);
        persistHomePatch({ banner_order: ids });
      };
      const safePage = bannerSlide % bannerTotalPages;
      const displayedBanners = visualEditOn
        ? orderedBanners
        : orderedBanners.slice(safePage * bannersCols, safePage * bannersCols + bannersCols);
      return (
        <section
          key={`sec-banners-${idx}`}
          className="space-y-3"
          onMouseEnter={() => setBannerPaused(true)}
          onMouseLeave={() => setBannerPaused(false)}
        >
          {visualEditOn && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-violet-200 bg-white p-1.5 shadow-sm text-[11px] font-bold">
              <span className="px-2 text-violet-700">✥ Kéo thả banner trái/phải • Số cột:</span>
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => persistHomePatch({ banners_cols: n })}
                  className={`px-2.5 py-0.5 rounded-lg cursor-pointer transition ${
                    bannersCols === n ? 'bg-violet-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {n} cột
                </button>
              ))}
              <button
                type="button"
                onClick={() => persistHomePatch({ banners_autoplay: homeCfg?.banners_autoplay === false })}
                className={`ml-1 px-2.5 py-0.5 rounded-lg cursor-pointer transition border ${
                  homeCfg?.banners_autoplay !== false
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-gray-100 text-gray-500 border-gray-200'
                }`}
              >
                {homeCfg?.banners_autoplay !== false ? '▶ Tự chạy slide: BẬT' : '⏸ Tự chạy slide: TẮT'}
              </button>
            </div>
          )}
          <div className="relative">
            <div className={bannersGridClass}>
              {displayedBanners.map((b: any, bIdx: number) => {
                const isOverB = dragOverBannerIdx === bIdx && draggedBannerIdx !== bIdx;
                return (
                  <div
                    key={b.id}
                    draggable={visualEditOn}
                    onDragStart={(e) => {
                      if (!visualEditOn) return;
                      e.stopPropagation();
                      setDraggedBannerIdx(bIdx);
                    }}
                    onDragOver={(e) => {
                      if (!visualEditOn) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (dragOverBannerIdx !== bIdx) setDragOverBannerIdx(bIdx);
                    }}
                    onDrop={(e) => {
                      if (!visualEditOn) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (draggedBannerIdx !== null) swapBanner(draggedBannerIdx, bIdx);
                      setDraggedBannerIdx(null);
                      setDragOverBannerIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedBannerIdx(null);
                      setDragOverBannerIdx(null);
                    }}
                    className={`relative rounded-2xl transition-all ${
                      visualEditOn
                        ? isOverB
                          ? 'ring-4 ring-violet-600 scale-[1.01] cursor-grabbing'
                          : 'ring-2 ring-dashed ring-violet-400 cursor-grab active:cursor-grabbing'
                        : ''
                    }`}
                  >
                    {visualEditOn && (
                      <div className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 rounded-lg bg-white/95 border border-violet-300 px-2 py-1 text-[11px] font-black text-violet-700 shadow-md">
                        <span className="select-none">✥ Banner {bIdx + 1}</span>
                        <button
                          type="button"
                          disabled={bIdx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            swapBanner(bIdx, bIdx - 1);
                          }}
                          className="px-1.5 py-0.5 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                          title="Đổi sang trái"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          disabled={bIdx === orderedBanners.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            swapBanner(bIdx, bIdx + 1);
                          }}
                          className="px-1.5 py-0.5 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                          title="Đổi sang phải"
                        >
                          →
                        </button>
                      </div>
                    )}
                    <Link
                      href={b.link_url === '/san-pham' ? '/products' : b.link_url || '/products'}
                      className="group relative h-48 sm:h-56 rounded-2xl overflow-hidden shadow-md border border-gray-100 block"
                    >
                      <img src={b.image_url} alt={b.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex flex-col justify-end p-5">
                        <span className="inline-block w-fit px-2.5 py-0.5 rounded-full text-white text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ backgroundColor: accent }}>
                          🔥 Chương trình khuyến mãi
                        </span>
                        <h3 className="text-white font-black text-lg sm:text-xl leading-snug drop-shadow">{b.title}</h3>
                        <span className="text-orange-200 text-xs font-semibold mt-1 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                          Xem ưu đãi ngay <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>

            {!visualEditOn && bannerTotalPages > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setBannerSlide((p) => (p - 1 + bannerTotalPages) % bannerTotalPages)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center font-bold shadow-lg backdrop-blur-xs cursor-pointer transition"
                  aria-label="Banner trước"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => setBannerSlide((p) => (p + 1) % bannerTotalPages)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center font-bold shadow-lg backdrop-blur-xs cursor-pointer transition"
                  aria-label="Banner tiếp theo"
                >
                  ›
                </button>
                <div className="flex items-center justify-center gap-1.5 mt-3">
                  {Array.from({ length: bannerTotalPages }).map((_, dotIdx) => (
                    <button
                      key={dotIdx}
                      type="button"
                      onClick={() => setBannerSlide(dotIdx)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        safePage === dotIdx ? 'w-7' : 'w-2 bg-gray-300 hover:bg-gray-400'
                      }`}
                      style={safePage === dotIdx ? { backgroundColor: accent } : undefined}
                      aria-label={`Chuyển đến slide ${dotIdx + 1}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      );
    }

    if (sec.id === 'categories') {
      const catCols = Number(homeCfg?.categories_cols || 4);
      const catGridClass =
        catCols === 2
          ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5'
          : catCols === 3
          ? 'grid grid-cols-2 lg:grid-cols-3 gap-3.5'
          : 'grid grid-cols-2 lg:grid-cols-4 gap-3.5';
      const catHidden: string[] = Array.isArray(homeCfg?.categories_hidden) ? homeCfg.categories_hidden : [];
      const catLimit = Number(homeCfg?.categories_limit || orderedCategories.length);
      const visibleCategories = orderedCategories.filter((c) => !catHidden.includes(c.slug)).slice(0, catLimit);
      const toggleCatCard = (slug: string) => {
        const nextHidden = catHidden.includes(slug) ? catHidden.filter((s) => s !== slug) : [...catHidden, slug];
        persistHomePatch({ categories_hidden: nextHidden });
      };
      return (
        <section key={`sec-categories-${idx}`} className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-black flex items-center gap-2">
                <span>{homeCfg?.categories_title || 'Khám Phá Danh Mục'}</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-orange-100 font-bold" style={{ color: accent }}>
                  {visibleCategories.length} ngành hàng
                </span>
              </h2>
              <p className="text-xs sm:text-sm opacity-70 mt-0.5">
                {homeCfg?.categories_subtitle || 'Đầy đủ các dòng thức ăn hạt, pate thơm ngon, cát vệ sinh và phụ kiện cho mèo'}
              </p>
            </div>
            <Link href="/products" className="text-xs font-bold inline-flex items-center gap-1" style={{ color: accent }}>
              Xem toàn bộ cửa hàng <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {visualEditOn && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-200 bg-white px-3 py-2 shadow-sm text-[11px] font-bold">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-violet-700 mr-1">👁️ Danh mục hiển thị:</span>
                {orderedCategories.map((cat) => {
                  const isHidden = catHidden.includes(cat.slug);
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => toggleCatCard(cat.slug)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border cursor-pointer transition ${
                        isHidden
                          ? 'bg-gray-100 text-gray-400 border-gray-200 line-through hover:bg-gray-200'
                          : 'bg-violet-50 text-violet-700 border-violet-300 hover:bg-violet-100'
                      }`}
                    >
                      <span>{cat.icon}</span>
                      <span>{cat.name}</span>
                      <span>{isHidden ? '➕' : '✓'}</span>
                    </button>
                  );
                })}
              </div>
              <div className="inline-flex items-center gap-1">
                <span className="text-gray-500">Cột:</span>
                {[2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => persistHomePatch({ categories_cols: n })}
                    className={`px-2 py-0.5 rounded-lg cursor-pointer transition ${
                      catCols === n ? 'bg-violet-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={catGridClass}>
            {visibleCategories.map((cat, catIdx) => {
              const catCount = products.filter((p) => (p.categorySlug || (p as any).category) === cat.slug).length;
              const swapCat = (from: number, to: number) => {
                if (from === to || from < 0 || to < 0 || to >= visibleCategories.length) return;
                const fromSlug = visibleCategories[from].slug;
                const toSlug = visibleCategories[to].slug;
                const slugs = orderedCategories.map((c) => c.slug);
                const realFrom = slugs.indexOf(fromSlug);
                const realTo = slugs.indexOf(toSlug);
                if (realFrom < 0 || realTo < 0) return;
                const [moved] = slugs.splice(realFrom, 1);
                slugs.splice(realTo, 0, moved);
                persistHomePatch({ category_order: slugs });
              };
              if (visualEditOn) {
                return (
                  <div
                    key={cat.slug}
                    draggable
                    onDragStart={(e) => {
                      e.stopPropagation();
                      setDraggedCatIdx(catIdx);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (draggedCatIdx !== null) swapCat(draggedCatIdx, catIdx);
                      setDraggedCatIdx(null);
                    }}
                    className="relative group p-4 rounded-2xl border-2 border-dashed border-violet-300 bg-white cursor-grab active:cursor-grabbing flex items-center gap-3.5"
                  >
                    <div className="absolute -top-2.5 right-2 inline-flex items-center gap-0.5 rounded-md bg-white border border-violet-300 px-1 py-0.5 text-[10px] font-black text-violet-700 shadow-xs">
                      <button
                        type="button"
                        disabled={catIdx === 0}
                        onClick={() => swapCat(catIdx, catIdx - 1)}
                        className="px-1 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                        title="Đổi sang trái"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        disabled={catIdx === visibleCategories.length - 1}
                        onClick={() => swapCat(catIdx, catIdx + 1)}
                        className="px-1 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                        title="Đổi sang phải"
                      >
                        →
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCatCard(cat.slug)}
                        className="px-1 hover:bg-rose-100 text-rose-600 rounded cursor-pointer"
                        title="Ẩn danh mục này"
                      >
                        ✕
                      </button>
                    </div>
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 shadow-sm"
                      style={{ backgroundColor: `${accent}18` }}
                    >
                      <span>{cat.icon}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-gray-900 text-sm leading-snug truncate">{cat.name}</h3>
                      <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">{cat.desc}</p>
                      <span className="inline-block text-[10px] font-bold mt-1" style={{ color: accent }}>
                        {catCount > 0 ? `${catCount} sản phẩm →` : 'Khám phá →'}
                      </span>
                    </div>
                  </div>
                );
              }
              return (
                <a
                  key={cat.slug}
                  href={`#cat-${cat.slug}`}
                  className="group relative overflow-hidden p-4 rounded-2xl border border-gray-100 bg-white hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 flex items-center gap-3.5"
                >
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 shadow-sm transition-transform group-hover:scale-110"
                    style={{ backgroundColor: `${accent}18` }}
                  >
                    <span>{cat.icon}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-gray-900 text-sm leading-snug truncate">{cat.name}</h3>
                    <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">{cat.desc}</p>
                    <span className="inline-block text-[10px] font-bold mt-1" style={{ color: accent }}>
                      {catCount > 0 ? `${catCount} sản phẩm →` : 'Khám phá →'}
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      );
    }

    if (sec.id === 'category_products') {
      const perCat = Number(homeCfg?.products_per_cat || homeCfg?.products_per_category || 4);
      const hideEmpty = Boolean(homeCfg?.hide_empty_categories);
      const hiddenCats: string[] = Array.isArray(homeCfg?.hidden_categories) ? homeCfg.hidden_categories : [];
      const prodOrderMap: Record<string, string[]> = homeCfg?.product_order || {};
      const toggleCatVisibility = (slug: string) => {
        const exists = hiddenCats.includes(slug);
        const nextHidden = exists ? hiddenCats.filter((s) => s !== slug) : [...hiddenCats, slug];
        persistHomePatch({ hidden_categories: nextHidden });
      };
      return (
        <section key={`sec-cat-products-${idx}`} className="space-y-6">
          {visualEditOn && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-violet-200 bg-white px-3 py-2 shadow-sm text-[11px] font-bold">
              <span className="text-violet-700 mr-1">👁️ Chọn danh mục hiển thị:</span>
              {orderedCategories.map((cat) => {
                const isHidden = hiddenCats.includes(cat.slug);
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => toggleCatVisibility(cat.slug)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border transition cursor-pointer ${
                      isHidden
                        ? 'bg-gray-100 text-gray-400 border-gray-200 line-through hover:bg-gray-200'
                        : 'bg-violet-50 text-violet-700 border-violet-300 hover:bg-violet-100'
                    }`}
                    title={isHidden ? `Bấm để hiện danh mục ${cat.name}` : `Bấm để ẩn danh mục ${cat.name}`}
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.name}</span>
                    <span>{isHidden ? '➕' : '✓'}</span>
                  </button>
                );
              })}
            </div>
          )}
          {orderedCategories.map((cat) => {
            if (hiddenCats.includes(cat.slug)) return null;
            const rawCatItems = products.filter((p) => (p.categorySlug || (p as any).category) === cat.slug);
            const savedOrder = Array.isArray(prodOrderMap[cat.slug]) ? prodOrderMap[cat.slug].map(String) : null;
            let orderedCatItems = rawCatItems;
            if (savedOrder && savedOrder.length > 0) {
              const pMap = new Map(rawCatItems.map((p) => [String(p.id), p]));
              const sorted = savedOrder.map((id) => pMap.get(id)).filter(Boolean) as Product[];
              for (const p of rawCatItems) {
                if (!sorted.some((s) => String(s.id) === String(p.id))) sorted.push(p);
              }
              orderedCatItems = sorted;
            }
            const catItems = orderedCatItems.slice(0, perCat);
            if (hideEmpty && catItems.length === 0) return null;

            const swapProduct = (from: number, to: number) => {
              if (from === to || from < 0 || to < 0 || to >= orderedCatItems.length) return;
              const ids = orderedCatItems.map((p) => String(p.id));
              const [moved] = ids.splice(from, 1);
              ids.splice(to, 0, moved);
              persistHomePatch({
                product_order: { ...prodOrderMap, [cat.slug]: ids },
              });
            };

            return (
              <div
                key={cat.slug}
                id={`cat-${cat.slug}`}
                className="rounded-3xl border border-gray-100 bg-white/80 backdrop-blur-sm p-5 sm:p-6 shadow-sm space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-sm"
                      style={{ backgroundColor: `${accent}1a` }}
                    >
                      {cat.icon}
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-black text-gray-900 flex items-center gap-2">
                        <span>{cat.name}</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                          {catItems.length} SP
                        </span>
                      </h2>
                      <p className="text-xs text-gray-500">{cat.desc}</p>
                    </div>
                  </div>

                  <Link
                    href={`/collections/${cat.slug}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white shadow-sm hover:opacity-90 transition"
                    style={{ backgroundColor: accent }}
                  >
                    <span>Xem tất cả {cat.name}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {catItems.length > 0 ? (
                  <div className={productsGridClass}>
                    {catItems.map((product, pIdx) => {
                      const isOverP =
                        dragOverProd?.cat === cat.slug &&
                        dragOverProd?.idx === pIdx &&
                        !(draggedProd?.cat === cat.slug && draggedProd?.idx === pIdx);
                      if (!visualEditOn) {
                        return <ProductCard key={product.id} product={product} />;
                      }
                      return (
                        <div
                          key={product.id}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setDraggedProd({ cat: cat.slug, idx: pIdx });
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (dragOverProd?.cat !== cat.slug || dragOverProd?.idx !== pIdx) {
                              setDragOverProd({ cat: cat.slug, idx: pIdx });
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (draggedProd && draggedProd.cat === cat.slug) {
                              swapProduct(draggedProd.idx, pIdx);
                            }
                            setDraggedProd(null);
                            setDragOverProd(null);
                          }}
                          onDragEnd={() => {
                            setDraggedProd(null);
                            setDragOverProd(null);
                          }}
                          className={`relative rounded-2xl transition-all ${
                            isOverP
                              ? 'ring-4 ring-violet-600 scale-[1.02] cursor-grabbing'
                              : 'ring-2 ring-dashed ring-violet-300 cursor-grab active:cursor-grabbing'
                          }`}
                        >
                          <div className="absolute top-2 right-2 z-20 inline-flex items-center gap-0.5 rounded-lg bg-white/95 border border-violet-300 px-1.5 py-0.5 text-[10px] font-black text-violet-700 shadow-md">
                            <span className="select-none mr-0.5">✥</span>
                            <button
                              type="button"
                              disabled={pIdx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                swapProduct(pIdx, pIdx - 1);
                              }}
                              className="px-1 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                              title="Đổi sang trái"
                            >
                              ←
                            </button>
                            <button
                              type="button"
                              disabled={pIdx === catItems.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                swapProduct(pIdx, pIdx + 1);
                              }}
                              className="px-1 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                              title="Đổi sang phải"
                            >
                              →
                            </button>
                          </div>
                          <ProductCard product={product} />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-gray-400 bg-gray-50/70 rounded-2xl border border-dashed border-gray-200">
                    Danh mục <strong>{cat.name}</strong> đang được cập nhật thêm sản phẩm mới.
                  </div>
                )}
              </div>
            );
          })}
        </section>
      );
    }

    if (sec.id === 'products') {
      return (
        <section key={`sec-products-${idx}`} className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-50 text-red-600 text-xs font-bold mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Sản phẩm bán chạy</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black">
                {homeCfg?.featured_title || 'Thức Ăn & Phụ Kiện Yêu Thích Nhất'}
              </h2>
            </div>

            <Link href="/products" className="inline-flex items-center gap-1 text-sm font-bold transition group" style={{ color: accent }}>
              <span>Xem tất cả</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
            </Link>
          </div>

          <FeaturedProductsSection initialProducts={products} />
        </section>
      );
    }

    if (sec.id === 'blog') {
      const blogCount = Number(homeCfg?.blog_count || 4);
      const blogCols = Number(homeCfg?.blog_cols || 3);
      const blogGridClass =
        blogCols === 2
          ? 'grid grid-cols-1 sm:grid-cols-2 gap-5'
          : blogCols === 4
          ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5'
          : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5';
      const selectedBlogCat = homeCfg?.blog_category || 'all';
      const filteredPosts =
        selectedBlogCat && selectedBlogCat !== 'all'
          ? posts.filter((p) => String(p?.category || '') === selectedBlogCat)
          : posts;
      const savedBlogOrder = Array.isArray(homeCfg?.blog_order) ? homeCfg.blog_order.map(String) : null;
      let orderedPosts = filteredPosts;
      if (savedBlogOrder && savedBlogOrder.length > 0) {
        const pMap = new Map(filteredPosts.map((p) => [String(p.id), p]));
        const sorted = savedBlogOrder.map((id: string) => pMap.get(id)).filter(Boolean);
        for (const p of filteredPosts) {
          if (!sorted.some((s: any) => String(s.id) === String(p.id))) sorted.push(p);
        }
        orderedPosts = sorted;
      }
      const visiblePosts = orderedPosts.slice(0, blogCount);
      const leadPost = visiblePosts[0];
      const restPosts = visiblePosts.slice(1);

      const swapBlog = (from: number, to: number) => {
        if (from === to || from < 0 || to < 0 || to >= orderedPosts.length) return;
        const ids = orderedPosts.map((p) => String(p.id));
        const [moved] = ids.splice(from, 1);
        ids.splice(to, 0, moved);
        persistHomePatch({ blog_order: ids });
      };

      return (
        <section key={`sec-blog-${idx}`} className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-600 text-xs font-bold mb-1">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Cẩm nang chăm sóc mèo</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black">
                {homeCfg?.blog_title || 'Kiến Thức & Kinh Nghiệm Nuôi Mèo'}
              </h2>
              {homeCfg?.blog_subtitle && (
                <p className="text-xs sm:text-sm opacity-70 mt-0.5">{homeCfg.blog_subtitle}</p>
              )}
            </div>

            <Link href="/tin-tuc" className="inline-flex items-center gap-1 text-sm font-bold transition group" style={{ color: accent }}>
              <span>Xem thêm bài viết</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
            </Link>
          </div>

          {visualEditOn && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-200 bg-white px-3 py-2 shadow-sm text-[11px] font-bold">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-violet-700 mr-1">📰 Danh mục bài viết:</span>
                <button
                  type="button"
                  onClick={() => persistHomePatch({ blog_category: 'all' })}
                  className={`px-2.5 py-1 rounded-full border cursor-pointer transition ${
                    selectedBlogCat === 'all'
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  Tất cả ({posts.length})
                </button>
                {blogCategories.map((catSlug) => (
                  <button
                    key={catSlug}
                    type="button"
                    onClick={() => persistHomePatch({ blog_category: catSlug })}
                    className={`px-2.5 py-1 rounded-full border cursor-pointer transition ${
                      selectedBlogCat === catSlug
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {catSlug}
                  </button>
                ))}
              </div>
              <div className="inline-flex items-center gap-1">
                <span className="text-gray-500">Cột:</span>
                {[2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => persistHomePatch({ blog_cols: n })}
                    className={`px-2 py-0.5 rounded-lg cursor-pointer transition ${
                      blogCols === n ? 'bg-violet-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(() => {
            return (
              <div className="space-y-5">
                {leadPost && (
                  <article
                    draggable={visualEditOn}
                    onDragStart={(e) => {
                      if (!visualEditOn) return;
                      e.stopPropagation();
                      setDraggedBlogIdx(0);
                    }}
                    onDragOver={(e) => {
                      if (!visualEditOn) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (dragOverBlogIdx !== 0) setDragOverBlogIdx(0);
                    }}
                    onDrop={(e) => {
                      if (!visualEditOn) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (draggedBlogIdx !== null) swapBlog(draggedBlogIdx, 0);
                      setDraggedBlogIdx(null);
                      setDragOverBlogIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedBlogIdx(null);
                      setDragOverBlogIdx(null);
                    }}
                    className={`relative group bg-white rounded-3xl border overflow-hidden hover:shadow-xl transition-all duration-200 grid grid-cols-1 md:grid-cols-2 ${
                      visualEditOn
                        ? dragOverBlogIdx === 0 && draggedBlogIdx !== 0
                          ? 'border-violet-600 ring-4 ring-violet-300 cursor-grabbing'
                          : 'border-dashed border-violet-400 border-2 cursor-grab active:cursor-grabbing'
                        : 'border-gray-100'
                    }`}
                  >
                    {visualEditOn && restPosts.length > 0 && (
                      <div className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 rounded-lg bg-white/95 border border-violet-300 px-2 py-1 text-[11px] font-black text-violet-700 shadow-md">
                        <span className="select-none">✥ Nổi bật</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            swapBlog(0, 1);
                          }}
                          className="px-1.5 py-0.5 hover:bg-violet-100 rounded cursor-pointer"
                          title="Đổi xuống vị trí tiếp theo"
                        >
                          ↓ Đẩy xuống
                        </button>
                      </div>
                    )}
                    <Link href={`/posts/${leadPost.slug}`} className="block relative aspect-[16/10] md:aspect-auto md:min-h-[260px] overflow-hidden bg-gray-100">
                      <img
                        src={leadPost.image || 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800'}
                        alt={leadPost.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        loading="lazy"
                      />
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#ff7f5c] text-white text-[11px] font-bold shadow" style={{ backgroundColor: accent }}>
                        ⭐ Bài viết nổi bật
                      </span>
                    </Link>
                    <div className="p-6 sm:p-8 flex flex-col justify-between space-y-4">
                      <div className="space-y-2.5">
                        {leadPost.category && (
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-orange-50 text-[#ff7f5c] text-[11px] font-bold border border-orange-100">
                            {leadPost.category}
                          </span>
                        )}
                        <h3 className="font-black text-gray-900 text-lg sm:text-2xl leading-snug line-clamp-2">
                          <Link href={`/posts/${leadPost.slug}`} className="hover:text-[#ff7f5c] transition">
                            {leadPost.title}
                          </Link>
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-600 line-clamp-3 leading-relaxed">
                          {leadPost.excerpt || 'Khám phá bí quyết chăm sóc, dinh dưỡng và sức khỏe chuẩn khoa học dành cho mèo cưng của bạn.'}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs">
                        <span className="flex items-center gap-1.5 text-gray-400">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{leadPost.date_created ? new Date(leadPost.date_created).toLocaleDateString('vi-VN') : 'Mới cập nhật'}</span>
                        </span>
                        <Link
                          href={`/posts/${leadPost.slug}`}
                          className="px-4 py-2 rounded-full text-white font-bold inline-flex items-center gap-1 shadow-sm transition hover:opacity-90"
                          style={{ backgroundColor: accent }}
                        >
                          <span>Đọc bài viết</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                )}

                {restPosts.length > 0 && (
                  <div className={blogGridClass}>
                    {restPosts.map((post, rIdx) => {
                      const realIdx = rIdx + 1;
                      const isOverB = dragOverBlogIdx === realIdx && draggedBlogIdx !== realIdx;
                      return (
                        <article
                          key={post.id}
                          draggable={visualEditOn}
                          onDragStart={(e) => {
                            if (!visualEditOn) return;
                            e.stopPropagation();
                            setDraggedBlogIdx(realIdx);
                          }}
                          onDragOver={(e) => {
                            if (!visualEditOn) return;
                            e.preventDefault();
                            e.stopPropagation();
                            if (dragOverBlogIdx !== realIdx) setDragOverBlogIdx(realIdx);
                          }}
                          onDrop={(e) => {
                            if (!visualEditOn) return;
                            e.preventDefault();
                            e.stopPropagation();
                            if (draggedBlogIdx !== null) swapBlog(draggedBlogIdx, realIdx);
                            setDraggedBlogIdx(null);
                            setDragOverBlogIdx(null);
                          }}
                          onDragEnd={() => {
                            setDraggedBlogIdx(null);
                            setDragOverBlogIdx(null);
                          }}
                          className={`relative group bg-white rounded-2xl border overflow-hidden hover:shadow-lg transition-all duration-200 flex flex-col ${
                            visualEditOn
                              ? isOverB
                                ? 'border-violet-600 ring-4 ring-violet-300 scale-[1.01] cursor-grabbing'
                                : 'border-dashed border-violet-400 border-2 cursor-grab active:cursor-grabbing'
                              : 'border-gray-100'
                          }`}
                        >
                          {visualEditOn && (
                            <div className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-0.5 rounded-lg bg-white/95 border border-violet-300 px-1.5 py-0.5 text-[10px] font-black text-violet-700 shadow-md">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  swapBlog(realIdx, 0);
                                }}
                                className="px-1 hover:bg-amber-100 text-amber-600 rounded cursor-pointer"
                                title="Đẩy lên làm Bài viết nổi bật"
                              >
                                ↑★
                              </button>
                              <button
                                type="button"
                                disabled={realIdx <= 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  swapBlog(realIdx, realIdx - 1);
                                }}
                                className="px-1 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                                title="Đổi sang trái"
                              >
                                ←
                              </button>
                              <button
                                type="button"
                                disabled={realIdx >= visiblePosts.length - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  swapBlog(realIdx, realIdx + 1);
                                }}
                                className="px-1 hover:bg-violet-100 rounded disabled:opacity-30 cursor-pointer"
                                title="Đổi sang phải"
                              >
                                →
                              </button>
                            </div>
                          )}
                          <Link href={`/posts/${post.slug}`} className="block relative aspect-[16/10] overflow-hidden bg-gray-100">
                            <img src={post.image || 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800'} alt={post.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" loading="lazy" />
                            {post.category && (
                              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-bold">
                                {post.category}
                              </span>
                            )}
                          </Link>

                          <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                            <h3 className="font-bold text-gray-900 text-sm sm:text-base line-clamp-2 transition leading-snug">
                              <Link href={`/posts/${post.slug}`}>{post.title}</Link>
                            </h3>

                            <div className="flex items-center justify-between text-xs text-gray-400 pt-2 border-t border-gray-50">
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                <span>{post.date_created ? new Date(post.date_created).toLocaleDateString('vi-VN') : 'Mới cập nhật'}</span>
                              </span>
                              <Link href={`/posts/${post.slug}`} className="font-bold inline-flex items-center gap-0.5" style={{ color: accent }}>
                                <span>Đọc tiếp</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Banner Quảng Cáo Bài Viết / Ưu Đãi Sàn */}
                {homeCfg?.promo_hidden !== true && (
                  <div
                    className={`rounded-3xl p-6 sm:p-8 text-white shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4 ${
                      visualEditOn ? 'border-2 border-dashed border-white/70' : ''
                    }`}
                    style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)` }}
                  >
                    <div className="space-y-1 text-center sm:text-left flex-1">
                      <span
                        contentEditable={visualEditOn}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          if (!visualEditOn) return;
                          const val = (e.currentTarget.textContent || '').trim();
                          if (val && val !== (homeCfg?.promo_badge || '🎁 Ưu đãi dành cho Sen mới')) {
                            persistHomePatch({ promo_badge: val });
                          }
                        }}
                        className={`inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold uppercase tracking-wider ${
                          visualEditOn ? 'outline-none focus:bg-white/30 cursor-text' : ''
                        }`}
                      >
                        {homeCfg?.promo_badge || '🎁 Ưu đãi dành cho Sen mới'}
                      </span>
                      <h3
                        contentEditable={visualEditOn}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          if (!visualEditOn) return;
                          const val = (e.currentTarget.textContent || '').trim();
                          if (val && val !== (homeCfg?.promo_title || 'Săn Deal Hạt, Pate & Phụ Kiện Chính Hãng — Giao Hỏa Tốc 2H!')) {
                            persistHomePatch({ promo_title: val });
                          }
                        }}
                        className={`text-lg sm:text-2xl font-black ${
                          visualEditOn ? 'outline-none focus:bg-white/15 rounded px-1 cursor-text' : ''
                        }`}
                      >
                        {homeCfg?.promo_title || 'Săn Deal Hạt, Pate & Phụ Kiện Chính Hãng — Giao Hỏa Tốc 2H!'}
                      </h3>
                      <p
                        contentEditable={visualEditOn}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          if (!visualEditOn) return;
                          const val = (e.currentTarget.textContent || '').trim();
                          if (val !== (homeCfg?.promo_subtitle || 'Áp dụng đồng thời Voucher Sàn + Voucher Shop + Freeship ngay trong giỏ hàng.')) {
                            persistHomePatch({ promo_subtitle: val });
                          }
                        }}
                        className={`text-xs sm:text-sm opacity-90 ${
                          visualEditOn ? 'outline-none focus:bg-white/15 rounded px-1 cursor-text' : ''
                        }`}
                      >
                        {homeCfg?.promo_subtitle || 'Áp dụng đồng thời Voucher Sàn + Voucher Shop + Freeship ngay trong giỏ hàng.'}
                      </p>
                    </div>
                    <Link
                      href={homeCfg?.promo_btn_link || '/products'}
                      className="shrink-0 px-6 py-3 rounded-full bg-white font-extrabold text-xs sm:text-sm shadow-md hover:bg-orange-50 transition"
                      style={{ color: accent }}
                    >
                      {homeCfg?.promo_btn_text || 'Khám phá ưu đãi →'}
                    </Link>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      );
    }

    return null;
  };

  const persistHomePatch = (patch: Record<string, any>, recordHistory = true) => {
    setInlineSaveSignal('saving');
    setHomeCfg((prev: any) => {
      if (recordHistory) {
        setHistoryStack((h) => [...h.slice(-24), prev]);
      }
      const updated = { ...prev, ...patch };
      const topPrimary = updated.accent_color || updated.primary_color;
      fetch('/api/admin/site-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(topPrimary ? { primary_color: topPrimary } : {}),
          pages_config: { home: updated },
        }),
      })
        .then(() => {
          setInlineSaveSignal('saved');
          setTimeout(() => setInlineSaveSignal('idle'), 2000);
        })
        .catch(() => setInlineSaveSignal('idle'));
      return updated;
    });
  };

  const handleUndo = () => {
    setHistoryStack((h) => {
      if (h.length === 0) return h;
      const previousCfg = h[h.length - 1];
      setInlineSaveSignal('saving');
      setHomeCfg(previousCfg);
      const topPrimary = previousCfg?.accent_color || previousCfg?.primary_color;
      fetch('/api/admin/site-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(topPrimary ? { primary_color: topPrimary } : {}),
          pages_config: { home: previousCfg },
        }),
      })
        .then(() => {
          setInlineSaveSignal('saved');
          setTimeout(() => setInlineSaveSignal('idle'), 2000);
        })
        .catch(() => setInlineSaveSignal('idle'));
      return h.slice(0, -1);
    });
  };

  const handleResetTheme = () => {
    persistHomePatch({
      theme_mode: 'light',
      font_family: 'inherit',
      bg_color: '#ffffff',
      text_color: '',
      accent_color: '#ff7f5c',
      hero_bg_color: '#ff7f5c',
      hero_text_color: '#ffffff',
      policies_cols: 4,
      products_cols: 4,
      policies: defaultPolicies,
      sections: defaultSections,
      category_order: CATEGORIES.map((c) => c.slug),
      hidden_categories: [],
    });
  };

  const persistReorderedSections = (next: any[]) => {
    persistHomePatch({ sections: next });
  };

  const handleDropSection = (targetId: string) => {
    if (!draggedSecId || draggedSecId === targetId) {
      setDraggedSecId(null);
      setDragOverSecId(null);
      return;
    }
    const fromIdx = sections.findIndex((s: any) => s.id === draggedSecId);
    const toIdx = sections.findIndex((s: any) => s.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...sections];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    persistReorderedSections(next);
    setDraggedSecId(null);
    setDragOverSecId(null);
  };

  const BLOCK_NAMES: Record<string, string> = {
    hero: 'Hero & Banner',
    policies: 'Cam kết dịch vụ',
    vendors: 'Gian hàng đối tác',
    banners: 'Banner khuyến mãi',
    categories: 'Danh mục sản phẩm',
    category_products: 'Sản phẩm theo danh mục',
    products: 'Sản phẩm nổi bật',
    blog: 'Tin tức & Cẩm nang',
  };

  return (
    <div
      className="space-y-12 rounded-3xl p-1"
      style={pageStyle}
      onClickCapture={(e) => {
        if (!visualEditOn) return;
        const target = e.target as HTMLElement | null;
        if (!target || target.closest('[data-visual-editor-ui="true"]')) return;
        if (target.closest('a[href]')) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {sections.map((sec: any, idx: number) => {
        const content = renderSection(sec, idx);
        if (!content) return null;
        if (!visualEditOn) return content;
        const isDragging = draggedSecId === sec.id;
        const isOver = dragOverSecId === sec.id && draggedSecId !== sec.id;
        return (
          <div
            key={sec.id}
            draggable
            onDragStart={(e) => {
              setDraggedSecId(sec.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverSecId !== sec.id) setDragOverSecId(sec.id);
            }}
            onDragLeave={() => {
              if (dragOverSecId === sec.id) setDragOverSecId(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              handleDropSection(sec.id);
            }}
            onDragEnd={() => {
              setDraggedSecId(null);
              setDragOverSecId(null);
            }}
            className={`relative group/apos rounded-3xl transition-all ${
              isDragging
                ? 'opacity-40 scale-[0.99] ring-2 ring-dashed ring-indigo-500'
                : isOver
                ? 'ring-4 ring-emerald-500 ring-offset-2 bg-emerald-50/20'
                : 'hover:ring-2 hover:ring-dashed hover:ring-indigo-500/80'
            }`}
          >
            {/* ApostropheCMS-style floating drag & edit bar on each block */}
            <div className="absolute -top-3.5 left-4 z-30 flex items-center gap-1.5 rounded-full bg-slate-900/95 px-3 py-1 text-[11px] font-bold text-white shadow-lg border border-slate-700 opacity-90 group-hover/apos:opacity-100">
              <span className="cursor-grab active:cursor-grabbing text-amber-400 select-none" title="Cầm kéo thả để đổi vị trí khối">
                ⋮⋮ Kéo thả
              </span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-200">{BLOCK_NAMES[sec.id] || sec.id}</span>
              <button
                type="button"
                onClick={() => setRequestEditSecId(sec.id)}
                className="ml-1 rounded-full bg-indigo-600 hover:bg-indigo-500 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
              >
                ✏️ Sửa khối
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = sections.map((s: any) => (s.id === sec.id ? { ...s, visible: false } : s));
                  persistReorderedSections(next);
                }}
                className="rounded-full bg-slate-700 hover:bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                title="Ẩn khối này"
              >
                👁️ Ẩn
              </button>
            </div>
            {content}
          </div>
        );
      })}
      <InlineEditorOverlay
        homeCfg={homeCfg}
        activeBanner={activeBanner}
        sections={sections}
        blogCategories={blogCategories}
        externalEditId={requestEditSecId}
        externalSaveState={inlineSaveSignal}
        canUndo={historyStack.length > 0}
        undoCount={historyStack.length}
        onUndo={handleUndo}
        onResetTheme={handleResetTheme}
        onClearExternalEdit={() => setRequestEditSecId(null)}
        onEditModeChange={(active) => setVisualEditOn(active)}
        onUpdateCfg={(patch) => {
          setHomeCfg((prev: any) => {
            setHistoryStack((h) => [...h.slice(-24), prev]);
            return { ...prev, ...patch };
          });
        }}
        onUpdateSections={(next) => {
          setHomeCfg((prev: any) => {
            setHistoryStack((h) => [...h.slice(-24), prev]);
            return { ...prev, sections: next };
          });
        }}
      />
    </div>
  );
}
