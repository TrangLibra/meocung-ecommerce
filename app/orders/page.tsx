'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, Truck, CheckCircle2, Clock, XCircle, RefreshCw, MapPin, Phone, Star, Camera } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import CatDialog from '@/components/CatDialog';

type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';

interface OrderItem {
  name: string;
  quantity: number;
  price: number;
}

interface CustomerOrder {
  id: string;
  order_code: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  note: string | null;
  items: OrderItem[];
  subtotal: number;
  shipping_fee: number;
  grand_total: number;
  status: OrderStatus;
  tracking_code: string | null;
  created_at: string;
}

const STATUS_TABS: {
  key: OrderStatus;
  label: string;
  badgeClass: string;
  icon: typeof Clock;
}[] = [
  {
    key: 'pending',
    label: 'Chờ xác nhận',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Clock,
  },
  {
    key: 'confirmed',
    label: 'Đã xác nhận',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: Package,
  },
  {
    key: 'shipping',
    label: 'Đang vận chuyển',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: Truck,
  },
  {
    key: 'delivered',
    label: 'Đã giao hàng',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  {
    key: 'cancelled',
    label: 'Đã hủy',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: XCircle,
  },
];

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<OrderStatus>('pending');
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmCancelOrder, setConfirmCancelOrder] = useState<CustomerOrder | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(null);
  const [reviewOrder, setReviewOrder] = useState<CustomerOrder | null>(null);
  const [reviewItemIdx, setReviewItemIdx] = useState(0);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewImage, setReviewImage] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState('');
  const [reviewedOrderCodes, setReviewedOrderCodes] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('mc_reviewed_orders');
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });

  const RATING_LABELS: Record<number, string> = {
    1: 'Tệ',
    2: 'Không hài lòng',
    3: 'Bình thường',
    4: 'Hài lòng',
    5: 'Tuyệt vời!',
  };
  const QUICK_REVIEW_TAGS = [
    'Chất lượng sản phẩm tuyệt vời',
    'Đóng gói rất đẹp và chắc chắn',
    'Shop phục vụ rất tốt',
    'Giao hàng nhanh, mèo rất thích',
  ];

  const handleReviewImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 800;
        let w = img.width;
        let h = img.height;
        if (w > maxW) {
          h = Math.round((h * maxW) / w);
          w = maxW;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d')?.drawImage(img, 0, 0, w, h);
        setReviewImage(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitOrderReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrder || !reviewComment.trim() || submittingReview) return;
    const targetItem = (reviewOrder.items || [])[reviewItemIdx] || (reviewOrder.items || [])[0];
    setSubmittingReview(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewer_name: user?.name || reviewOrder.customer_name || 'Khách hàng',
          rating: reviewRating,
          comment: reviewComment.trim(),
          product_name: targetItem?.name || '',
          vendor_id: (targetItem as any)?.vendor_id || (reviewOrder as any)?.vendor_id || '',
          vendor_name: (targetItem as any)?.vendor_name || (reviewOrder as any)?.vendor_name || '',
          image_url: reviewImage || '',
          order_code: reviewOrder.order_code,
        }),
      });
      if (res.ok) {
        const nextCodes = Array.from(new Set([...reviewedOrderCodes, reviewOrder.order_code]));
        setReviewedOrderCodes(nextCodes);
        try { localStorage.setItem('mc_reviewed_orders', JSON.stringify(nextCodes)); } catch {}
        setReviewOrder(null);
        setReviewComment('');
        setReviewImage('');
        setReviewRating(5);
        setReviewSuccessMsg('Cảm ơn bạn đã đánh giá! Đánh giá của bạn đã được hiển thị trên trang sản phẩm và gửi tới gian hàng.');
      }
    } catch {}
    setSubmittingReview(false);
  };

  const executeCancelOrder = async () => {
    if (!confirmCancelOrder) return;
    const order = confirmCancelOrder;
    setCancellingId(order.id);
    setError('');
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể hủy đơn hàng.');
      } else {
        setOrders((prev) =>
          prev.map((o) => (o.id === order.id ? { ...o, status: 'cancelled' } : o))
        );
        setActiveTab('cancelled');
      }
    } catch {
      setError('Lỗi kết nối khi hủy đơn hàng.');
    } finally {
      setCancellingId(null);
      setConfirmCancelOrder(null);
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/orders', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể tải danh sách đơn hàng.');
      } else {
        setOrders(Array.isArray(data.orders) ? data.orders : []);
      }
    } catch {
      setError('Lỗi kết nối khi tải đơn hàng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user) {
      fetchOrders();
    } else if (!authLoading && !user) {
      setLoading(false);
    }
  }, [authLoading, user]);

  const countByStatus = (status: OrderStatus) =>
    orders.filter((o) => o.status === status).length;

  const filteredOrders = orders.filter((o) => o.status === activeTab);
  const activeTabInfo = STATUS_TABS.find((t) => t.key === activeTab) || STATUS_TABS[0];

  if (!authLoading && !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 space-y-4">
          <Package className="w-12 h-12 text-[#ff7f5c] mx-auto" />
          <h1 className="text-xl font-extrabold text-gray-900">Trạng thái đơn hàng</h1>
          <p className="text-sm text-gray-500">
            Vui lòng đăng nhập để theo dõi trạng thái đơn hàng của bạn.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#ff7f5c] hover:bg-[#ff663d] text-white font-bold text-sm transition"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Đơn hàng của tôi</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Theo dõi trạng thái đơn hàng theo thời gian thực ({orders.length} đơn hàng)
          </p>
        </div>
        <button
          type="button"
          onClick={fetchOrders}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:border-[#ff7f5c] hover:text-[#ff7f5c] text-xs font-bold text-gray-700 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* 5 Tab trạng thái đơn hàng */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-1.5 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {STATUS_TABS.map((tab) => {
          const Icon = tab.icon;
          const count = countByStatus(tab.key);
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                isActive
                  ? 'bg-[#ff7f5c] text-white shadow-sm'
                  : 'text-gray-600 hover:bg-orange-50 hover:text-[#ff7f5c]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  isActive ? 'bg-white/25 text-white' : 'bg-gray-100 text-gray-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Danh sách đơn hàng theo tab */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-sm text-gray-500">
          Đang tải danh sách đơn hàng...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center space-y-3">
          <Package className="w-10 h-10 text-gray-300 mx-auto" />
          <p className="text-sm font-bold text-gray-700">
            Chưa có đơn hàng nào ở trạng thái &ldquo;{activeTabInfo.label}&rdquo;
          </p>
          <Link
            href="/products"
            className="inline-flex items-center px-5 py-2 rounded-full bg-orange-50 text-[#ff7f5c] hover:bg-orange-100 text-xs font-bold transition"
          >
            Tiếp tục mua sắm
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              onClick={() => setSelectedOrder(order)}
              className="bg-white rounded-2xl border border-gray-100 hover:border-[#ff7f5c]/60 shadow-sm overflow-hidden cursor-pointer transition-colors"
            >
              <div className="px-5 py-3.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 bg-gray-50/60">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-extrabold text-sm text-[#ff7f5c]">
                    #{order.order_code}
                  </span>
                  <span className="text-[11px] text-gray-500">
                    {order.created_at
                      ? new Date(order.created_at).toLocaleString('vi-VN')
                      : ''}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${activeTabInfo.badgeClass}`}
                >
                  {activeTabInfo.label}
                </span>
              </div>

              <div className="p-5 space-y-3">
                {order.items && order.items.length > 0 && (
                  <div className="divide-y divide-gray-100">
                    {order.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="py-2 flex items-center justify-between text-xs gap-4"
                      >
                        <div className="font-semibold text-gray-800">
                          {item.name}{' '}
                          <span className="text-gray-400 font-normal">× {item.quantity}</span>
                        </div>
                        <div className="font-bold text-gray-900 shrink-0">
                          {(item.price * item.quantity).toLocaleString('vi-VN')} ₫
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1 text-gray-600">
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-gray-400" />
                      <span>
                        {order.customer_name} • {order.customer_phone}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" />
                      <span>{order.shipping_address}</span>
                    </p>
                    {order.tracking_code && (
                      <p className="flex items-center gap-1.5 text-blue-600 font-semibold">
                        <Truck className="w-3.5 h-3.5" />
                        <span>Mã vận đơn: {order.tracking_code}</span>
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0 space-y-2">
                    <div>
                      <p className="text-[11px] text-gray-400">Tổng thanh toán</p>
                      <p className="text-lg font-extrabold text-[#ff7f5c]">
                        {Number(order.grand_total || 0).toLocaleString('vi-VN')} ₫
                      </p>
                    </div>
                    {order.status === 'delivered' && (
                      reviewedOrderCodes.includes(order.order_code) ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                          ✅ Đã đánh giá
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReviewOrder(order);
                            setReviewItemIdx(0);
                            setReviewRating(5);
                            setReviewComment('');
                            setReviewImage('');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white text-xs font-bold shadow-sm transition cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-white" />
                          <span>Đánh giá</span>
                        </button>
                      )
                    )}
                    {(order.status === 'pending' || order.status === 'confirmed') && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmCancelOrder(order);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{cancellingId === order.id ? 'Đang hủy...' : 'Hủy đơn hàng'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Đánh Giá Sản Phẩm (Chuẩn Shopee) */}
      {reviewOrder && (
        <div
          onClick={() => setReviewOrder(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] bg-white rounded-3xl border border-gray-200 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-orange-50/60">
              <div>
                <h2 className="text-base font-black text-gray-900">⭐ Đánh Giá Sản Phẩm</h2>
                <p className="text-[11px] text-gray-500">Đơn hàng #{reviewOrder.order_code}</p>
              </div>
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="w-8 h-8 rounded-full hover:bg-gray-200/70 text-gray-500 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitOrderReview} className="p-6 space-y-4 overflow-y-auto">
              {/* Chọn sản phẩm trong đơn */}
              {Array.isArray(reviewOrder.items) && reviewOrder.items.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700">Sản phẩm đã mua:</label>
                  <select
                    value={reviewItemIdx}
                    onChange={(e) => setReviewItemIdx(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-800 bg-gray-50 outline-none focus:border-[#ff7f5c]"
                  >
                    {reviewOrder.items.map((it, idx) => (
                      <option key={idx} value={idx}>
                        {it.name} (x{it.quantity})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Chọn số sao */}
              <div className="flex flex-col items-center gap-1.5 py-2 bg-orange-50/40 rounded-2xl border border-orange-100">
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewRating(n)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          n <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <span className="text-xs font-extrabold text-amber-600">{RATING_LABELS[reviewRating]}</span>
              </div>

              {/* Gợi ý nhanh kiểu Shopee */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REVIEW_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setReviewComment((prev) => (prev ? `${prev}. ${tag}` : tag))}
                    className="px-2.5 py-1 rounded-full bg-gray-100 hover:bg-orange-50 hover:text-[#ff7f5c] text-[11px] font-semibold text-gray-600 border border-gray-200 transition cursor-pointer"
                  >
                    + {tag}
                  </button>
                ))}
              </div>

              {/* Nội dung đánh giá */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Cảm nhận của bạn *</label>
                <textarea
                  rows={3}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Hãy chia sẻ cảm nhận của bạn về chất lượng sản phẩm, đóng gói, thái độ shop..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
                />
              </div>

              {/* Hình ảnh đính kèm (không bắt buộc) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#ff7f5c]" />
                  <span>Thêm hình ảnh thực tế (không bắt buộc)</span>
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleReviewImagePick}
                  className="block w-full text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3.5 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-orange-50 file:text-[#ff7f5c] hover:file:bg-orange-100 cursor-pointer"
                />
                {reviewImage && (
                  <div className="relative inline-block mt-1">
                    <img src={reviewImage} alt="Preview" className="w-24 h-24 rounded-xl object-cover border border-gray-200" />
                    <button
                      type="button"
                      onClick={() => setReviewImage('')}
                      className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setReviewOrder(null)}
                  className="px-4 py-2 rounded-full border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  Trở lại
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-6 py-2 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white text-xs font-bold shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  {submittingReview ? 'Đang gửi...' : 'Hoàn Thành'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CatDialog
        open={Boolean(reviewSuccessMsg)}
        title="Đánh giá thành công!"
        message={reviewSuccessMsg}
        confirmText="Tuyệt vời"
        onConfirm={() => setReviewSuccessMsg('')}
        onClose={() => setReviewSuccessMsg('')}
      />

      {/* Modal Chi Tiết Đơn Hàng */}
      {selectedOrder && (
        <div
          onClick={() => setSelectedOrder(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] bg-white rounded-3xl border border-gray-200 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-orange-50/50 shrink-0">
              <div>
                <h3 className="text-base font-black text-gray-900">
                  Chi tiết đơn hàng <span className="text-[#ff7f5c] font-mono">#{selectedOrder.order_code}</span>
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Đặt lúc {selectedOrder.created_at ? new Date(selectedOrder.created_at).toLocaleString('vi-VN') : '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-8 h-8 rounded-full bg-white border border-gray-200 text-gray-500 hover:text-gray-900 font-bold text-xs flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Trạng thái & Mã vận đơn */}
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-bold block">Trạng thái</span>
                  <span className="font-extrabold text-gray-900 mt-0.5 inline-block">
                    {STATUS_TABS.find((t) => t.key === selectedOrder.status)?.label || selectedOrder.status}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-bold block">Thanh toán</span>
                  <span className="font-bold text-gray-800 mt-0.5 inline-block">
                    {selectedOrder.payment_method || 'COD'}
                  </span>
                </div>
                {selectedOrder.tracking_code && (
                  <div className="col-span-2 pt-1 border-t border-gray-200/70">
                    <span className="text-[10px] text-gray-400 uppercase font-bold block">Mã vận đơn</span>
                    <span className="font-mono font-bold text-blue-600">{selectedOrder.tracking_code}</span>
                  </div>
                )}
              </div>

              {/* Thông tin người nhận */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-extrabold text-gray-700 uppercase">Thông tin nhận hàng</p>
                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1 text-gray-700">
                  <p className="font-bold text-gray-900">{selectedOrder.customer_name} • {selectedOrder.customer_phone}</p>
                  <p>{selectedOrder.shipping_address}</p>
                </div>
              </div>

              {/* Danh sách sản phẩm */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-extrabold text-gray-700 uppercase">
                  Sản phẩm ({selectedOrder.items?.length || 0})
                </p>
                <div className="rounded-2xl border border-gray-100 divide-y divide-gray-100 overflow-hidden">
                  {(selectedOrder.items || []).map((it, i) => (
                    <div key={i} className="p-3 flex items-center justify-between gap-3 bg-white">
                      <div>
                        <p className="font-bold text-gray-900">{it.name}</p>
                        <p className="text-[11px] text-gray-400">
                          {Number(it.price || 0).toLocaleString('vi-VN')} ₫ × {it.quantity}
                        </p>
                      </div>
                      <span className="font-extrabold text-gray-900 shrink-0">
                        {(Number(it.price || 0) * Number(it.quantity || 1)).toLocaleString('vi-VN')} ₫
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tổng tiền */}
              <div className="p-4 rounded-2xl bg-orange-50/50 border border-orange-100 space-y-1.5">
                <div className="flex justify-between text-gray-600">
                  <span>Tạm tính</span>
                  <span>{Number(selectedOrder.subtotal || selectedOrder.grand_total || 0).toLocaleString('vi-VN')} ₫</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Phí vận chuyển</span>
                  <span>{Number(selectedOrder.shipping_fee || 0).toLocaleString('vi-VN')} ₫</span>
                </div>
                <div className="flex justify-between text-sm font-black text-[#ff7f5c] pt-2 border-t border-orange-200/60">
                  <span>Tổng thanh toán</span>
                  <span>{Number(selectedOrder.grand_total || 0).toLocaleString('vi-VN')} ₫</span>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-gray-100 flex items-center justify-end gap-2 shrink-0 bg-gray-50/60">
              {(selectedOrder.status === 'pending' || selectedOrder.status === 'confirmed') && (
                <button
                  type="button"
                  onClick={() => {
                    const ord = selectedOrder;
                    setSelectedOrder(null);
                    setConfirmCancelOrder(ord);
                  }}
                  className="px-4 py-2 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold"
                >
                  Hủy đơn hàng
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-5 py-2 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white text-xs font-bold"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      <CatDialog
        open={Boolean(confirmCancelOrder)}
        title="Xác nhận hủy đơn hàng"
        message={
          confirmCancelOrder
            ? `Bạn có chắc chắn muốn hủy đơn hàng #${confirmCancelOrder.order_code}?`
            : ''
        }
        mode="confirm"
        confirmLabel="Hủy đơn hàng"
        cancelLabel="Quay lại"
        loading={Boolean(cancellingId)}
        onConfirm={executeCancelOrder}
        onClose={() => setConfirmCancelOrder(null)}
      />
    </div>
  );
}
