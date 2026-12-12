'use client';

import React, { useEffect, useState } from 'react';
import { CATEGORIES } from '@/lib/products';

export interface InlineSectionItem {
  id: string;
  label?: string;
  visible: boolean;
}

interface InlineEditorOverlayProps {
  homeCfg: any;
  activeBanner?: any;
  sections: InlineSectionItem[];
  blogCategories?: string[];
  externalEditId?: string | null;
  externalSaveState?: 'idle' | 'saving' | 'saved';
  canUndo?: boolean;
  undoCount?: number;
  onUndo?: () => void;
  onResetTheme?: () => void;
  onClearExternalEdit?: () => void;
  onEditModeChange?: (active: boolean) => void;
  onUpdateCfg: (patch: Record<string, any>) => void;
  onUpdateSections: (next: InlineSectionItem[]) => void;
}

const FONT_OPTIONS = [
  { label: 'Mặc định (Hệ thống)', value: 'inherit' },
  { label: 'Be Vietnam Pro (Hiện đại)', value: '"Be Vietnam Pro", system-ui, sans-serif' },
  { label: 'Nunito (Bo tròn dễ thương)', value: '"Nunito", "Segoe UI", sans-serif' },
  { label: 'Georgia / Serif (Sang trọng)', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Verdana (Rõ nét dễ đọc)', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Monospace (Kỹ thuật)', value: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
];

const COLOR_PRESETS = [
  { name: 'Cam San Hô', color: '#ff7f5c' },
  { name: 'Đỏ Tươi', color: '#ef4444' },
  { name: 'Xanh Lá', color: '#10b981' },
  { name: 'Xanh Dương', color: '#3b82f6' },
  { name: 'Tím Pastel', color: '#8b5cf6' },
  { name: 'Hồng Phấn', color: '#ec4899' },
  { name: 'Vàng Nghệ', color: '#f59e0b' },
  { name: 'Đen Sang Trọng', color: '#1e293b' },
];

const SECTION_LABELS: Record<string, string> = {
  pages: 'Quản lý & Tạo Trang Mới',
  theme: 'Giao diện, Font & Màu sắc',
  header_nav: 'Header & Thanh Navbar',
  footer: 'Chân trang (Footer)',
  hero: 'Hero & Banner',
  policies: 'Cam kết dịch vụ',
  vendors: 'Gian hàng đối tác',
  banners: 'Banner khuyến mãi',
  categories: 'Danh mục sản phẩm',
  category_products: 'Sản phẩm theo danh mục',
  products: 'Sản phẩm nổi bật',
  blog: 'Tin tức & Cẩm nang',
};

export default function InlineEditorOverlay({
  homeCfg,
  activeBanner,
  sections,
  blogCategories = [],
  externalEditId,
  externalSaveState = 'idle',
  canUndo = false,
  undoCount = 0,
  onUndo,
  onResetTheme,
  onClearExternalEdit,
  onEditModeChange,
  onUpdateCfg,
  onUpdateSections,
}: InlineEditorOverlayProps) {
  const [editMode, setEditMode] = useState(false);
  const [isIframe, setIsIframe] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showHiddenMenu, setShowHiddenMenu] = useState<boolean>(false);
  const [siteDraft, setSiteDraft] = useState<Record<string, any>>({});
  const [customPages, setCustomPages] = useState<any[]>([]);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');
  const [newPageTemplate, setNewPageTemplate] = useState<'blank' | 'about' | 'promo'>('blank');
  const [creatingPage, setCreatingPage] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    setIsIframe(inIframe);
    if (inIframe) {
      setCanEdit(true);
      setEditMode(true);
      return;
    }

    let isAdmin = false;
    try {
      const raw =
        localStorage.getItem('meocung_user') ||
        localStorage.getItem('user') ||
        localStorage.getItem('auth_user');
      if (raw) {
        const parsed = JSON.parse(raw);
        const em = String(parsed?.email || '').toLowerCase();
        if (parsed?.role === 'admin' || parsed?.isAdmin === true || em === 'admin@meocung.vn' || em === 'admin@gmail.com') {
          isAdmin = true;
        }
      }
    } catch {}

    if (isAdmin) {
      setCanEdit(true);
      return;
    }

    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const u = data?.user;
        const em = String(u?.email || '').toLowerCase();
        if (u && (u.role === 'admin' || em === 'admin@meocung.vn' || em === 'admin@gmail.com')) {
          setCanEdit(true);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    onEditModeChange?.(canEdit && editMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, editMode]);

  const openQuickEdit = (id: string) => {
    setEditingId(id);
    if (id === 'pages') {
      setPageError(null);
      fetch('/api/pages', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (Array.isArray(data?.pages)) setCustomPages(data.pages);
        })
        .catch(() => {});
      return;
    }
    if (id === 'header_nav' || id === 'footer') {
      fetch('/api/admin/site-settings', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const s = data?.settings || {};
          setSiteDraft({
            site_name: s.site_name || 'Mèo Cưng',
            tagline: s.tagline || 'Thức ăn & Cẩm nang mèo',
            logo_emoji: s.logo_emoji || '🐱',
            top_notice: s.top_notice || 'Mèo Cưng - Hệ thống phân phối thức ăn & cẩm nang chăm sóc mèo hàng đầu TP.HCM • Giao hàng hỏa tốc 2H!',
            hotline: s.hotline || '0382 542 737',
            shipping_badge: s.shipping_badge || 'Giao nhanh 2h tại TP.HCM',
            navbar_links: Array.isArray(s.navbar_links) && s.navbar_links.length > 0
              ? s.navbar_links
              : [
                  { label: 'Danh mục sản phẩm', href: '/products' },
                  { label: 'Trang chủ', href: '/' },
                  { label: 'Thức ăn hạt', href: '/collections/thuc-an-hat' },
                  { label: 'Pate cho mèo', href: '/collections/pate-cho-meo' },
                  { label: 'Cát vệ sinh', href: '/collections/cat-ve-sinh' },
                  { label: 'Cẩm nang nuôi mèo', href: '/tin-tuc' },
                ],
            footer_about: s.footer_about || 'Mèo Cưng - Địa chỉ tin cậy chuyên cung cấp thức ăn hạt, pate dinh dưỡng, cát vệ sinh và cẩm nang nuôi dưỡng thú cưng hàng đầu tại TP. Hồ Chí Minh.',
            address: s.address || 'Quận 1, TP. Hồ Chí Minh, Việt Nam',
            footer_copyright: s.footer_copyright || 'Bản quyền thuộc về Mèo Cưng Storefront.',
            footer_col2_title: s.pages_config?.footer?.col2_title || 'Danh Mục Nổi Bật',
            footer_col3_title: s.pages_config?.footer?.col3_title || 'Chính Sách & Hỗ Trợ',
            footer_col4_title: s.pages_config?.footer?.col4_title || 'Kết Nối Với Mèo Cưng',
            footer_col4_desc: s.pages_config?.footer?.col4_desc || 'Đăng ký nhận thông tin khuyến mãi và bí quyết chăm sóc hoàng thượng khỏe mạnh!',
          });
        })
        .catch(() => {});
      return;
    }
    setDraft({
      hero_badge: homeCfg?.hero_badge || activeBanner?.badge || '🐾 Mèo Cưng Pet Shop TP.HCM',
      hero_title: homeCfg?.hero_title || activeBanner?.title || 'Thức Ăn & Cẩm Nang Chăm Sóc Mèo Cưng Hoàn Hảo',
      hero_subtitle: homeCfg?.hero_subtitle || activeBanner?.subtitle || '',
      hero_btn_text: homeCfg?.hero_btn_text || activeBanner?.buttonText || 'Khám phá sản phẩm',
      hero_btn_link: homeCfg?.hero_btn_link || activeBanner?.buttonLink || '/products',
      hero_bg_color: homeCfg?.hero_bg_color || homeCfg?.accent_color || '#ff7f5c',
      hero_text_color: homeCfg?.hero_text_color || '#ffffff',
      accent_color: homeCfg?.accent_color || '#ff7f5c',
      theme_mode: homeCfg?.theme_mode || 'light',
      bg_color: homeCfg?.bg_color || '#ffffff',
      text_color: homeCfg?.text_color || '#111827',
      font_family: homeCfg?.font_family || 'inherit',
      products_per_cat: homeCfg?.products_per_cat ?? homeCfg?.products_per_category ?? 4,
      products_cols: homeCfg?.products_cols ?? 4,
      policies_cols: homeCfg?.policies_cols ?? 4,
      banners_cols: homeCfg?.banners_cols ?? 2,
      categories_title: homeCfg?.categories_title || 'Khám Phá Danh Mục',
      categories_subtitle: homeCfg?.categories_subtitle || 'Đầy đủ các dòng thức ăn hạt, pate thơm ngon, cát vệ sinh và phụ kiện cho mèo',
      categories_cols: homeCfg?.categories_cols ?? 4,
      categories_limit: homeCfg?.categories_limit ?? CATEGORIES.length,
      categories_hidden: Array.isArray(homeCfg?.categories_hidden) ? homeCfg.categories_hidden : [],
      vendors_title: homeCfg?.vendors_title || '🏬 Gian Hàng Nổi Bật',
      vendors_badge: homeCfg?.vendors_badge !== undefined ? homeCfg.vendors_badge : 'Chính hãng',
      vendors_show_all: homeCfg?.vendors_show_all !== false,
      vendors_limit: homeCfg?.vendors_limit ?? 6,
      vendors_layout: homeCfg?.vendors_layout || 'scroll',
      hidden_categories: Array.isArray(homeCfg?.hidden_categories) ? homeCfg.hidden_categories : [],
      blog_count: homeCfg?.blog_count ?? 4,
      blog_cols: homeCfg?.blog_cols ?? 3,
      blog_category: homeCfg?.blog_category || 'all',
      promo_badge: homeCfg?.promo_badge || '🎁 Ưu đãi dành cho Sen mới',
      promo_title: homeCfg?.promo_title || 'Săn Deal Hạt, Pate & Phụ Kiện Chính Hãng — Giao Hỏa Tốc 2H!',
      promo_subtitle: homeCfg?.promo_subtitle || 'Áp dụng đồng thời Voucher Sàn + Voucher Shop + Freeship ngay trong giỏ hàng.',
      promo_btn_text: homeCfg?.promo_btn_text || 'Khám phá ưu đãi →',
      promo_btn_link: homeCfg?.promo_btn_link || '/products',
      promo_hidden: Boolean(homeCfg?.promo_hidden),
    });
  };

  useEffect(() => {
    if (externalEditId) {
      openQuickEdit(externalEditId);
      onClearExternalEdit?.();
    }
  }, [externalEditId]);

  const persistHomeConfig = async (nextHomeCfg: Record<string, any>) => {
    setSaveState('saving');
    setSaveError(null);
    try {
      const topPrimary = nextHomeCfg?.accent_color || nextHomeCfg?.primary_color;
      const res = await fetch('/api/admin/site-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(topPrimary ? { primary_color: topPrimary } : {}),
          pages_config: { home: nextHomeCfg },
        }),
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(errBody || `HTTP ${res.status}`);
      }
      setSaveState('saved');
      if (isIframe && window.parent) {
        window.parent.postMessage({ type: 'MEOCUNG_INLINE_UPDATED', home: nextHomeCfg }, '*');
      }
      setTimeout(() => setSaveState('idle'), 2500);
    } catch (err: any) {
      setSaveState('error');
      setSaveError(err?.message || 'Không thể lưu thay đổi');
    }
  };

  const moveSection = (id: string, dir: -1 | 1) => {
    const idx = sections.findIndex((s) => s.id === id);
    if (idx < 0) return;
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    onUpdateSections(next);
    persistHomeConfig({ ...homeCfg, sections: next });
  };

  const toggleSection = (id: string) => {
    const next = sections.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s));
    onUpdateSections(next);
    persistHomeConfig({ ...homeCfg, sections: next });
  };

  const handleDraftChange = (patch: Record<string, any>) => {
    const nextDraft = { ...draft, ...patch };
    setDraft(nextDraft);
    // Live update canvas immediately as you type in the right drawer (ApostropheCMS-style)
    onUpdateCfg(patch);
  };

  const handleSiteDraftChange = (patch: Record<string, any>) => {
    const next = { ...siteDraft, ...patch };
    setSiteDraft(next);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('meocung-site-update', {
          detail: {
            site_name: next.site_name,
            tagline: next.tagline,
            logo_emoji: next.logo_emoji,
            top_notice: next.top_notice,
            hotline: next.hotline,
            shipping_badge: next.shipping_badge,
            navbar_links: next.navbar_links,
            footer_about: next.footer_about,
            address: next.address,
            footer_copyright: next.footer_copyright,
            pages_config: {
              footer: {
                col2_title: next.footer_col2_title,
                col3_title: next.footer_col3_title,
                col4_title: next.footer_col4_title,
                col4_desc: next.footer_col4_desc,
              },
            },
          },
        })
      );
    }
  };

  const saveQuickEdit = async () => {
    if (editingId === 'header_nav' || editingId === 'footer') {
      setSaveState('saving');
      setSaveError(null);
      try {
        const res = await fetch('/api/admin/site-settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            site_name: siteDraft.site_name,
            tagline: siteDraft.tagline,
            logo_emoji: siteDraft.logo_emoji,
            top_notice: siteDraft.top_notice,
            hotline: siteDraft.hotline,
            shipping_badge: siteDraft.shipping_badge,
            navbar_links: siteDraft.navbar_links,
            footer_about: siteDraft.footer_about,
            address: siteDraft.address,
            footer_copyright: siteDraft.footer_copyright,
            pages_config: {
              home: homeCfg,
              footer: {
                col2_title: siteDraft.footer_col2_title,
                col3_title: siteDraft.footer_col3_title,
                col4_title: siteDraft.footer_col4_title,
                col4_desc: siteDraft.footer_col4_desc,
              },
            },
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setSaveState('saved');
        setTimeout(() => setSaveState('idle'), 2500);
        setEditingId(null);
      } catch (err: any) {
        setSaveState('error');
        setSaveError(err?.message || 'Không thể lưu Header/Footer');
      }
      return;
    }
    const nextHomeCfg = { ...homeCfg, ...draft };
    onUpdateCfg(draft);
    await persistHomeConfig(nextHomeCfg);
    setEditingId(null);
  };

  if (!canEdit) return null;

  const effectiveSave = saveState !== 'idle' ? saveState : externalSaveState;
  const hiddenSections = sections.filter((s) => s.visible === false);

  return (
    <>
      {/* 1. Ultra-compact Floating Visual Editor Pill (bottom-left, never overlaps Navbar or content) */}
      <div data-visual-editor-ui="true" className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 text-xs">
        {editMode && showHiddenMenu && hiddenSections.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-violet-200 bg-white/95 px-3 py-2 shadow-xl backdrop-blur">
            <span className="font-bold text-gray-500 text-[11px] mr-1">Khối đang ẩn:</span>
            {hiddenSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => toggleSection(sec.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 hover:bg-violet-100 px-2 py-0.5 font-bold text-violet-700 text-[11px] cursor-pointer transition"
              >
                <span>➕</span>
                <span>{SECTION_LABELS[sec.id] || sec.id}</span>
              </button>
            ))}
          </div>
        )}

        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-violet-200 bg-white/95 px-3 py-1.5 shadow-xl backdrop-blur">
          <span className="inline-flex items-center gap-1.5 font-black text-violet-700">
            <span className="w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center text-[10px]">✦</span>
            <span className="hidden sm:inline">Visual Editor</span>
          </span>

          {effectiveSave === 'saving' && (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold text-[10px] uppercase">
              ⏳ Saving...
            </span>
          )}
          {effectiveSave === 'saved' && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px] uppercase">
              ✓ Saved
            </span>
          )}
          {effectiveSave === 'error' && (
            <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[10px]" title={saveError || ''}>
              ❌ Lỗi
            </span>
          )}

          {editMode && (
            <>
              <button
                type="button"
                onClick={() => openQuickEdit('pages')}
                className="px-2.5 py-1 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] cursor-pointer transition shadow-xs"
                title="Tạo trang mới từ đầu hoặc quản lý các trang đã tạo"
              >
                📄 Tạo trang
              </button>
              <button
                type="button"
                onClick={() => openQuickEdit('theme')}
                className="px-2.5 py-1 rounded-full bg-violet-50 hover:bg-violet-100 text-violet-700 font-bold text-[11px] cursor-pointer transition border border-violet-200"
                title="Đổi font chữ, màu chữ, màu nền, số cột"
              >
                🎨 Giao diện
              </button>
              <button
                type="button"
                onClick={() => openQuickEdit('header_nav')}
                className="px-2.5 py-1 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-[11px] cursor-pointer transition border border-sky-200"
                title="Chỉnh Header, Logo, Top Notice và các mục Navbar"
              >
                🧭 Header/Nav
              </button>
              <button
                type="button"
                onClick={() => openQuickEdit('footer')}
                className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] cursor-pointer transition border border-emerald-200"
                title="Chỉnh chân trang Footer"
              >
                🦶 Footer
              </button>
              <button
                type="button"
                disabled={!canUndo}
                onClick={() => onUndo?.()}
                className="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] cursor-pointer transition border border-amber-200 disabled:opacity-40 disabled:cursor-not-allowed"
                title="Trở về bước trước đó (Undo)"
              >
                ↩️ Trở về{undoCount > 0 ? ` (${undoCount})` : ''}
              </button>
            </>
          )}

          {editMode && hiddenSections.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHiddenMenu((v) => !v)}
              className="px-2 py-1 rounded-full bg-violet-50 hover:bg-violet-100 text-violet-700 font-bold text-[11px] cursor-pointer transition"
            >
              ➕ Khối ẩn ({hiddenSections.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={`px-3 py-1 rounded-full font-bold text-[11px] transition cursor-pointer border ${
              editMode
                ? 'bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-200'
                : 'bg-violet-600 text-white border-violet-600 hover:bg-violet-700'
            }`}
          >
            {editMode ? 'Preview' : '✏️ Edit'}
          </button>

          {editMode && (
            <button
              type="button"
              onClick={() => persistHomeConfig({ ...homeCfg, sections })}
              className="px-3 py-1 rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-[11px] shadow-xs transition cursor-pointer"
            >
              Update
            </button>
          )}
        </div>
      </div>

      {/* 2. Right-Side Slide-Over Drawer (ApostropheCMS Edit Hero / Block Drawer) */}
      {editingId && (
        <div data-visual-editor-ui="true" className="fixed top-4 right-4 bottom-4 z-[60] w-full max-w-md bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col text-gray-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/70">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600">Edit Block</span>
              <h3 className="text-base font-black text-gray-900">
                Edit {SECTION_LABELS[editingId] || editingId}
              </h3>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => moveSection(editingId, -1)}
                className="px-2 py-1 rounded border border-gray-200 bg-white text-xs font-bold hover:bg-gray-100 cursor-pointer"
                title="Đẩy lên"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => moveSection(editingId, 1)}
                className="px-2 py-1 rounded border border-gray-200 bg-white text-xs font-bold hover:bg-gray-100 cursor-pointer"
                title="Đẩy xuống"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="ml-1 px-2 py-1 text-gray-400 hover:text-gray-800 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            {editingId === 'pages' && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-violet-200 bg-violet-50/50 p-4 space-y-3">
                  <div className="font-black text-violet-800 text-sm">➕ Tạo trang mới từ đầu</div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Tiêu đề trang *</label>
                    <input
                      type="text"
                      value={newPageTitle}
                      placeholder="VD: Giới Thiệu, Khuyến Mãi Tết, Tuyển Dụng..."
                      onChange={(e) => {
                        const v = e.target.value;
                        setNewPageTitle(v);
                        const autoSlug = v
                          .normalize('NFD')
                          .replace(/[\u0300-\u036f]/g, '')
                          .replace(/đ/g, 'd')
                          .replace(/Đ/g, 'd')
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-+|-+$/g, '');
                        setNewPageSlug(autoSlug);
                      }}
                      className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 font-bold outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Đường dẫn (Slug)</label>
                    <div className="flex items-center rounded-xl border border-gray-200 bg-white overflow-hidden">
                      <span className="px-2.5 py-2 bg-gray-100 text-gray-500 font-mono text-[11px]">/p/</span>
                      <input
                        type="text"
                        value={newPageSlug}
                        placeholder="gioi-thieu"
                        onChange={(e) => setNewPageSlug(e.target.value)}
                        className="flex-1 px-2.5 py-2 font-mono text-[11px] outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Bắt đầu từ mẫu</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'blank', label: '⬜ Trang trắng' },
                        { id: 'about', label: '🏢 Giới thiệu' },
                        { id: 'promo', label: '🔥 Landing Sale' },
                      ].map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setNewPageTemplate(tpl.id as any)}
                          className={`py-2 px-1.5 rounded-xl font-bold border text-[11px] cursor-pointer transition ${
                            newPageTemplate === tpl.id
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {pageError && <div className="text-rose-600 font-bold text-[11px]">⚠️ {pageError}</div>}
                  <button
                    type="button"
                    disabled={creatingPage || !newPageTitle.trim()}
                    onClick={async () => {
                      setCreatingPage(true);
                      setPageError(null);
                      try {
                        const res = await fetch('/api/pages', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            title: newPageTitle.trim(),
                            slug: newPageSlug.trim(),
                            template: newPageTemplate,
                            status: 'draft',
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data?.error || 'Không thể tạo trang');
                        window.location.href = `/p/${data.page.slug}?edit=1`;
                      } catch (err: any) {
                        setPageError(err?.message || 'Lỗi tạo trang');
                      } finally {
                        setCreatingPage(false);
                      }
                    }}
                    className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold shadow-sm disabled:opacity-50 cursor-pointer transition"
                  >
                    {creatingPage ? '⏳ Đang tạo trang...' : '✨ Tạo & Mở trình dựng trang ngay'}
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="font-black text-gray-800">📚 Các trang đã tạo ({customPages.length})</div>
                  {customPages.length === 0 ? (
                    <div className="text-gray-400 text-center py-6 rounded-2xl border border-dashed border-gray-200">
                      Chưa có trang tùy chỉnh nào. Hãy tạo trang đầu tiên ở trên!
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {customPages.map((pg) => (
                        <div key={pg.id} className="rounded-xl border border-gray-200 bg-white p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-gray-900 truncate">{pg.title}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="font-mono text-[10px] text-gray-500">/p/{pg.slug}</span>
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${pg.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                                {pg.status === 'published' ? 'Published' : 'Draft'}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={`/p/${pg.slug}?edit=1`}
                              className="px-2.5 py-1 rounded-lg bg-violet-100 text-violet-700 font-bold text-[11px] hover:bg-violet-200"
                            >
                              ✏️ Sửa
                            </a>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm(`Xóa trang "${pg.title}"?`)) return;
                                await fetch(`/api/pages/${encodeURIComponent(pg.slug)}`, { method: 'DELETE' });
                                setCustomPages((prev) => prev.filter((x) => x.slug !== pg.slug));
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 font-bold text-[11px] hover:bg-rose-100 cursor-pointer"
                              title="Xóa trang"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {editingId === 'header_nav' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Thông báo trên cùng (Top Notice)</label>
                  <input
                    type="text"
                    value={siteDraft.top_notice || ''}
                    onChange={(e) => handleSiteDraftChange({ top_notice: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2 space-y-1">
                    <label className="font-bold text-gray-700">Tên thương hiệu</label>
                    <input
                      type="text"
                      value={siteDraft.site_name || ''}
                      onChange={(e) => handleSiteDraftChange({ site_name: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Icon Logo</label>
                    <input
                      type="text"
                      value={siteDraft.logo_emoji || ''}
                      onChange={(e) => handleSiteDraftChange({ logo_emoji: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-center outline-none focus:border-violet-500"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Khẩu hiệu dưới logo (Tagline)</label>
                  <input
                    type="text"
                    value={siteDraft.tagline || ''}
                    onChange={(e) => handleSiteDraftChange({ tagline: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Hotline</label>
                    <input
                      type="text"
                      value={siteDraft.hotline || ''}
                      onChange={(e) => handleSiteDraftChange({ hotline: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Nhãn giao hàng Navbar</label>
                    <input
                      type="text"
                      value={siteDraft.shipping_badge || ''}
                      onChange={(e) => handleSiteDraftChange({ shipping_badge: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                    />
                  </div>
                </div>
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-gray-700">Các mục trên thanh Navbar</label>
                    <button
                      type="button"
                      onClick={() => {
                        const links = Array.isArray(siteDraft.navbar_links) ? siteDraft.navbar_links : [];
                        handleSiteDraftChange({ navbar_links: [...links, { label: 'Mục mới', href: '/products' }] });
                      }}
                      className="px-2 py-1 rounded-lg bg-violet-100 text-violet-700 font-bold text-[11px] hover:bg-violet-200 cursor-pointer"
                    >
                      ➕ Thêm mục
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(Array.isArray(siteDraft.navbar_links) ? siteDraft.navbar_links : []).map((item: any, idx: number, arr: any[]) => (
                      <div key={idx} className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 p-2">
                        <div className="flex-1 grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={item.label || ''}
                            placeholder="Tên hiển thị"
                            onChange={(e) => {
                              const next = arr.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x));
                              handleSiteDraftChange({ navbar_links: next });
                            }}
                            className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] font-bold outline-none focus:border-violet-500"
                          />
                          <input
                            type="text"
                            value={item.href || ''}
                            placeholder="/duong-dan"
                            onChange={(e) => {
                              const next = arr.map((x, i) => (i === idx ? { ...x, href: e.target.value } : x));
                              handleSiteDraftChange({ navbar_links: next });
                            }}
                            className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] font-mono outline-none focus:border-violet-500"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...arr];
                            const [m] = next.splice(idx, 1);
                            next.splice(idx - 1, 0, m);
                            handleSiteDraftChange({ navbar_links: next });
                          }}
                          className="px-1.5 py-1 rounded bg-white border border-gray-200 disabled:opacity-30 cursor-pointer"
                          title="Đẩy lên"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() => {
                            const next = [...arr];
                            const [m] = next.splice(idx, 1);
                            next.splice(idx + 1, 0, m);
                            handleSiteDraftChange({ navbar_links: next });
                          }}
                          className="px-1.5 py-1 rounded bg-white border border-gray-200 disabled:opacity-30 cursor-pointer"
                          title="Đẩy xuống"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = arr.filter((_, i) => i !== idx);
                            handleSiteDraftChange({ navbar_links: next });
                          }}
                          className="px-1.5 py-1 rounded bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                          title="Xóa"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {editingId === 'footer' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Giới thiệu cửa hàng (Cột 1)</label>
                  <textarea
                    rows={3}
                    value={siteDraft.footer_about || ''}
                    onChange={(e) => handleSiteDraftChange({ footer_about: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Địa chỉ cửa hàng</label>
                  <input
                    type="text"
                    value={siteDraft.address || ''}
                    onChange={(e) => handleSiteDraftChange({ address: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Tiêu đề Cột 2</label>
                    <input
                      type="text"
                      value={siteDraft.footer_col2_title || ''}
                      onChange={(e) => handleSiteDraftChange({ footer_col2_title: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Tiêu đề Cột 3</label>
                    <input
                      type="text"
                      value={siteDraft.footer_col3_title || ''}
                      onChange={(e) => handleSiteDraftChange({ footer_col3_title: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Tiêu đề Cột 4 (Đăng ký nhận tin)</label>
                  <input
                    type="text"
                    value={siteDraft.footer_col4_title || ''}
                    onChange={(e) => handleSiteDraftChange({ footer_col4_title: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Mô tả Cột 4</label>
                  <textarea
                    rows={2}
                    value={siteDraft.footer_col4_desc || ''}
                    onChange={(e) => handleSiteDraftChange({ footer_col4_desc: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Dòng bản quyền (Copyright)</label>
                  <input
                    type="text"
                    value={siteDraft.footer_copyright || ''}
                    onChange={(e) => handleSiteDraftChange({ footer_copyright: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
              </div>
            )}

            {editingId === 'theme' && (
              <>
                <div className="space-y-1.5">
                  <label className="font-bold text-gray-700">Chế độ Sáng / Tối (tự động đổi màu chữ &amp; nền)</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof document !== 'undefined') document.documentElement.classList.remove('dark-theme');
                        handleDraftChange({ theme_mode: 'light', bg_color: '#ffffff', text_color: '#111827' });
                      }}
                      className={`py-2.5 rounded-xl font-bold border cursor-pointer transition flex items-center justify-center gap-1.5 ${
                        (draft.theme_mode || 'light') === 'light'
                          ? 'bg-amber-50 text-amber-800 border-amber-400 ring-2 ring-amber-200'
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <span>☀️</span>
                      <span>Giao diện Sáng</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof document !== 'undefined') document.documentElement.classList.add('dark-theme');
                        handleDraftChange({ theme_mode: 'dark', bg_color: '#0f172a', text_color: '#f1f5f9' });
                      }}
                      className={`py-2.5 rounded-xl font-bold border cursor-pointer transition flex items-center justify-center gap-1.5 ${
                        draft.theme_mode === 'dark'
                          ? 'bg-slate-900 text-white border-violet-500 ring-2 ring-violet-300'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <span>🌙</span>
                      <span>Giao diện Tối</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-gray-700">Font chữ toàn trang</label>
                  <select
                    value={draft.font_family || 'inherit'}
                    onChange={(e) => handleDraftChange({ font_family: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 bg-white outline-none focus:border-violet-500"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-gray-700">Màu chủ đạo &amp; Hero</label>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        key={c.color}
                        type="button"
                        onClick={() => handleDraftChange({ accent_color: c.color, hero_bg_color: c.color, primary_color: c.color })}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer transition ${
                          draft.accent_color === c.color ? 'border-gray-900 scale-110' : 'border-white shadow-sm'
                        }`}
                        style={{ backgroundColor: c.color }}
                        title={c.name}
                      />
                    ))}
                    <input
                      type="color"
                      value={draft.accent_color || '#ff7f5c'}
                      onChange={(e) => handleDraftChange({ accent_color: e.target.value, hero_bg_color: e.target.value, primary_color: e.target.value })}
                      className="w-7 h-7 rounded-full cursor-pointer border border-gray-300 p-0"
                      title="Chọn màu tùy ý"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700 block text-[11px]">Màu nền trang</label>
                    <div className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-2 py-1.5">
                      <input
                        type="color"
                        value={draft.bg_color || '#ffffff'}
                        onChange={(e) => handleDraftChange({ bg_color: e.target.value })}
                        className="w-6 h-6 rounded cursor-pointer border-0 p-0"
                      />
                      <span className="text-[10px] font-mono text-gray-500">{draft.bg_color || '#ffffff'}</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700 block text-[11px]">Màu chữ trang</label>
                    <div className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-2 py-1.5">
                      <input
                        type="color"
                        value={draft.text_color || '#111827'}
                        onChange={(e) => handleDraftChange({ text_color: e.target.value })}
                        className="w-6 h-6 rounded cursor-pointer border-0 p-0"
                      />
                      <span className="text-[10px] font-mono text-gray-500">{draft.text_color || '#111827'}</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700 block text-[11px]">Màu chữ Hero</label>
                    <div className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-2 py-1.5">
                      <input
                        type="color"
                        value={draft.hero_text_color || '#ffffff'}
                        onChange={(e) => handleDraftChange({ hero_text_color: e.target.value })}
                        className="w-6 h-6 rounded cursor-pointer border-0 p-0"
                      />
                      <span className="text-[10px] font-mono text-gray-500">{draft.hero_text_color || '#ffffff'}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Cột Cam kết dịch vụ</label>
                    <div className="flex gap-1">
                      {[2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => handleDraftChange({ policies_cols: n })}
                          className={`flex-1 py-1.5 rounded-lg font-bold border cursor-pointer ${
                            Number(draft.policies_cols || 4) === n
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {n} cột
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Cột Sản phẩm / hàng</label>
                    <div className="flex gap-1">
                      {[2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => handleDraftChange({ products_cols: n })}
                          className={`flex-1 py-1.5 rounded-lg font-bold border cursor-pointer ${
                            Number(draft.products_cols || 4) === n
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {n} cột
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => {
                      onResetTheme?.();
                      setEditingId(null);
                    }}
                    className="w-full py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer transition"
                  >
                    ↺ Khôi phục giao diện &amp; bố cục mặc định
                  </button>
                </div>
              </>
            )}

            {editingId === 'hero' && (
              <>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Badge (Nhãn nhỏ)</label>
                  <input
                    type="text"
                    value={draft.hero_badge || ''}
                    onChange={(e) => handleDraftChange({ hero_badge: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Text Content — Tiêu đề lớn Hero</label>
                  <input
                    type="text"
                    value={draft.hero_title || ''}
                    onChange={(e) => handleDraftChange({ hero_title: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Mô tả phụ</label>
                  <textarea
                    rows={3}
                    value={draft.hero_subtitle || ''}
                    onChange={(e) => handleDraftChange({ hero_subtitle: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 space-y-3">
                  <div className="font-bold text-gray-800">Button Link (Nút bấm Hero)</div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-gray-600">Link Text</label>
                    <input
                      type="text"
                      value={draft.hero_btn_text || ''}
                      onChange={(e) => handleDraftChange({ hero_btn_text: e.target.value })}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-gray-600">URL for custom link</label>
                    <input
                      type="text"
                      value={draft.hero_btn_link || ''}
                      onChange={(e) => handleDraftChange({ hero_btn_link: e.target.value })}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 outline-none focus:border-violet-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Màu nền Hero</label>
                    <input
                      type="color"
                      value={draft.hero_bg_color || '#ff7f5c'}
                      onChange={(e) => handleDraftChange({ hero_bg_color: e.target.value })}
                      className="w-full h-9 rounded-xl border border-gray-200 cursor-pointer p-1"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Màu chữ Hero</label>
                    <input
                      type="color"
                      value={draft.hero_text_color || '#ffffff'}
                      onChange={(e) => handleDraftChange({ hero_text_color: e.target.value })}
                      className="w-full h-9 rounded-xl border border-gray-200 cursor-pointer p-1"
                    />
                  </div>
                </div>
              </>
            )}

            {(editingId === 'products' || editingId === 'category_products') && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Số sản phẩm mỗi danh mục (1-20)</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={draft.products_per_cat}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(20, Number(e.target.value) || 4));
                      handleDraftChange({ products_per_cat: val, products_per_category: val });
                    }}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Số cột hiển thị trên mỗi hàng</label>
                  <div className="flex gap-1.5">
                    {[2, 3, 4].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleDraftChange({ products_cols: n })}
                        className={`flex-1 py-2 rounded-xl font-bold border cursor-pointer transition ${
                          Number(draft.products_cols || 4) === n
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        {n} cột
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <label className="font-bold text-gray-700 block">Bật / Tắt từng danh mục hiển thị</label>
                  <div className="space-y-1.5">
                    {CATEGORIES.map((cat) => {
                      const hiddenList: string[] = Array.isArray(draft.hidden_categories) ? draft.hidden_categories : [];
                      const isHidden = hiddenList.includes(cat.slug);
                      const toggle = () => {
                        const next = isHidden
                          ? hiddenList.filter((s) => s !== cat.slug)
                          : [...hiddenList, cat.slug];
                        handleDraftChange({ hidden_categories: next });
                      };
                      return (
                        <div
                          key={cat.slug}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 transition ${
                            isHidden ? 'bg-gray-50 border-gray-200 text-gray-400' : 'bg-white border-violet-200 text-gray-900'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-bold">
                            <span>{cat.icon}</span>
                            <span className={isHidden ? 'line-through' : ''}>{cat.name}</span>
                          </span>
                          <button
                            type="button"
                            onClick={toggle}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                              isHidden
                                ? 'bg-gray-200 text-gray-600 hover:bg-violet-600 hover:text-white'
                                : 'bg-violet-100 text-violet-700 hover:bg-rose-100 hover:text-rose-700'
                            }`}
                          >
                            {isHidden ? '➕ Đang ẩn' : '👁️ Đang hiện'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {editingId === 'blog' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Số bài viết hiển thị (1-12)</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={draft.blog_count}
                    onChange={(e) => handleDraftChange({ blog_count: Math.max(1, Math.min(12, Number(e.target.value) || 4)) })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Số cột bài viết phía dưới</label>
                  <div className="flex gap-1.5">
                    {[2, 3, 4].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleDraftChange({ blog_cols: n })}
                        className={`flex-1 py-2 rounded-xl font-bold border cursor-pointer transition ${
                          Number(draft.blog_cols || 3) === n
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        {n} cột
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Lọc theo danh mục bài viết</label>
                  <select
                    value={draft.blog_category || 'all'}
                    onChange={(e) => handleDraftChange({ blog_category: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 bg-white outline-none focus:border-violet-500"
                  >
                    <option value="all">Tất cả danh mục</option>
                    {blogCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-3 border-t border-gray-100 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-800">Banner Ưu đãi Săn Deal</span>
                    <button
                      type="button"
                      onClick={() => handleDraftChange({ promo_hidden: !draft.promo_hidden })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        draft.promo_hidden ? 'bg-gray-200 text-gray-600' : 'bg-violet-100 text-violet-700'
                      }`}
                    >
                      {draft.promo_hidden ? '➕ Đang ẩn' : '👁️ Đang hiện'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={draft.promo_badge || ''}
                    placeholder="Nhãn ưu đãi"
                    onChange={(e) => handleDraftChange({ promo_badge: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-1.5 outline-none focus:border-violet-500"
                  />
                  <input
                    type="text"
                    value={draft.promo_title || ''}
                    placeholder="Tiêu đề banner"
                    onChange={(e) => handleDraftChange({ promo_title: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-1.5 font-bold outline-none focus:border-violet-500"
                  />
                  <textarea
                    rows={2}
                    value={draft.promo_subtitle || ''}
                    placeholder="Mô tả phụ"
                    onChange={(e) => handleDraftChange({ promo_subtitle: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-1.5 outline-none focus:border-violet-500"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={draft.promo_btn_text || ''}
                      placeholder="Chữ nút bấm"
                      onChange={(e) => handleDraftChange({ promo_btn_text: e.target.value })}
                      className="rounded-xl border border-gray-200 px-3 py-1.5 outline-none focus:border-violet-500"
                    />
                    <input
                      type="text"
                      value={draft.promo_btn_link || ''}
                      placeholder="/products"
                      onChange={(e) => handleDraftChange({ promo_btn_link: e.target.value })}
                      className="rounded-xl border border-gray-200 px-3 py-1.5 font-mono outline-none focus:border-violet-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {editingId === 'banners' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Số cột Banner khuyến mãi</label>
                  <div className="flex gap-1.5">
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleDraftChange({ banners_cols: n })}
                        className={`flex-1 py-2 rounded-xl font-bold border cursor-pointer transition ${
                          Number(draft.banners_cols || 2) === n
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        {n} cột
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-gray-600 leading-relaxed">
                  Bạn có thể <strong>cầm kéo thả từng card Banner sang trái/phải</strong> hoặc bấm mũi tên <strong>← / →</strong> ngay góc trên mỗi card để đổi vị trí cho nhau!
                </p>
              </div>
            )}

            {editingId === 'categories' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Tiêu đề khối</label>
                  <input
                    type="text"
                    value={draft.categories_title || ''}
                    onChange={(e) => handleDraftChange({ categories_title: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Mô tả phụ</label>
                  <textarea
                    rows={2}
                    value={draft.categories_subtitle || ''}
                    onChange={(e) => handleDraftChange({ categories_subtitle: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Số cột hiển thị</label>
                    <div className="flex gap-1">
                      {[2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => handleDraftChange({ categories_cols: n })}
                          className={`flex-1 py-1.5 rounded-lg font-bold border cursor-pointer ${
                            Number(draft.categories_cols || 4) === n
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Số lượng tối đa</label>
                    <input
                      type="number"
                      min={1}
                      max={CATEGORIES.length}
                      value={draft.categories_limit ?? CATEGORIES.length}
                      onChange={(e) =>
                        handleDraftChange({
                          categories_limit: Math.max(1, Math.min(CATEGORIES.length, Number(e.target.value) || CATEGORIES.length)),
                        })
                      }
                      className="w-full rounded-xl border border-gray-200 px-3 py-1.5 outline-none focus:border-violet-500"
                    />
                  </div>
                </div>
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <label className="font-bold text-gray-700 block">Hiện / Ẩn từng danh mục</label>
                  <div className="space-y-1.5">
                    {CATEGORIES.map((cat) => {
                      const hiddenList: string[] = Array.isArray(draft.categories_hidden) ? draft.categories_hidden : [];
                      const isHidden = hiddenList.includes(cat.slug);
                      const toggle = () => {
                        const next = isHidden
                          ? hiddenList.filter((s) => s !== cat.slug)
                          : [...hiddenList, cat.slug];
                        handleDraftChange({ categories_hidden: next });
                      };
                      return (
                        <div
                          key={cat.slug}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 transition ${
                            isHidden ? 'bg-gray-50 border-gray-200 text-gray-400' : 'bg-white border-violet-200 text-gray-900'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-bold">
                            <span>{cat.icon}</span>
                            <span className={isHidden ? 'line-through' : ''}>{cat.name}</span>
                          </span>
                          <button
                            type="button"
                            onClick={toggle}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                              isHidden
                                ? 'bg-gray-200 text-gray-600 hover:bg-violet-600 hover:text-white'
                                : 'bg-violet-100 text-violet-700 hover:bg-rose-100 hover:text-rose-700'
                            }`}
                          >
                            {isHidden ? '➕ Đang ẩn' : '👁️ Đang hiện'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {editingId === 'vendors' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Tiêu đề khối Gian hàng</label>
                  <input
                    type="text"
                    value={draft.vendors_title || ''}
                    onChange={(e) => handleDraftChange({ vendors_title: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Nhãn nhỏ bên cạnh (để trống để ẩn)</label>
                  <input
                    type="text"
                    value={draft.vendors_badge ?? ''}
                    placeholder="VD: Chính hãng, Đối tác uy tín..."
                    onChange={(e) => handleDraftChange({ vendors_badge: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-bold text-gray-700">Chế độ số lượng hiển thị</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDraftChange({ vendors_show_all: true })}
                      className={`py-2 rounded-xl font-bold border cursor-pointer transition ${
                        draft.vendors_show_all !== false
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      Hiện tất cả
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDraftChange({ vendors_show_all: false })}
                      className={`py-2 rounded-xl font-bold border cursor-pointer transition ${
                        draft.vendors_show_all === false
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      Giới hạn số lượng
                    </button>
                  </div>
                </div>
                {draft.vendors_show_all === false && (
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Số gian hàng hiển thị (1-30)</label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={draft.vendors_limit ?? 6}
                      onChange={(e) =>
                        handleDraftChange({
                          vendors_limit: Math.max(1, Math.min(30, Number(e.target.value) || 6)),
                        })
                      }
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="font-bold text-gray-700">Kiểu bố cục hiển thị</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDraftChange({ vendors_layout: 'scroll' })}
                      className={`py-2 rounded-xl font-bold border cursor-pointer transition ${
                        (draft.vendors_layout || 'scroll') === 'scroll'
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      ↔ Cuộn ngang
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDraftChange({ vendors_layout: 'grid' })}
                      className={`py-2 rounded-xl font-bold border cursor-pointer transition ${
                        draft.vendors_layout === 'grid'
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      ⊞ Lưới nhiều dòng
                    </button>
                  </div>
                </div>
              </div>
            )}

            {!['pages', 'theme', 'header_nav', 'footer', 'hero', 'vendors', 'banners', 'categories', 'products', 'category_products', 'blog'].includes(editingId) && (
              <p className="text-gray-600 leading-relaxed">
                Bạn có thể kéo thả trực tiếp khối này trên trang (hoặc dùng chế độ <strong>EDIT COLUMNS</strong> đối với khối 4 cột Cam kết dịch vụ) để đổi vị trí cột và nội dung tại chỗ.
              </p>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-700 hover:bg-gray-100 cursor-pointer"
            >
              {editingId === 'pages' ? 'Đóng' : 'Cancel'}
            </button>
            {editingId !== 'pages' && (
              <button
                type="button"
                onClick={saveQuickEdit}
                className="px-5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                Save {SECTION_LABELS[editingId] || 'Block'}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
