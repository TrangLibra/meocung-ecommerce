'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Mail, Save, Send, ShieldCheck, ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';

export default function AdminEmailManagementPage() {
  const [tab, setTab] = useState<'logs' | 'settings'>('logs');
  const [settings, setSettings] = useState<any>({
    enable_otp_email: true,
    sender_name: 'Mèo Cưng Pet Shop',
    sender_email: 'noreply@meocung.vn',
    otp_subject: '[Mèo Cưng] Mã xác thực OTP của bạn là {{code}}',
    otp_template: '',
    order_confirm_subject: '[Mèo Cưng] Xác nhận đơn hàng #{{orderId}}',
  });
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  const loadData = () => {
    fetch('/api/admin/email-management', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings) setSettings(data.settings);
        if (Array.isArray(data?.logs)) setLogs(data.logs);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      const res = await fetch('/api/admin/email-management', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setNotice('✅ Đã lưu cấu hình Email & Mẫu OTP thành công!');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim()) return;
    setSending(true);
    setNotice('');
    try {
      const res = await fetch('/api/admin/email-management', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient_email: testEmail.trim(),
          type: 'otp_register',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setLogs((prev) => [data.log, ...prev]);
        setTestEmail('');
        setNotice(`✅ Đã tạo & ghi nhật ký mã OTP ${data.log.otp_code} cho ${data.log.recipient_email}`);
      }
    } finally {
      setSending(false);
    }
  };

  const filteredLogs = logs.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(l.recipient_email || '').toLowerCase().includes(q) ||
      String(l.otp_code || '').toLowerCase().includes(q) ||
      String(l.subject || '').toLowerCase().includes(q)
    );
  });

  const typeLabel = (t: string) => {
    if (t === 'otp_register') return 'OTP Đăng ký';
    if (t === 'otp_login') return 'OTP Đăng nhập';
    if (t === 'order_confirm') return 'Xác nhận đơn hàng';
    return 'Thông báo hệ thống';
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ff7f5c] hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Về Trang chủ</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 flex items-center gap-2">
            <Mail className="w-6 h-6 text-[#ff7f5c]" />
            <span>Quản Lý Email &amp; Mã Xác Thực OTP</span>
          </h1>
          <p className="text-xs text-gray-500">
            Theo dõi lịch sử gửi mã OTP đăng ký/đăng nhập, thông báo đơn hàng và tùy chỉnh nội dung mẫu Email.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              tab === 'logs' ? 'bg-[#ff7f5c] text-white shadow' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            📜 Lịch sử Mail &amp; OTP ({logs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              tab === 'settings' ? 'bg-[#ff7f5c] text-white shadow' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            ⚙️ Mẫu Email &amp; Cài Đặt
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* TAB 1: LOGS */}
      {tab === 'logs' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo email người nhận, mã OTP hoặc tiêu đề..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
            <form onSubmit={handleSendTestOtp} className="flex items-center gap-2">
              <input
                type="email"
                required
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Nhập email để test gửi OTP..."
                className="w-56 px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
              />
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#ff7f5c] hover:bg-[#f0643d] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Gửi thử OTP</span>
              </button>
            </form>
          </div>

          <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-500 uppercase text-[11px] border-b border-gray-100">
                  <tr>
                    <th className="p-4">Email người nhận</th>
                    <th className="p-4">Loại thông báo</th>
                    <th className="p-4">Mã OTP</th>
                    <th className="p-4">Tiêu đề Email</th>
                    <th className="p-4">Trạng thái</th>
                    <th className="p-4">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-orange-50/30">
                      <td className="p-4 font-bold text-gray-900">{l.recipient_email}</td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[11px]">
                          {typeLabel(l.type)}
                        </span>
                      </td>
                      <td className="p-4">
                        {l.otp_code ? (
                          <span className="inline-flex items-center gap-1 font-mono font-black text-sm text-[#ff7f5c] bg-orange-50 px-2.5 py-1 rounded-lg border border-orange-100">
                            <KeyRound className="w-3.5 h-3.5" />
                            {l.otp_code}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="p-4 text-gray-600">{l.subject}</td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[11px]">
                          {l.status === 'sent' ? 'Đã gửi' : 'Thất bại'}
                        </span>
                      </td>
                      <td className="p-4 text-gray-400">
                        {l.created_at ? new Date(l.created_at).toLocaleString('vi-VN') : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SETTINGS */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-5"
        >
          <label className="flex items-center gap-3 p-4 rounded-2xl bg-orange-50/70 border border-orange-100 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.enable_otp_email)}
              onChange={(e) => setSettings({ ...settings, enable_otp_email: e.target.checked })}
              className="w-4 h-4 accent-[#ff7f5c]"
            />
            <span className="text-xs sm:text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#ff7f5c]" />
              Bật gửi Email mã xác thực OTP khi khách hàng đăng ký / đăng nhập
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700">Tên người gửi (Sender Name)</label>
              <input
                type="text"
                value={settings.sender_name || ''}
                onChange={(e) => setSettings({ ...settings, sender_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700">Email gửi đi (Sender Email)</label>
              <input
                type="email"
                value={settings.sender_email || ''}
                onChange={(e) => setSettings({ ...settings, sender_email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Tiêu đề Email mã OTP</label>
            <input
              type="text"
              value={settings.otp_subject || ''}
              onChange={(e) => setSettings({ ...settings, otp_subject: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">
              Nội dung mẫu Email OTP (dùng <code>{'{{code}}'}</code> cho mã số, <code>{'{{name}}'}</code> cho tên)
            </label>
            <textarea
              rows={5}
              value={settings.otp_template || ''}
              onChange={(e) => setSettings({ ...settings, otp_template: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Tiêu đề Email xác nhận đơn hàng</label>
            <input
              type="text"
              value={settings.order_confirm_subject || ''}
              onChange={(e) => setSettings({ ...settings, order_confirm_subject: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>

          <div className="flex justify-end pt-2 border-t border-gray-100">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white font-bold text-xs shadow-md transition cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu cài đặt Email & OTP'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
