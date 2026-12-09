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
  onClearExternalEdit?: () => void;
  onEditModeChange?: (active: boolean) => void;
  onUpdateCfg: (patch: Record<string, any>) => void;
  onUpdateSections: (next: InlineSectionItem[]) => void;
}

const SECTION_LABELS: Record<string, string> = {
  hero: 'Hero & Banner',
  trust: 'Cam kết dịch vụ',
  vendors: 'Gian hàng đối tác',
  categories: 'Danh mục sản phẩm',
  category_products: 'Sản phẩm theo danh mục',
  products: 'Sản phẩm nổi bật',
  news: 'Tin tức & Cẩm nang',
  promo: 'Banner quảng cáo',
};

export default function InlineEditorOverlay({
  homeCfg,
  activeBanner,
  sections,
  externalEditId,
  onClearExternalEdit,
  onEditModeChange,
  onUpdateCfg,
  onUpdateSections,
}: InlineEditorOverlayProps) {
  const [editMode, setEditMode] = useState(false);
  const [isIframe, setIsIframe] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [barDragId, setBarDragId] = useState<string | null>(null);

  useEffect(() => {
    onEditModeChange?.(canEdit && editMode);
  }, [canEdit, editMode, onEditModeChange]);

  useEffect(() => {
    if (externalEditId) {
      openQuickEdit(externalEditId);
      onClearExternalEdit?.();
    }
  }, [externalEditId]);

  const [canEdit, setCanEdit] = useState(false);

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

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const persistHomeConfig = async (nextHomeCfg: Record<string, any>) => {
    setSaveState('saving');
    setSaveError(null);
    try {
      const res = await fetch('/api/admin/site-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pages_config: { home: nextHomeCfg },
        }),
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(errBody || `HTTP ${res.status}`);
      }
      setSaveState('saved');
      if (isIframe && window.parent) {
        window.parent.postMessage(
          { type: 'MEOCUNG_INLINE_UPDATED', home: nextHomeCfg },
          '*'
        );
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
    showToast(`Đã lưu vị trí "${SECTION_LABELS[id] || id}"`);
  };

  const toggleSection = (id: string) => {
    const next = sections.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s));
    onUpdateSections(next);
    persistHomeConfig({ ...homeCfg, sections: next });
    const target = next.find((s) => s.id === id);
    showToast(`${target?.visible ? 'Đã hiện' : 'Đã ẩn'} & lưu "${SECTION_LABELS[id] || id}"`);
  };

  const openQuickEdit = (id: string) => {
    setEditingId(id);
    setDraft({
      hero_badge: homeCfg?.hero_badge || activeBanner?.badge || '🐾 Mèo Cưng Pet Shop TP.HCM',
      hero_title: homeCfg?.hero_title || activeBanner?.title || 'Thức Ăn & Cẩm Nang Chăm Sóc Mèo Cưng Hoàn Hảo',
      hero_subtitle: homeCfg?.hero_subtitle || activeBanner?.subtitle || '',
      hero_btn_text: homeCfg?.hero_btn_text || activeBanner?.buttonText || 'Khám phá sản phẩm',
      products_per_cat: homeCfg?.products_per_cat ?? 4,
      blog_count: homeCfg?.blog_count ?? 4,
      promo_title: homeCfg?.promo_title || 'Săn Deal Hạt, Pate & Phụ Kiện Chính Hãng — Giao Hỏa Tốc 2H!',
    });
  };

  const saveQuickEdit = async () => {
    const nextHomeCfg = { ...homeCfg, ...draft };
    onUpdateCfg(draft);
    setEditingId(null);
    await persistHomeConfig(nextHomeCfg);
    showToast('Đã lưu thay đổi vào Database!');
  };

  if (!canEdit) {
    return null;
  }

  if (!isIframe && !editMode) {
    return (
      <button
        type="button"
        onClick={() => setEditMode(true)}
        className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-slate-800 transition"
        title="Bật chế độ chỉnh sửa trực tiếp (Apostrophe-style)"
      >
        <span>✏️</span>
        <span>Sửa trực tiếp</span>
      </button>
    );
  }

  return (
    <>
      {/* Floating Bar */}
      <div className="fixed bottom-5 left-5 z-50 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs text-white shadow-2xl backdrop-blur">
        <span className="font-bold text-amber-400">⚡ Inline Editor</span>
        {saveState === 'saving' && (
          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] text-amber-300">⏳ Đang lưu...</span>
        )}
        {saveState === 'saved' && (
          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-300">✅ Đã lưu</span>
        )}
        {saveState === 'error' && (
          <span className="rounded bg-red-500/20 px-2 py-0.5 text-[11px] text-red-300" title={saveError || ''}>
            ❌ Lỗi lưu
          </span>
        )}
        <span className="text-slate-400">|</span>
        <div className="flex flex-wrap gap-1">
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
                showToast(`Đã kéo thả "${SECTION_LABELS[barDragId] || barDragId}"`);
              }}
              onDragEnd={() => setBarDragId(null)}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 border cursor-grab active:cursor-grabbing ${
                sec.visible
                  ? 'border-slate-700 bg-slate-800 text-white'
                  : 'border-slate-800 bg-slate-950 text-slate-500 line-through'
              }`}
            >
              <span className="text-amber-400 select-none" title="Kéo thả để đổi vị trí">⋮⋮</span>
              <button
                type="button"
                onClick={() => openQuickEdit(sec.id)}
                className="hover:text-amber-300 font-medium"
                title="Bấm để sửa nhanh khối này"
              >
                {SECTION_LABELS[sec.id] || sec.id}
              </button>
              <button
                type="button"
                onClick={() => toggleSection(sec.id)}
                className="ml-1 text-[11px] hover:text-sky-300"
                title={sec.visible ? 'Ẩn khối' : 'Hiện khối'}
              >
                {sec.visible ? '👁️' : '🚫'}
              </button>
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveSection(sec.id, -1)}
                className="disabled:opacity-30 hover:text-emerald-300"
                title="Đưa lên"
              >
                ⬆️
              </button>
              <button
                type="button"
                disabled={idx === sections.length - 1}
                onClick={() => moveSection(sec.id, 1)}
                className="disabled:opacity-30 hover:text-emerald-300"
                title="Đưa xuống"
              >
                ⬇️
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setEditMode(false)}
          className="ml-1 rounded-lg bg-slate-700 px-2 py-1 text-[11px] hover:bg-slate-600"
        >
          Đóng
        </button>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Quick Edit Modal */}
      {editingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 text-slate-900 shadow-2xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-2">
              <h3 className="text-base font-bold">
                ✏️ Sửa nhanh: {SECTION_LABELS[editingId] || editingId}
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => moveSection(editingId, -1)}
                  className="rounded-lg border px-2 py-1 text-xs font-semibold hover:bg-slate-100"
                  title="Đẩy khối này lên trên"
                >
                  ⬆️ Lên
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(editingId, 1)}
                  className="rounded-lg border px-2 py-1 text-xs font-semibold hover:bg-slate-100"
                  title="Đẩy khối này xuống dưới"
                >
                  ⬇️ Xuống
                </button>
                <button
                  type="button"
                  onClick={() => toggleSection(editingId)}
                  className="rounded-lg border px-2 py-1 text-xs font-semibold hover:bg-slate-100"
                  title="Ẩn / Hiện khối này"
                >
                  👁️ Ẩn/Hiện
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="ml-1 text-slate-400 hover:text-slate-700 font-bold"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              {editingId === 'hero' && (
                <>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">Nhãn nhỏ (Badge)</label>
                    <input
                      type="text"
                      value={draft.hero_badge}
                      onChange={(e) => setDraft({ ...draft, hero_badge: e.target.value })}
                      className="w-full rounded-lg border px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">Tiêu đề lớn Hero</label>
                    <input
                      type="text"
                      value={draft.hero_title}
                      onChange={(e) => setDraft({ ...draft, hero_title: e.target.value })}
                      className="w-full rounded-lg border px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">Mô tả phụ</label>
                    <textarea
                      rows={3}
                      value={draft.hero_subtitle}
                      onChange={(e) => setDraft({ ...draft, hero_subtitle: e.target.value })}
                      className="w-full rounded-lg border px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">Chữ trên nút bấm</label>
                    <input
                      type="text"
                      value={draft.hero_btn_text}
                      onChange={(e) => setDraft({ ...draft, hero_btn_text: e.target.value })}
                      className="w-full rounded-lg border px-3 py-2"
                    />
                  </div>
                </>
              )}

              {(editingId === 'products' || editingId === 'category_products') && (
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Số sản phẩm mỗi danh mục (1-20)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={draft.products_per_cat}
                    onChange={(e) =>
                      setDraft({ ...draft, products_per_cat: Number(e.target.value) || 4 })
                    }
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>
              )}

              {editingId === 'news' && (
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Số bài viết hiển thị (1-12)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={draft.blog_count}
                    onChange={(e) =>
                      setDraft({ ...draft, blog_count: Number(e.target.value) || 4 })
                    }
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>
              )}

              {editingId === 'promo' && (
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Tiêu đề Banner Quảng Cáo
                  </label>
                  <input
                    type="text"
                    value={draft.promo_title}
                    onChange={(e) => setDraft({ ...draft, promo_title: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>
              )}

              {!['hero', 'products', 'category_products', 'news', 'promo'].includes(editingId) && (
                <p className="text-slate-600">
                  Khối này hỗ trợ bật/tắt hiển thị và đổi thứ tự trực tiếp trên thanh công cụ bên dưới.
                </p>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={saveQuickEdit}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Áp dụng ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
