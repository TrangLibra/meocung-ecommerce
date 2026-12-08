'use client';

import React, { useEffect, useState } from 'react';
import { Star, MessageSquare, Send, Store } from 'lucide-react';

interface ShopReviewsSectionProps {
  vendorId: string;
  vendorName: string;
}

export default function ShopReviewsSection({ vendorId, vendorName }: ShopReviewsSectionProps) {
  const [reviews, setReviews] = useState<any[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  const loadReviews = () => {
    if (!vendorId) return;
    fetch(`/api/reviews?vendor_id=${encodeURIComponent(vendorId)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.reviews)) setReviews(data.reviews);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadReviews();
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user?.name) setReviewerName(data.user.name);
      })
      .catch(() => {});
  }, [vendorId]);

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / reviews.length).toFixed(1)
      : '5.0';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmitting(true);
    setNotice('');
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendor_id: vendorId,
          vendor_name: vendorName,
          reviewer_name: reviewerName.trim() || 'Khách hàng Mèo Cưng',
          rating,
          comment: comment.trim(),
        }),
      });
      if (res.ok) {
        setComment('');
        setNotice('✅ Cảm ơn bạn đã gửi đánh giá cho gian hàng!');
        loadReviews();
      } else {
        setNotice('❌ Không thể gửi đánh giá lúc này, vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-6">
      {/* Header & Average Rating */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ff7f5c] uppercase">
            <MessageSquare className="w-4 h-4" />
            <span>Đánh giá &amp; Phản hồi của gian hàng</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-gray-900">
            Đánh Giá Shop {vendorName} ({reviews.length})
          </h2>
        </div>

        <div className="flex items-center gap-3 bg-orange-50/70 border border-orange-100 px-5 py-3 rounded-2xl">
          <div className="text-3xl font-black text-[#ff7f5c]">{avgRating}</div>
          <div>
            <div className="flex items-center gap-0.5 text-amber-400">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star key={s} className="w-4 h-4 fill-amber-400" />
              ))}
            </div>
            <p className="text-[11px] text-gray-500 font-semibold mt-0.5">
              Dựa trên {reviews.length} đánh giá
            </p>
          </div>
        </div>
      </div>

      {/* Write Shop Review Form */}
      <form onSubmit={handleSubmit} className="bg-gray-50/80 border border-gray-100 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-gray-800">Viết đánh giá của bạn cho Shop:</span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setRating(s)}
                className="p-0.5 cursor-pointer"
                title={`${s} sao`}
              >
                <Star
                  className={`w-5 h-5 transition ${
                    s <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-300'
                  }`}
                />
              </button>
            ))}
            <span className="ml-1.5 text-xs font-bold text-amber-600">{rating}/5 sao</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            placeholder="Tên của bạn..."
            className="px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-xs text-gray-900 outline-none focus:border-[#ff7f5c]"
          />
          <input
            type="text"
            required
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Chia sẻ trải nghiệm dịch vụ, đóng gói, giao hàng của shop..."
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-xs text-gray-900 outline-none focus:border-[#ff7f5c]"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          {notice ? <span className="text-xs font-bold text-emerald-600">{notice}</span> : <span />}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Đang gửi...' : 'Gửi đánh giá Shop'}</span>
          </button>
        </div>
      </form>

      {/* Reviews List */}
      {reviews.length === 0 ? (
        <p className="text-xs text-gray-500 text-center py-6">
          Chưa có đánh giá nào cho gian hàng này. Hãy là người đầu tiên đánh giá!
        </p>
      ) : (
        <div className="space-y-4">
          {reviews.slice(0, 12).map((rev) => (
            <div key={rev.id} className="p-4 rounded-2xl border border-gray-100 bg-gray-50/40 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#ff7f5c] text-white font-black text-xs flex items-center justify-center">
                    {String(rev.reviewer_name || 'K').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-900">{rev.reviewer_name}</p>
                    <div className="flex items-center gap-0.5 text-amber-400">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3 h-3 ${s <= Number(rev.rating || 5) ? 'fill-amber-400' : 'text-gray-300'}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                {rev.product_name && (
                  <span className="text-[11px] bg-white border border-gray-200 px-2.5 py-1 rounded-full text-gray-600 font-medium">
                    SP: {rev.product_name}
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">{rev.comment}</p>

              {rev.image_url && (
                <img
                  src={rev.image_url}
                  alt="Ảnh đánh giá"
                  className="w-20 h-20 rounded-xl object-cover border border-gray-200"
                />
              )}

              {rev.seller_reply && (
                <div className="mt-2 ml-4 p-3 rounded-xl bg-orange-50/70 border border-orange-100 space-y-1">
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#ff7f5c]">
                    <Store className="w-3.5 h-3.5" />
                    <span>Phản hồi của {vendorName}</span>
                  </div>
                  <p className="text-xs text-gray-700">{rev.seller_reply}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
