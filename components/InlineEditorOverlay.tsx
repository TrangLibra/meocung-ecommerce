'use client';

import React, { useEffect, useState } from 'react';

export interface InlineSectionItem {
  id: string;
  label?: string;
  visible: boolean;
}

interface InlineEditorOverlayProps {
  homeCfg: any;
  activeBanner?: any;
  sections: InlineSectionItem[];
  externalEditId?: string | null;
  externalSaveState?: 'idle' | 'saving' | 'saved';
  onClearExternalEdit?: () => void;
  onEditModeChange?: (active: boolean) => void;
  onUpdateCfg: (patch: Record<string, any>) => void;
  onUpdateSections: (next: InlineSectionItem[]) => void;
}

const SECTION_LABELS: Record<string, string> = {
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
  externalEditId,
  externalSaveState = 'idle',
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
  const [barDragId, setBarDragId] = useState<string | null>(null);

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
    setDraft({
      hero_badge: homeCfg?.hero_badge || activeBanner?.badge || '🐾 Mèo Cưng Pet Shop TP.HCM',
      hero_title: homeCfg?.hero_title || activeBanner?.title || 'Thức Ăn & Cẩm Nang Chăm Sóc Mèo Cưng Hoàn Hảo',
      hero_subtitle: homeCfg?.hero_subtitle || activeBanner?.subtitle || '',
      hero_btn_text: homeCfg?.hero_btn_text || activeBanner?.buttonText || 'Khám phá sản phẩm',
      hero_btn_link: homeCfg?.hero_btn_link || activeBanner?.buttonLink || '/products',
      products_per_cat: homeCfg?.products_per_cat ?? 4,
      blog_count: homeCfg?.blog_count ?? 4,
      promo_title: homeCfg?.promo_title || 'Săn Deal Hạt, Pate & Phụ Kiện Chính Hãng — Giao Hỏa Tốc 2H!',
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
      const res = await fetch('/api/admin/site-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pages_config: { home: nextHomeCfg } }),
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

  const saveQuickEdit = async () => {
    const nextHomeCfg = { ...homeCfg, ...draft };
    onUpdateCfg(draft);
    await persistHomeConfig(nextHomeCfg);
    setEditingId(null);
  };

  if (!canEdit) return null;

  const effectiveSave = saveState !== 'idle' ? saveState : externalSaveState;

  return (
    <>
      {/* 1. ApostropheCMS-style Top Sticky Admin Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-12 bg-white/95 backdrop-blur border-b border-gray-200 px-4 flex items-center justify-between shadow-sm text-xs">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-black text-violet-700">
            <span className="w-6 h-6 rounded-lg bg-violet-600 text-white flex items-center justify-center text-[11px]">✦</span>
            <span>Mèo Cưng Visual Editor</span>
          </span>
          <span className="hidden sm:inline text-gray-300">|</span>
          <span className="hidden sm:inline font-semibold text-gray-700">Trang Chủ — {editMode ? 'Đang sửa trực tiếp' : 'Xem trước'}</span>
          {effectiveSave === 'saving' && (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold text-[10px] uppercase tracking-wider">
              ⏳ SAVING DOCUMENT...
            </span>
          )}
          {effectiveSave === 'saved' && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px] uppercase tracking-wider">
              ✓ DOCUMENT SAVED
            </span>
          )}
          {effectiveSave === 'error' && (
            <span className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[10px]" title={saveError || ''}>
              ❌ Lỗi lưu
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={`px-3.5 py-1.5 rounded-lg font-bold transition cursor-pointer border ${
              editMode
                ? 'bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-200'
                : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-50'
            }`}
          >
            {editMode ? 'Preview' : 'Edit'}
          </button>
          <button
            type="button"
            onClick={() => persistHomeConfig({ ...homeCfg, sections })}
            className="px-4 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-bold shadow-sm transition cursor-pointer"
          >
            Update
          </button>
        </div>
      </div>

      {/* 2. Bottom Draggable Block Dock (only in Edit Mode) */}
      {editMode && (
        <div className="fixed bottom-4 left-4 right-20 z-40 flex flex-wrap items-center gap-1.5 rounded-2xl border border-violet-200 bg-white/95 px-3 py-2 text-xs text-gray-800 shadow-2xl backdrop-blur">
          <span className="font-black text-violet-700 mr-1">⋮⋮ Khối trang chủ:</span>
          {sections.map((sec, idx) => (
            <div
              key={sec.id}
              draggable
              onDragStart={() => setBarDragId(sec.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (!barDragId || barDragId === sec.id) return;
                const from = sections.findIndex((s) => s.id === barDragId);
                const to = sections.findIndex((s) => s.id === sec.id);
                if (from < 0 || to < 0) return;
                const next = [...sections];
                const [moved] = next.splice(from, 1);
                next.splice(to, 0, moved);
                onUpdateSections(next);
                persistHomeConfig({ ...homeCfg, sections: next });
                setBarDragId(null);
              }}
              onDragEnd={() => setBarDragId(null)}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 border cursor-grab active:cursor-grabbing transition ${
                sec.visible
                  ? 'border-violet-200 bg-violet-50/70 text-gray-900 hover:border-violet-400'
                  : 'border-gray-200 bg-gray-100 text-gray-400 line-through'
              }`}
            >
              <span className="text-violet-500 select-none">⋮⋮</span>
              <button
                type="button"
                onClick={() => openQuickEdit(sec.id)}
                className="font-bold hover:text-violet-700 cursor-pointer"
              >
                {SECTION_LABELS[sec.id] || sec.id}
              </button>
              <button
                type="button"
                onClick={() => toggleSection(sec.id)}
                className="ml-0.5 text-[11px] cursor-pointer"
                title={sec.visible ? 'Ẩn khối' : 'Hiện khối'}
              >
                {sec.visible ? '👁️' : '➕'}
              </button>
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveSection(sec.id, -1)}
                className="disabled:opacity-25 cursor-pointer"
                title="Lên"
              >
                ↑
              </button>
              <button
                type="button"
                disabled={idx === sections.length - 1}
                onClick={() => moveSection(sec.id, 1)}
                className="disabled:opacity-25 cursor-pointer"
                title="Xuống"
              >
                ↓
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 3. Right-Side Slide-Over Drawer (ApostropheCMS Edit Hero / Block Drawer) */}
      {editingId && (
        <div className="fixed top-12 right-0 bottom-0 z-50 w-full max-w-md bg-white border-l border-gray-200 shadow-2xl flex flex-col text-gray-900">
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
              </>
            )}

            {(editingId === 'products' || editingId === 'category_products') && (
              <div className="space-y-1">
                <label className="font-bold text-gray-700">Số sản phẩm mỗi danh mục (1-20)</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={draft.products_per_cat}
                  onChange={(e) => handleDraftChange({ products_per_cat: Number(e.target.value) || 4 })}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                />
              </div>
            )}

            {editingId === 'blog' && (
              <div className="space-y-1">
                <label className="font-bold text-gray-700">Số bài viết hiển thị (1-12)</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={draft.blog_count}
                  onChange={(e) => handleDraftChange({ blog_count: Number(e.target.value) || 4 })}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 outline-none focus:border-violet-500"
                />
              </div>
            )}

            {!['hero', 'products', 'category_products', 'blog'].includes(editingId) && (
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
              Cancel
            </button>
            <button
              type="button"
              onClick={saveQuickEdit}
              className="px-5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              Save {SECTION_LABELS[editingId] || 'Block'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
