'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Store, CheckCircle2, ArrowRight, ShieldCheck, TrendingUp, Package } from 'lucide-react';

export default function SellerOnboardingPage() {
  const [form, setForm] = useState({
    name: '',
    owner_email: '',
    password: '',
    confirm_password: '',
    phone: '',
    address: '',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdVendor, setCreatedVendor] = useState<any>(null);

  const portalUrl =
    typeof window !== 'undefined' && window.location.hostname.includes('tranglibras-projects.vercel.app')
      ? 'https://meocung-medusa-git-dev-trang-tranglibras-projects.vercel.app'
      : 'https://meocung-medusa-tranglibras-projects.vercel.app';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const emailClean = form.owner_email.trim().toLowerCase();
    const phoneClean = form.phone.trim().replace(/\s+/g, '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailClean)) {
      return setError('Email không hợp lệ (VD: shop@gmail.com).');
    }
    if (!/^(0|\+84)[35789][0-9]{8}$/.test(phoneClean)) {
      return setError('Số điện thoại phải là SĐT Việt Nam 10 chữ số hợp lệ (VD: 0901234567).');
    }
    if (form.password.length < 6 || !/[a-zA-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      return setError('Mật khẩu phải từ 6 ký tự trở lên, bao gồm cả chữ và số.');
    }
    if (form.password !== form.confirm_password) {
      return setError('Mật khẩu xác nhận không khớp!');
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/marketplace/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, owner_email: emailClean, phone: phoneClean }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.vendor) {
        setError(data.error || 'Không thể gửi đăng ký gian hàng.');
      } else {
        setCreatedVendor(data.vendor);
      }
    } catch {
      setError('Lỗi kết nối máy chủ.');
    }
    setSubmitting(false);
  };

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-8">
      <div className="bg-gradient-to-br from-[#ff7f5c] to-amber-500 rounded-3xl p-8 sm:p-10 text-white shadow-xl space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
          <Store className="w-4 h-4" />
          <span>Mèo Cưng Marketplace</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black leading-tight">
          Mở Gian Hàng Thú Cưng Trên Sàn Mèo Cưng
        </h1>
        <p className="text-sm sm:text-base opacity-90 max-w-2xl">
          Tiếp cận hàng nghìn khách hàng nuôi mèo mỗi ngày, quản lý sản phẩm & đơn hàng tách biệt ngay trên Kênh Người Bán (MedusaJS Multi-Vendor).
        </p>
        <div className="pt-2">
          <a
            href={portalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#ff7f5c] font-extrabold text-xs shadow-md hover:bg-orange-50 transition"
          >
            <span>🔐 Đã có Shop? Đăng nhập Seller Portal</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-1.5">
          <Package className="w-6 h-6 text-[#ff7f5c]" />
          <h3 className="font-bold text-gray-900 text-sm">Quản trị kho & sản phẩm riêng</h3>
          <p className="text-xs text-gray-500">Mỗi Seller có Seller Portal riêng, tự đăng bán hạt, pate, cát vệ sinh và theo dõi tồn kho.</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-1.5">
          <TrendingUp className="w-6 h-6 text-[#ff7f5c]" />
          <h3 className="font-bold text-gray-900 text-sm">Tách đơn hàng tự động</h3>
          <p className="text-xs text-gray-500">Khách đặt nhiều shop trong 1 giỏ hàng sẽ tự động tách đơn con gửi thẳng về từng gian hàng.</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-1.5">
          <ShieldCheck className="w-6 h-6 text-[#ff7f5c]" />
          <h3 className="font-bold text-gray-900 text-sm">Phí sàn minh bạch (5%)</h3>
          <p className="text-xs text-gray-500">Không phí duy trì hàng tháng, chỉ tính hoa hồng khi đơn hàng giao thành công.</p>
        </div>
      </div>

      {createdVendor ? (
        <div className="bg-white rounded-3xl border border-emerald-200 p-8 text-center space-y-4 shadow-sm">
          <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
          <h2 className="text-2xl font-black text-gray-900">Đăng Ký Gian Hàng Thành Công!</h2>
          <p className="text-sm text-gray-600 max-w-lg mx-auto">
            Gian hàng <strong>{createdVendor.name}</strong> (đường dẫn <code className="text-[#ff7f5c]">/shop/{createdVendor.handle}</code>) đã được ghi nhận ở trạng thái <strong>Chờ Super Admin phê duyệt</strong>.
            Sau khi được duyệt, bạn có thể đăng nhập vào <strong>Seller Portal</strong> bằng email <strong>{createdVendor.owner_email}</strong>.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/" className="px-5 py-2.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold">
              ← Về Trang Chủ
            </Link>
            <a
              href={
                typeof window !== 'undefined' && window.location.hostname.includes('tranglibras-projects.vercel.app')
                  ? 'https://meocung-medusa-git-dev-trang-tranglibras-projects.vercel.app'
                  : 'https://meocung-medusa-tranglibras-projects.vercel.app'
              }
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white text-xs font-bold"
            >
              <span>Đi tới Seller Portal</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-5">
          <h2 className="text-lg font-black text-gray-900 border-b border-gray-100 pb-3">
            📝 Thông Tin Đăng Ký Mở Shop (Seller Onboarding)
          </h2>
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold">
              ⚠️ {error}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-gray-700 mb-1">Tên Gian Hàng (Shop) *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Pet House Sài Gòn" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]" />
            </div>
            <div>
              <label className="block font-bold text-gray-700 mb-1">Số điện thoại liên hệ *</label>
              <input type="text" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0901234567" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]" />
            </div>
            <div>
              <label className="block font-bold text-gray-700 mb-1">Email đăng nhập Seller Portal *</label>
              <input type="email" required value={form.owner_email} onChange={(e) => setForm({ ...form, owner_email: e.target.value })} placeholder="shop@gmail.com" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]" />
            </div>
            <div>
              <label className="block font-bold text-gray-700 mb-1">Mật khẩu quản trị Shop * (chữ + số, &ge; 6 ký tự)</label>
              <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="VD: Shop@123" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]" />
            </div>
            <div>
              <label className="block font-bold text-gray-700 mb-1">Xác nhận mật khẩu *</label>
              <input type="password" required minLength={6} value={form.confirm_password} onChange={(e) => setForm({ ...form, confirm_password: e.target.value })} placeholder="Nhập lại mật khẩu" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]" />
            </div>
          </div>
          <div className="text-xs">
            <label className="block font-bold text-gray-700 mb-1">Địa chỉ kho lấy hàng *</label>
            <input type="text" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="VD: 45 Lê Lợi, Quận 1, TP.HCM" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]" />
          </div>
          <div className="text-xs">
            <label className="block font-bold text-gray-700 mb-1">Giới thiệu gian hàng & mặt hàng kinh doanh</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Chuyên hạt dinh dưỡng, pate, phụ kiện chính hãng cho mèo..." className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]" />
          </div>
          <div className="pt-2 flex justify-end">
            <button type="submit" disabled={submitting} className="px-6 py-3 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white font-bold text-xs shadow-md transition">
              {submitting ? '⏳ Đang gửi hồ sơ...' : '🚀 Gửi Đăng Ký Mở Gian Hàng'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
