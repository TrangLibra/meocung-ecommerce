'use client';

import React, { useEffect, useState } from 'react';
import { RotateCcw, Send, CheckCircle2 } from 'lucide-react';

export default function ReturnRequestForm() {
  const [orderCode, setOrderCode] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setCustomerName(data.user.name || '');
          setCustomerEmail(data.user.email || '');
          setCustomerPhone(data.user.phone || '');
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_code: orderCode,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          refund_amount: Number(refundAmount) || 0,
          evidence_url: evidenceUrl,
          reason,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSuccessMsg('✅ Đã gửi yêu cầu trả hàng/hoàn tiền thành công! Admin sẽ kiểm tra và duyệt trong vòng 24 giờ.');
        setOrderCode('');
        setRefundAmount('');
        setEvidenceUrl('');
        setReason('');
      } else {
        setErrorMsg(data.error || 'Không thể gửi yêu cầu, vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="gui-yeu-cau-doi-tra"
      className="scroll-mt-24 bg-white rounded-3xl border border-orange-200 p-6 sm:p-8 shadow-sm space-y-5"
    >
      <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
        <div className="w-11 h-11 rounded-2xl bg-orange-50 text-[#ff7f5c] flex items-center justify-center shrink-0">
          <RotateCcw className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg sm:text-xl font-black text-gray-900">
            Gửi Yêu Cầu Trả Hàng / Hoàn Tiền
          </h2>
          <p className="text-xs text-gray-500">
            Yêu cầu sẽ được chuyển thẳng đến bộ phận Admin để kiểm duyệt và xử lý hoàn tiền.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Mã đơn hàng *</label>
            <input
              type="text"
              required
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value)}
              placeholder="VD: MC-00001 hoặc DEMO-VENDOR_BULK_1-01"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Họ và tên khách hàng *</label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Nhập họ tên..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Email liên hệ</label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="email@gmail.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Số điện thoại</label>
            <input
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="09xxxxxxxx"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Số tiền yêu cầu hoàn (VNĐ)</label>
            <input
              type="number"
              min={0}
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              placeholder="VD: 260000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Link ảnh / video mở hộp (nếu có)</label>
            <input
              type="url"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-700">Lý do yêu cầu trả hàng / hoàn tiền *</label>
          <textarea
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Mô tả tình trạng sản phẩm (lỗi NSX, rách bao bì, giao sai size/phân loại...)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c] resize-none"
          />
        </div>

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white font-bold text-xs shadow-md transition cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu đổi trả / hoàn tiền'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
