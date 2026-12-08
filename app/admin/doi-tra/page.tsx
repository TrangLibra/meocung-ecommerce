'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, CheckCircle2, XCircle, DollarSign, ArrowLeft } from 'lucide-react';

export default function AdminReturnsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadRequests = () => {
    setLoading(true);
    fetch('/api/returns', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.requests)) {
          setRequests(data.requests);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleUpdate = async (id: number, status: 'approved' | 'refunded' | 'rejected') => {
    setBusyId(id);
    try {
      const res = await fetch('/api/returns', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          status,
          admin_note: notes[id] || '',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setRequests((prev) => prev.map((r) => (r.id === id ? data.request : r)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const statusBadge = (status: string) => {
    if (status === 'approved') return 'bg-sky-100 text-sky-700';
    if (status === 'refunded') return 'bg-emerald-100 text-emerald-700';
    if (status === 'rejected') return 'bg-rose-100 text-rose-700';
    return 'bg-amber-100 text-amber-700';
  };

  const statusLabel = (status: string) => {
    if (status === 'approved') return 'Đã duyệt đổi trả';
    if (status === 'refunded') return 'Đã hoàn tiền';
    if (status === 'rejected') return 'Đã từ chối';
    return 'Chờ Admin duyệt';
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      <div className="bg-white rounded-3xl border border-gray-200 p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ff7f5c] hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Về Trang chủ</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 flex items-center gap-2">
            <RotateCcw className="w-6 h-6 text-[#ff7f5c]" />
            <span>Quản Lý &amp; Duyệt Yêu Cầu Trả Hàng / Hoàn Tiền</span>
          </h1>
          <p className="text-xs text-gray-500">
            Admin kiểm tra lý do, bằng chứng mở hộp và duyệt hoặc từ chối yêu cầu hoàn tiền của khách hàng.
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-orange-50 border border-orange-100 text-xs font-bold text-[#ff7f5c]">
          Tổng số: {requests.length} yêu cầu ({requests.filter((r) => r.status === 'pending').length} chờ duyệt)
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-gray-500">Đang tải danh sách yêu cầu...</div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-gray-200 p-12 text-center text-sm text-gray-500">
          Chưa có yêu cầu trả hàng / hoàn tiền nào từ khách hàng.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <div
              key={req.id}
              className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-xs font-black bg-gray-100 px-2.5 py-1 rounded-lg text-gray-900">
                    Đơn: {req.order_code}
                  </span>
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${statusBadge(req.status)}`}>
                    {statusLabel(req.status)}
                  </span>
                  {Number(req.refund_amount) > 0 && (
                    <span className="text-xs font-black text-[#ff7f5c]">
                      Yêu cầu hoàn: {Number(req.refund_amount).toLocaleString('vi-VN')}đ
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-gray-400">
                  {req.created_at ? new Date(req.created_at).toLocaleString('vi-VN') : ''}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-gray-700">
                <div className="space-y-1">
                  <p><strong>Khách hàng:</strong> {req.customer_name}</p>
                  <p><strong>Email:</strong> {req.customer_email || '—'} • <strong>SĐT:</strong> {req.customer_phone || '—'}</p>
                  {req.evidence_url && (
                    <p>
                      <strong>Bằng chứng:</strong>{' '}
                      <a href={req.evidence_url} target="_blank" rel="noreferrer" className="text-[#ff7f5c] underline">
                        Xem ảnh / video mở hộp ↗
                      </a>
                    </p>
                  )}
                </div>
                <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                  <p className="text-[10px] font-bold uppercase text-gray-400 mb-1">Lý do khách hàng gửi</p>
                  <p className="text-xs text-gray-800 leading-relaxed">{req.reason}</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-gray-100">
                <input
                  type="text"
                  value={notes[req.id] ?? req.admin_note ?? ''}
                  onChange={(e) => setNotes({ ...notes, [req.id]: e.target.value })}
                  placeholder="Ghi chú phản hồi của Admin (VD: Đã xác nhận video, tiến hành hoàn tiền...)"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
                />
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleUpdate(req.id, 'approved')}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Duyệt đổi trả</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleUpdate(req.id, 'refunded')}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Đã hoàn tiền</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleUpdate(req.id, 'rejected')}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Từ chối</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
