'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CATEGORIES, Product } from '@/lib/products';
import ProductCard from '@/components/ProductCard';
import { ArrowRight, Calendar } from 'lucide-react';

export interface PageBlock {
  id: string;
  type: 'hero' | 'richtext' | 'columns' | 'image_text' | 'cta' | 'products' | 'posts';
  data: Record<string, any>;
}

export interface CustomPageData {
  id: number;
  slug: string;
  title: string;
  description?: string;
  status: 'draft' | 'published';
  blocks: PageBlock[];
  theme?: Record<string, any>;
}

const WIDGET_CATALOG: Array<{ type: PageBlock['type']; icon: string; name: string; desc: string }> = [
  { type: 'hero', icon: '🎯', name: 'Hero Banner', desc: 'Banner mở đầu lớn kèm nút bấm CTA' },
  { type: 'richtext', icon: '📝', name: 'Rich Text / Văn bản', desc: 'Tiêu đề & đoạn nội dung giới thiệu' },
  { type: 'columns', icon: '▦', name: 'Lưới Cột / Cards', desc: '2, 3 hoặc 4 cột thẻ có thể đổi chỗ' },
  { type: 'image_text', icon: '🖼️', name: 'Ảnh & Chữ (2 cột)', desc: 'Bố cục ảnh trái/phải kèm nội dung' },
  { type: 'cta', icon: '🔥', name: 'Banner Khuyến Mãi (CTA)', desc: 'Dải kêu gọi hành động nổi bật' },
  { type: 'products', icon: '🛍️', name: 'Danh sách Sản phẩm', desc: 'Tự động lấy sản phẩm thật từ Supabase' },
  { type: 'posts', icon: '📰', name: 'Danh sách Bài viết', desc: 'Tự động lấy bài viết thật từ CMS' },
];

function createDefaultBlock(type: PageBlock['type']): PageBlock {
  const id = `blk_${type}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  switch (type) {
    case 'hero':
      return {
        id,
        type,
        data: {
          badge: '✨ TRANG MỚI',
          title: 'Tiêu Đề Nổi Bật Của Trang',
          subtitle: 'Bấm trực tiếp vào chữ để gõ sửa nội dung hoặc mở Drawer bên phải để tùy chỉnh màu sắc và nút bấm.',
          btnText: 'Khám phá ngay',
          btnLink: '/products',
          bgColor: '#ff7f5c',
          textColor: '#ffffff',
        },
      };
    case 'richtext':
      return {
        id,
        type,
        data: {
          heading: 'Tiêu đề đoạn văn bản',
          body: 'Nhập nội dung giới thiệu, câu chuyện thương hiệu, chính sách hoặc thông tin chi tiết tại đây. Bạn có thể bấm trực tiếp lên chữ để sửa ngay trên trang.',
        },
      };
    case 'columns':
      return {
        id,
        type,
        data: {
          cols: 3,
          items: [
            { icon: '⭐', title: 'Điểm nổi bật 1', text: 'Mô tả ngắn gọn giá trị cốt lõi hoặc dịch vụ của bạn.', bgColor: '#FAF7CA' },
            { icon: '⚡', title: 'Điểm nổi bật 2', text: 'Mô tả ngắn gọn lợi ích khách hàng nhận được.', bgColor: '#E3FFD3' },
            { icon: '💎', title: 'Điểm nổi bật 3', text: 'Cam kết chất lượng & bảo hành rõ ràng.', bgColor: '#E4E7FF' },
          ],
        },
      };
    case 'image_text':
      return {
        id,
        type,
        data: {
          imagePosition: 'left',
          imageUrl: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=900&auto=format&fit=crop&q=80',
          badge: '💡 GIỚI THIỆU',
          title: 'Khối Ảnh & Nội Dung Chuyên Nghiệp',
          body: 'Phù hợp cho trang giới thiệu doanh nghiệp, câu chuyện sản phẩm hoặc landing page sự kiện. Có thể đổi vị trí ảnh sang Trái hoặc Phải chỉ bằng 1 click.',
          btnText: 'Tìm hiểu thêm',
          btnLink: '/products',
        },
      };
    case 'cta':
      return {
        id,
        type,
        data: {
          badge: '🎁 ƯU ĐÃI ĐẶC BIỆT',
          title: 'Sẵn Sàng Trải Nghiệm Ngay Hôm Nay?',
          subtitle: 'Liên hệ ngay hoặc khám phá hàng trăm sản phẩm chính hãng với ưu đãi hấp dẫn.',
          btnText: 'Xem sản phẩm →',
          btnLink: '/products',
          bgColor: '#7c3aed',
        },
      };
    case 'products':
      return {
        id,
        type,
        data: {
          title: 'Sản Phẩm Nổi Bật',
          category: 'all',
          limit: 4,
          cols: 4,
        },
      };
    case 'posts':
      return {
        id,
        type,
        data: {
          title: 'Tin Tức & Cẩm Nang Mới Nhất',
          limit: 3,
          cols: 3,
        },
      };
  }
}

export default function CustomPageBuilder({
  initialPage,
  products,
  posts,
  startInEdit = false,
}: {
  initialPage: CustomPageData;
  products: Product[];
  posts: any[];
  startInEdit?: boolean;
}) {
  const router = useRouter();
  const [page, setPage] = useState<CustomPageData>(initialPage);
  const [canEdit, setCanEdit] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [history, setHistory] = useState<PageBlock[][]>([]);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [insertAtIdx, setInsertAtIdx] = useState<number | null>(null);
  const [dragBlockIdx, setDragBlockIdx] = useState<number | null>(null);
  const [dragOverBlockIdx, setDragOverBlockIdx] = useState<number | null>(null);
  const [navbarAdded, setNavbarAdded] = useState(false);
  const [pageSettingsOpen, setPageSettingsOpen] = useState(false);

  useEffect(() => {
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
      if (startInEdit) setEditMode(true);
      return;
    }
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const u = data?.user;
        const em = String(u?.email || '').toLowerCase();
        if (u && (u.role === 'admin' || em === 'admin@meocung.vn' || em === 'admin@gmail.com')) {
          setCanEdit(true);
          if (startInEdit) setEditMode(true);
        }
      })
      .catch(() => {});
  }, [startInEdit]);

  const persistPage = async (nextPage: CustomPageData) => {
    setSaveState('saving');
    try {
      const res = await fetch(`/api/pages/${encodeURIComponent(nextPage.slug)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: nextPage.title,
          description: nextPage.description,
          status: nextPage.status,
          blocks: nextPage.blocks,
          theme: nextPage.theme || {},
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSaveState('saved');
      setTimeout(() => setSaveState('idle'), 2000);
    } catch {
      setSaveState('error');
    }
  };

  const updateBlocks = (nextBlocks: PageBlock[], autoSave = true) => {
    setHistory((h) => [...h.slice(-24), page.blocks]);
    const nextPage = { ...page, blocks: nextBlocks };
    setPage(nextPage);
    if (autoSave) persistPage(nextPage);
  };

  const updateBlockData = (blockId: string, patch: Record<string, any>, autoSave = true) => {
    const nextBlocks = page.blocks.map((b) =>
      b.id === blockId ? { ...b, data: { ...b.data, ...patch } } : b
    );
    updateBlocks(nextBlocks, autoSave);
  };

  const addBlock = (type: PageBlock['type']) => {
    const newBlock = createDefaultBlock(type);
    const next = [...page.blocks];
    if (insertAtIdx !== null && insertAtIdx >= 0 && insertAtIdx <= next.length) {
      next.splice(insertAtIdx, 0, newBlock);
    } else {
      next.push(newBlock);
    }
    updateBlocks(next, true);
    setShowAddMenu(false);
    setInsertAtIdx(null);
    setEditingBlockId(newBlock.id);
  };

  const duplicateBlock = (idx: number) => {
    const src = page.blocks[idx];
    if (!src) return;
    const copy: PageBlock = {
      ...JSON.parse(JSON.stringify(src)),
      id: `blk_${src.type}_${Date.now().toString(36)}`,
    };
    const next = [...page.blocks];
    next.splice(idx + 1, 0, copy);
    updateBlocks(next, true);
  };

  const deleteBlock = (idx: number) => {
    const target = page.blocks[idx];
    const next = page.blocks.filter((_, i) => i !== idx);
    if (target && editingBlockId === target.id) setEditingBlockId(null);
    updateBlocks(next, true);
  };

  const moveBlock = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || to >= page.blocks.length) return;
    const next = [...page.blocks];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    updateBlocks(next, true);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prevBlocks = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    const nextPage = { ...page, blocks: prevBlocks };
    setPage(nextPage);
    persistPage(nextPage);
  };

  const handleTogglePublish = () => {
    const nextStatus: 'draft' | 'published' = page.status === 'published' ? 'draft' : 'published';
    const nextPage: CustomPageData = { ...page, status: nextStatus };
    setPage(nextPage);
    persistPage(nextPage);
  };

  const handleAttachToNavbar = async () => {
    try {
      const res = await fetch('/api/admin/site-settings', { cache: 'no-store' });
      const data = await res.json();
      const currentLinks = Array.isArray(data?.settings?.navbar_links) ? data.settings.navbar_links : [];
      const href = `/p/${page.slug}`;
      if (currentLinks.some((l: any) => l.href === href)) {
        setNavbarAdded(true);
        return;
      }
      const nextLinks = [...currentLinks, { label: page.title, href }];
      await fetch('/api/admin/site-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ navbar_links: nextLinks }),
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('meocung-site-update', { detail: { navbar_links: nextLinks } }));
      }
      setNavbarAdded(true);
      setTimeout(() => setNavbarAdded(false), 3000);
    } catch {}
  };

  const editingBlock = page.blocks.find((b) => b.id === editingBlockId) || null;
  const isEditing = canEdit && editMode;

  if (page.status !== 'published' && !canEdit) {
    return (
      <div className="max-w-xl mx-auto my-20 text-center bg-white rounded-3xl border border-gray-100 p-10 shadow-sm space-y-4">
        <div className="text-4xl">🚧</div>
        <h1 className="text-2xl font-black text-gray-900">Trang đang được xây dựng</h1>
        <p className="text-sm text-gray-500">Trang này hiện đang ở chế độ Nháp (Draft) và chưa xuất bản công khai.</p>
        <Link href="/" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#ff7f5c] text-white font-bold text-sm">
          ← Về Trang Chủ
        </Link>
      </div>
    );
  }

  return (
    <div
      className="space-y-8 pb-24"
      onClickCapture={(e) => {
        if (!isEditing) return;
        const target = e.target as HTMLElement | null;
        if (!target || target.closest('[data-visual-editor-ui="true"]')) return;
        if (target.closest('a[href]')) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {/* Draft Banner for Admin */}
      {canEdit && page.status === 'draft' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 flex flex-wrap items-center justify-between gap-2">
          <span>📝 Trang &ldquo;{page.title}&rdquo; (`/p/{page.slug}`) đang ở trạng thái Bản Nháp — chỉ Admin mới thấy.</span>
          <button
            type="button"
            onClick={handleTogglePublish}
            className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
          >
            🚀 Xuất bản công khai ngay
          </button>
        </div>
      )}

      {/* Empty Canvas State */}
      {page.blocks.length === 0 && (
        <div className="rounded-3xl border-2 border-dashed border-violet-300 bg-violet-50/40 p-12 text-center space-y-4">
          <div className="text-4xl">✨</div>
          <h2 className="text-xl font-black text-gray-900">Trang mới &ldquo;{page.title}&rdquo; chưa có khối nội dung nào</h2>
          <p className="text-sm text-gray-500 max-w-md mx-auto">
            Bấm nút bên dưới để chọn các khối (Hero, Văn bản, Cột, Ảnh &amp; Chữ, Sản phẩm, Bài viết...) và kéo thả xây dựng trang từ đầu giống ApostropheCMS.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditMode(true);
                setInsertAtIdx(0);
                setShowAddMenu(true);
              }}
              className="px-6 py-3 rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm shadow-md cursor-pointer transition"
            >
              ➕ Thêm khối đầu tiên
            </button>
          )}
        </div>
      )}

      {/* Render All Blocks */}
      {page.blocks.map((block, idx) => {
        const isDragging = dragBlockIdx === idx;
        const isOver = dragOverBlockIdx === idx && dragBlockIdx !== idx;
        const d = block.data || {};

        let inner: React.ReactNode = null;

        if (block.type === 'hero') {
          const bg = d.bgColor || '#ff7f5c';
          const fg = d.textColor || '#ffffff';
          inner = (
            <section
              className="relative overflow-hidden rounded-3xl p-8 sm:p-14 shadow-xl"
              style={{
                background: d.bgImage
                  ? `linear-gradient(135deg, ${bg}dd, ${bg}bb), url(${d.bgImage}) center/cover no-repeat`
                  : `linear-gradient(135deg, ${bg}, ${bg}dd)`,
                color: fg,
              }}
            >
              <div className="max-w-2xl space-y-4 relative z-10">
                {d.badge && (
                  <span className="inline-block px-3.5 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
                    {d.badge}
                  </span>
                )}
                <h1
                  contentEditable={isEditing}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const val = (e.currentTarget.textContent || '').trim();
                    if (val && val !== d.title) updateBlockData(block.id, { title: val });
                  }}
                  className={`text-3xl sm:text-5xl font-black leading-tight ${isEditing ? 'outline-none focus:bg-white/15 rounded px-1 cursor-text' : ''}`}
                >
                  {d.title}
                </h1>
                <p
                  contentEditable={isEditing}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const val = (e.currentTarget.textContent || '').trim();
                    if (val !== d.subtitle) updateBlockData(block.id, { subtitle: val });
                  }}
                  className={`text-sm sm:text-base opacity-90 leading-relaxed ${isEditing ? 'outline-none focus:bg-white/15 rounded px-1 cursor-text' : ''}`}
                >
                  {d.subtitle}
                </p>
                {d.btnText && (
                  <div className="pt-2">
                    <Link
                      href={d.btnLink || '/products'}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white font-bold text-sm shadow-md hover:opacity-95 transition"
                      style={{ color: bg }}
                    >
                      <span>{d.btnText}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                )}
              </div>
            </section>
          );
        } else if (block.type === 'richtext') {
          inner = (
            <section className="rounded-3xl bg-white border border-gray-100 p-6 sm:p-10 shadow-sm space-y-3">
              <h2
                contentEditable={isEditing}
                suppressContentEditableWarning
                onBlur={(e) => {
                  const val = (e.currentTarget.textContent || '').trim();
                  if (val && val !== d.heading) updateBlockData(block.id, { heading: val });
                }}
                className={`text-2xl sm:text-3xl font-black text-gray-900 ${isEditing ? 'outline-none focus:bg-violet-50 rounded px-1 cursor-text' : ''}`}
              >
                {d.heading}
              </h2>
              <div
                contentEditable={isEditing}
                suppressContentEditableWarning
                onBlur={(e) => {
                  const val = (e.currentTarget.textContent || '').trim();
                  if (val !== d.body) updateBlockData(block.id, { body: val });
                }}
                className={`text-sm sm:text-base text-gray-600 leading-relaxed whitespace-pre-line ${isEditing ? 'outline-none focus:bg-violet-50 rounded px-1 cursor-text' : ''}`}
              >
                {d.body}
              </div>
            </section>
          );
        } else if (block.type === 'columns') {
          const items: any[] = Array.isArray(d.items) ? d.items : [];
          const cols = Number(d.cols || 3);
          const gridCls =
            cols === 2
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
              : cols === 4
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
              : 'grid grid-cols-1 sm:grid-cols-3 gap-4';
          const swapCol = (from: number, to: number) => {
            if (from === to || from < 0 || to < 0 || to >= items.length) return;
            const nextItems = [...items];
            const [m] = nextItems.splice(from, 1);
            nextItems.splice(to, 0, m);
            updateBlockData(block.id, { items: nextItems });
          };
          inner = (
            <section className="space-y-3">
              <div className={gridCls}>
                {items.map((item, cIdx) => (
                  <div
                    key={cIdx}
                    data-policy-card="true"
                    className="relative rounded-2xl border border-black/5 p-5 sm:p-6 space-y-2 shadow-sm"
                    style={{ backgroundColor: item.bgColor || '#FAF7CA' }}
                  >
                    {isEditing && (
                      <div className="absolute top-2 right-2 inline-flex items-center gap-0.5 bg-white border border-violet-300 rounded-md px-1 py-0.5 text-[10px] font-black text-violet-700">
                        <button type="button" disabled={cIdx === 0} onClick={() => swapCol(cIdx, cIdx - 1)} className="px-1 disabled:opacity-30 cursor-pointer">←</button>
                        <button type="button" disabled={cIdx === items.length - 1} onClick={() => swapCol(cIdx, cIdx + 1)} className="px-1 disabled:opacity-30 cursor-pointer">→</button>
                      </div>
                    )}
                    <div className="text-3xl">{item.icon || '✨'}</div>
                    <h3
                      contentEditable={isEditing}
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const val = (e.currentTarget.textContent || '').trim();
                        if (val && val !== item.title) {
                          const nextItems = items.map((x, i) => (i === cIdx ? { ...x, title: val } : x));
                          updateBlockData(block.id, { items: nextItems });
                        }
                      }}
                      className="font-black text-gray-900 text-base outline-none"
                    >
                      {item.title}
                    </h3>
                    <p
                      contentEditable={isEditing}
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const val = (e.currentTarget.textContent || '').trim();
                        if (val !== item.text) {
                          const nextItems = items.map((x, i) => (i === cIdx ? { ...x, text: val } : x));
                          updateBlockData(block.id, { items: nextItems });
                        }
                      }}
                      className="text-xs sm:text-sm text-gray-700 leading-relaxed outline-none"
                    >
                      {item.text}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          );
        } else if (block.type === 'image_text') {
          const imgRight = d.imagePosition === 'right';
          inner = (
            <section className="rounded-3xl bg-white border border-gray-100 overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-2">
              <div className={`relative min-h-[260px] bg-gray-100 ${imgRight ? 'md:order-2' : ''}`}>
                <img
                  src={d.imageUrl || 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=900'}
                  alt={d.title || 'Hình ảnh'}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-10 flex flex-col justify-center space-y-4">
                {d.badge && (
                  <span className="inline-block w-fit px-3 py-1 rounded-full bg-orange-50 text-[#ff7f5c] text-xs font-bold">
                    {d.badge}
                  </span>
                )}
                <h2
                  contentEditable={isEditing}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const val = (e.currentTarget.textContent || '').trim();
                    if (val && val !== d.title) updateBlockData(block.id, { title: val });
                  }}
                  className="text-2xl sm:text-3xl font-black text-gray-900 outline-none"
                >
                  {d.title}
                </h2>
                <p
                  contentEditable={isEditing}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const val = (e.currentTarget.textContent || '').trim();
                    if (val !== d.body) updateBlockData(block.id, { body: val });
                  }}
                  className="text-sm text-gray-600 leading-relaxed outline-none"
                >
                  {d.body}
                </p>
                {d.btnText && (
                  <div>
                    <Link
                      href={d.btnLink || '/products'}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#ff7f5c] text-white font-bold text-xs sm:text-sm shadow-sm"
                    >
                      <span>{d.btnText}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                )}
              </div>
            </section>
          );
        } else if (block.type === 'cta') {
          const bg = d.bgColor || '#7c3aed';
          inner = (
            <section
              className="rounded-3xl p-6 sm:p-10 text-white shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4"
              style={{ background: `linear-gradient(135deg, ${bg}, ${bg}cc)` }}
            >
              <div className="space-y-1 text-center sm:text-left">
                {d.badge && (
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold uppercase">
                    {d.badge}
                  </span>
                )}
                <h3
                  contentEditable={isEditing}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const val = (e.currentTarget.textContent || '').trim();
                    if (val && val !== d.title) updateBlockData(block.id, { title: val });
                  }}
                  className="text-xl sm:text-2xl font-black outline-none"
                >
                  {d.title}
                </h3>
                <p
                  contentEditable={isEditing}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const val = (e.currentTarget.textContent || '').trim();
                    if (val !== d.subtitle) updateBlockData(block.id, { subtitle: val });
                  }}
                  className="text-xs sm:text-sm opacity-90 outline-none"
                >
                  {d.subtitle}
                </p>
              </div>
              {d.btnText && (
                <Link
                  href={d.btnLink || '/products'}
                  className="shrink-0 px-6 py-3 rounded-full bg-white font-extrabold text-xs sm:text-sm shadow-md"
                  style={{ color: bg }}
                >
                  {d.btnText}
                </Link>
              )}
            </section>
          );
        } else if (block.type === 'products') {
          const cat = d.category || 'all';
          const limit = Number(d.limit || 4);
          const cols = Number(d.cols || 4);
          const list = (cat === 'all' ? products : products.filter((p) => (p.categorySlug || (p as any).category) === cat)).slice(0, limit);
          const gridCls =
            cols === 2 ? 'grid grid-cols-2 gap-4' : cols === 3 ? 'grid grid-cols-2 lg:grid-cols-3 gap-4' : 'grid grid-cols-2 lg:grid-cols-4 gap-4';
          inner = (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl sm:text-2xl font-black text-gray-900">{d.title || 'Sản Phẩm Nổi Bật'}</h2>
                <Link href="/products" className="text-xs font-bold text-[#ff7f5c] hover:underline">
                  Xem tất cả →
                </Link>
              </div>
              <div className={gridCls}>
                {list.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </section>
          );
        } else if (block.type === 'posts') {
          const limit = Number(d.limit || 3);
          const cols = Number(d.cols || 3);
          const list = posts.slice(0, limit);
          const gridCls =
            cols === 2 ? 'grid grid-cols-1 sm:grid-cols-2 gap-5' : cols === 4 ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5';
          inner = (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl sm:text-2xl font-black text-gray-900">{d.title || 'Tin Tức Mới Nhất'}</h2>
                <Link href="/tin-tuc" className="text-xs font-bold text-[#ff7f5c] hover:underline">
                  Xem tất cả →
                </Link>
              </div>
              <div className={gridCls}>
                {list.map((post) => (
                  <article key={post.id} className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm flex flex-col">
                    <Link href={`/posts/${post.slug}`} className="block aspect-[16/10] bg-gray-100 overflow-hidden">
                      <img src={post.image || 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800'} alt={post.title} className="w-full h-full object-cover" />
                    </Link>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                      <h3 className="font-bold text-gray-900 text-sm line-clamp-2">
                        <Link href={`/posts/${post.slug}`}>{post.title}</Link>
                      </h3>
                      <div className="text-[11px] text-gray-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString('vi-VN') : 'Mới cập nhật'}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        }

        if (!isEditing) return <div key={block.id}>{inner}</div>;

        return (
          <div
            key={block.id}
            draggable
            onDragStart={() => setDragBlockIdx(idx)}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverBlockIdx !== idx) setDragOverBlockIdx(idx);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragBlockIdx !== null) moveBlock(dragBlockIdx, idx);
              setDragBlockIdx(null);
              setDragOverBlockIdx(null);
            }}
            onDragEnd={() => {
              setDragBlockIdx(null);
              setDragOverBlockIdx(null);
            }}
            className={`relative group rounded-3xl transition-all ${
              isDragging
                ? 'opacity-40 ring-2 ring-dashed ring-violet-500'
                : isOver
                ? 'ring-4 ring-emerald-500 ring-offset-2'
                : 'hover:ring-2 hover:ring-dashed hover:ring-violet-500/80'
            }`}
          >
            <div
              data-visual-editor-ui="true"
              className="absolute -top-3.5 left-4 z-30 flex flex-wrap items-center gap-1 rounded-full bg-slate-900/95 px-3 py-1 text-[11px] font-bold text-white shadow-lg border border-slate-700"
            >
              <span className="cursor-grab active:cursor-grabbing text-amber-400 select-none">⋮⋮ Kéo thả</span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-200 uppercase text-[10px]">{block.type}</span>
              <button type="button" disabled={idx === 0} onClick={() => moveBlock(idx, idx - 1)} className="px-1 hover:text-amber-300 disabled:opacity-30 cursor-pointer" title="Lên">↑</button>
              <button type="button" disabled={idx === page.blocks.length - 1} onClick={() => moveBlock(idx, idx + 1)} className="px-1 hover:text-amber-300 disabled:opacity-30 cursor-pointer" title="Xuống">↓</button>
              <button
                type="button"
                onClick={() => setEditingBlockId(block.id)}
                className="ml-1 rounded-full bg-violet-600 hover:bg-violet-500 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
              >
                ✏️ Sửa
              </button>
              <button
                type="button"
                onClick={() => duplicateBlock(idx)}
                className="rounded-full bg-slate-700 hover:bg-slate-600 px-2 py-0.5 text-[10px] cursor-pointer"
                title="Nhân đôi khối"
              >
                📋
              </button>
              <button
                type="button"
                onClick={() => deleteBlock(idx)}
                className="rounded-full bg-rose-600/90 hover:bg-rose-600 px-2 py-0.5 text-[10px] cursor-pointer"
                title="Xóa khối"
              >
                🗑️
              </button>
            </div>
            {inner}
          </div>
        );
      })}

      {/* Add Block Inline Button (in Edit Mode) */}
      {isEditing && (
        <div data-visual-editor-ui="true" className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => {
              setInsertAtIdx(page.blocks.length);
              setShowAddMenu(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border-2 border-dashed border-violet-400 bg-violet-50 hover:bg-violet-100 text-violet-700 font-bold text-xs shadow-xs cursor-pointer transition"
          >
            <span>➕ Thêm khối mới (Widget)</span>
          </button>
        </div>
      )}

      {/* Floating Compact Page Builder Pill */}
      {canEdit && (
        <div data-visual-editor-ui="true" className="fixed bottom-4 left-4 z-50 flex flex-wrap items-center gap-1.5 rounded-full border border-violet-200 bg-white/95 px-3 py-1.5 shadow-xl backdrop-blur text-xs">
          <Link href="/" className="px-2 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-[11px]">
            ← Trang Chủ
          </Link>
          <span className="font-black text-violet-700 hidden sm:inline">✦ Page Builder</span>
          {saveState === 'saving' && <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[10px]">⏳ Saving...</span>}
          {saveState === 'saved' && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">✓ Saved</span>}
          {saveState === 'error' && <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold text-[10px]">❌ Lỗi</span>}

          {editMode && (
            <>
              <button
                type="button"
                onClick={() => {
                  setInsertAtIdx(page.blocks.length);
                  setShowAddMenu(true);
                }}
                className="px-2.5 py-1 rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-[11px] cursor-pointer"
              >
                ➕ Thêm khối
              </button>
              <button
                type="button"
                onClick={() => setPageSettingsOpen(true)}
                className="px-2.5 py-1 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold text-[11px] cursor-pointer"
              >
                ⚙️ Cài đặt trang
              </button>
              <button
                type="button"
                onClick={handleAttachToNavbar}
                className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] cursor-pointer"
              >
                {navbarAdded ? '✓ Đã gắn Navbar' : '🔗 Gắn lên Navbar'}
              </button>
              <button
                type="button"
                disabled={history.length === 0}
                onClick={handleUndo}
                className="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px] disabled:opacity-40 cursor-pointer"
              >
                ↩️ Trở về{history.length > 0 ? ` (${history.length})` : ''}
              </button>
              <button
                type="button"
                onClick={handleTogglePublish}
                className={`px-2.5 py-1 rounded-full font-bold text-[11px] cursor-pointer border ${
                  page.status === 'published'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
              >
                {page.status === 'published' ? '🌐 Published' : '📝 Draft'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={`px-3 py-1 rounded-full font-bold text-[11px] cursor-pointer border ${
              editMode ? 'bg-gray-100 text-gray-800 border-gray-300' : 'bg-violet-600 text-white border-violet-600'
            }`}
          >
            {editMode ? 'Preview' : '✏️ Edit'}
          </button>
        </div>
      )}

      {/* Add Widget Modal */}
      {showAddMenu && (
        <div data-visual-editor-ui="true" className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600">Apostrophe-Style Widgets</span>
                <h3 className="text-lg font-black text-gray-900">Chọn khối muốn thêm vào trang</h3>
              </div>
              <button type="button" onClick={() => setShowAddMenu(false)} className="px-2 py-1 text-gray-400 hover:text-gray-800 font-bold cursor-pointer">
                ✕
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {WIDGET_CATALOG.map((w) => (
                <button
                  key={w.type}
                  type="button"
                  onClick={() => addBlock(w.type)}
                  className="text-left p-3.5 rounded-2xl border border-gray-200 hover:border-violet-500 hover:bg-violet-50/60 transition cursor-pointer flex items-start gap-3"
                >
                  <span className="text-2xl shrink-0">{w.icon}</span>
                  <div>
                    <div className="font-black text-gray-900 text-xs">{w.name}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">{w.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Right-Side Slide-Over Drawer for Editing Selected Block */}
      {editingBlock && (
        <div data-visual-editor-ui="true" className="fixed top-4 right-4 bottom-4 z-[60] w-full max-w-md bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col text-gray-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600">Edit Widget</span>
              <h3 className="text-base font-black text-gray-900">
                {WIDGET_CATALOG.find((w) => w.type === editingBlock.type)?.name || editingBlock.type}
              </h3>
            </div>
            <button type="button" onClick={() => setEditingBlockId(null)} className="px-2 py-1 text-gray-400 hover:text-gray-800 font-bold cursor-pointer">
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            {(editingBlock.type === 'hero' || editingBlock.type === 'cta') && (
              <>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Badge (Nhãn nhỏ)</label>
                  <input type="text" value={editingBlock.data.badge || ''} onChange={(e) => updateBlockData(editingBlock.id, { badge: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Tiêu đề</label>
                  <input type="text" value={editingBlock.data.title || ''} onChange={(e) => updateBlockData(editingBlock.id, { title: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold" />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Mô tả</label>
                  <textarea rows={3} value={editingBlock.data.subtitle || ''} onChange={(e) => updateBlockData(editingBlock.id, { subtitle: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Chữ nút bấm</label>
                    <input type="text" value={editingBlock.data.btnText || ''} onChange={(e) => updateBlockData(editingBlock.id, { btnText: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Đường dẫn nút</label>
                    <input type="text" value={editingBlock.data.btnLink || ''} onChange={(e) => updateBlockData(editingBlock.id, { btnLink: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Màu nền</label>
                    <input type="color" value={editingBlock.data.bgColor || '#ff7f5c'} onChange={(e) => updateBlockData(editingBlock.id, { bgColor: e.target.value })} className="w-full h-9 rounded-xl border border-gray-200 cursor-pointer p-1" />
                  </div>
                  {editingBlock.type === 'hero' && (
                    <div className="space-y-1">
                      <label className="font-bold text-gray-700">Màu chữ</label>
                      <input type="color" value={editingBlock.data.textColor || '#ffffff'} onChange={(e) => updateBlockData(editingBlock.id, { textColor: e.target.value })} className="w-full h-9 rounded-xl border border-gray-200 cursor-pointer p-1" />
                    </div>
                  )}
                </div>
                {editingBlock.type === 'hero' && (
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">URL Ảnh nền (tùy chọn)</label>
                    <input type="text" value={editingBlock.data.bgImage || ''} placeholder="https://..." onChange={(e) => updateBlockData(editingBlock.id, { bgImage: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono" />
                  </div>
                )}
              </>
            )}

            {editingBlock.type === 'richtext' && (
              <>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Tiêu đề</label>
                  <input type="text" value={editingBlock.data.heading || ''} onChange={(e) => updateBlockData(editingBlock.id, { heading: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold" />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Nội dung</label>
                  <textarea rows={8} value={editingBlock.data.body || ''} onChange={(e) => updateBlockData(editingBlock.id, { body: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                </div>
              </>
            )}

            {editingBlock.type === 'columns' && (
              <>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Số cột</label>
                  <div className="flex gap-1.5">
                    {[2, 3, 4].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => updateBlockData(editingBlock.id, { cols: n })}
                        className={`flex-1 py-2 rounded-xl font-bold border cursor-pointer ${Number(editingBlock.data.cols || 3) === n ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-700 border-gray-200'}`}
                      >
                        {n} cột
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-gray-700">Các thẻ cột</label>
                    <button
                      type="button"
                      onClick={() => {
                        const items = Array.isArray(editingBlock.data.items) ? editingBlock.data.items : [];
                        updateBlockData(editingBlock.id, {
                          items: [...items, { icon: '🌟', title: `Cột ${items.length + 1}`, text: 'Nội dung cột mới', bgColor: '#E4E7FF' }],
                        });
                      }}
                      className="px-2 py-1 rounded-lg bg-violet-100 text-violet-700 font-bold text-[11px] cursor-pointer"
                    >
                      ➕ Thêm cột
                    </button>
                  </div>
                  {(Array.isArray(editingBlock.data.items) ? editingBlock.data.items : []).map((it: any, cIdx: number, arr: any[]) => (
                    <div key={cIdx} className="rounded-xl border border-gray-200 p-2.5 space-y-1.5 bg-gray-50">
                      <div className="flex items-center gap-1.5">
                        <input type="text" value={it.icon || ''} onChange={(e) => updateBlockData(editingBlock.id, { items: arr.map((x, i) => (i === cIdx ? { ...x, icon: e.target.value } : x)) })} className="w-10 rounded-lg border border-gray-200 bg-white px-1.5 py-1 text-center" />
                        <input type="text" value={it.title || ''} onChange={(e) => updateBlockData(editingBlock.id, { items: arr.map((x, i) => (i === cIdx ? { ...x, title: e.target.value } : x)) })} className="flex-1 rounded-lg border border-gray-200 bg-white px-2 py-1 font-bold" />
                        <input type="color" value={it.bgColor || '#FAF7CA'} onChange={(e) => updateBlockData(editingBlock.id, { items: arr.map((x, i) => (i === cIdx ? { ...x, bgColor: e.target.value } : x)) })} className="w-7 h-7 rounded cursor-pointer border-0" />
                        <button type="button" onClick={() => updateBlockData(editingBlock.id, { items: arr.filter((_, i) => i !== cIdx) })} className="px-1.5 py-1 rounded bg-rose-50 text-rose-600 cursor-pointer">✕</button>
                      </div>
                      <textarea rows={2} value={it.text || ''} onChange={(e) => updateBlockData(editingBlock.id, { items: arr.map((x, i) => (i === cIdx ? { ...x, text: e.target.value } : x)) })} className="w-full rounded-lg border border-gray-200 bg-white px-2 py-1" />
                    </div>
                  ))}
                </div>
              </>
            )}

            {editingBlock.type === 'image_text' && (
              <>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Vị trí ảnh</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => updateBlockData(editingBlock.id, { imagePosition: 'left' })} className={`py-2 rounded-xl font-bold border cursor-pointer ${editingBlock.data.imagePosition !== 'right' ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-700 border-gray-200'}`}>◀ Ảnh bên trái</button>
                    <button type="button" onClick={() => updateBlockData(editingBlock.id, { imagePosition: 'right' })} className={`py-2 rounded-xl font-bold border cursor-pointer ${editingBlock.data.imagePosition === 'right' ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-700 border-gray-200'}`}>Ảnh bên phải ▶</button>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">URL Hình ảnh</label>
                  <input type="text" value={editingBlock.data.imageUrl || ''} onChange={(e) => updateBlockData(editingBlock.id, { imageUrl: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono" />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Tiêu đề</label>
                  <input type="text" value={editingBlock.data.title || ''} onChange={(e) => updateBlockData(editingBlock.id, { title: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold" />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Nội dung</label>
                  <textarea rows={4} value={editingBlock.data.body || ''} onChange={(e) => updateBlockData(editingBlock.id, { body: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                </div>
              </>
            )}

            {editingBlock.type === 'products' && (
              <>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Tiêu đề khối</label>
                  <input type="text" value={editingBlock.data.title || ''} onChange={(e) => updateBlockData(editingBlock.id, { title: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold" />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Lọc danh mục sản phẩm</label>
                  <select value={editingBlock.data.category || 'all'} onChange={(e) => updateBlockData(editingBlock.id, { category: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 bg-white">
                    <option value="all">Tất cả danh mục</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.slug}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Số lượng (1-16)</label>
                    <input type="number" min={1} max={16} value={editingBlock.data.limit || 4} onChange={(e) => updateBlockData(editingBlock.id, { limit: Math.max(1, Math.min(16, Number(e.target.value) || 4)) })} className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Số cột (2-4)</label>
                    <input type="number" min={2} max={4} value={editingBlock.data.cols || 4} onChange={(e) => updateBlockData(editingBlock.id, { cols: Math.max(2, Math.min(4, Number(e.target.value) || 4)) })} className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                  </div>
                </div>
              </>
            )}

            {editingBlock.type === 'posts' && (
              <>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700">Tiêu đề khối</label>
                  <input type="text" value={editingBlock.data.title || ''} onChange={(e) => updateBlockData(editingBlock.id, { title: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Số bài viết (1-12)</label>
                    <input type="number" min={1} max={12} value={editingBlock.data.limit || 3} onChange={(e) => updateBlockData(editingBlock.id, { limit: Math.max(1, Math.min(12, Number(e.target.value) || 3)) })} className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700">Số cột (2-4)</label>
                    <input type="number" min={2} max={4} value={editingBlock.data.cols || 3} onChange={(e) => updateBlockData(editingBlock.id, { cols: Math.max(2, Math.min(4, Number(e.target.value) || 3)) })} className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end">
            <button type="button" onClick={() => setEditingBlockId(null)} className="px-5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer">
              Xong
            </button>
          </div>
        </div>
      )}

      {/* Page Settings Modal */}
      {pageSettingsOpen && (
        <div data-visual-editor-ui="true" className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-gray-200 shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-gray-900">⚙️ Cài đặt trang</h3>
              <button type="button" onClick={() => setPageSettingsOpen(false)} className="px-2 py-1 text-gray-400 hover:text-gray-800 font-bold cursor-pointer">✕</button>
            </div>
            <div className="space-y-1">
              <label className="font-bold text-gray-700">Tiêu đề trang</label>
              <input type="text" value={page.title} onChange={(e) => setPage({ ...page, title: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2 font-bold" />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-gray-700">Đường dẫn URL</label>
              <div className="rounded-xl bg-gray-100 px-3 py-2 font-mono text-gray-600">/p/{page.slug}</div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={async () => {
                  if (!confirm(`Xóa vĩnh viễn trang "${page.title}"?`)) return;
                  await fetch(`/api/pages/${encodeURIComponent(page.slug)}`, { method: 'DELETE' });
                  router.push('/');
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold cursor-pointer"
              >
                🗑️ Xóa trang
              </button>
              <button
                type="button"
                onClick={async () => {
                  await persistPage(page);
                  setPageSettingsOpen(false);
                }}
                className="px-5 py-2 rounded-xl bg-violet-600 text-white font-bold cursor-pointer"
              >
                Lưu cài đặt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
