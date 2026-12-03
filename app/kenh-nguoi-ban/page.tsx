'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Store,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Package,
  LogIn,
  Clock,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import CatDialog from '@/components/CatDialog';

export default function SellerOnboardingPage() {
  const { user, loading: authLoading, login, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'register' | 'login'>('register');
  const [myVendor, setMyVendor] = useState<any>(null);
  const [loadingVendor, setLoadingVendor] = useState(false);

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
  const [successDialog, setSuccessDialog] = useState('');
  const [cccdImage, setCccdImage] = useState('');
  const [cccdVerifying, setCccdVerifying] = useState(false);
  const [cccdResult, setCccdResult] = useState<{
    is_valid_cccd: boolean;
    cccd_number: string;
    full_name: string;
    dob: string;
    reason: string;
  } | null>(null);

  const handleCccdUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setCccdResult(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      // Compress image slightly to keep payload fast
      const img = new Image();
      img.onload = async () => {
        const maxW = 1000;
        let w = img.width;
        let h = img.height;
        if (w > maxW) {
          h = Math.round((h * maxW) / w);
          w = maxW;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        setCccdImage(compressed);
        setCccdVerifying(true);
        try {
          const res = await fetch('/api/marketplace/verify-cccd', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: compressed }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.ok) {
            setCccdResult({
              is_valid_cccd: Boolean(data.is_valid_cccd),
              cccd_number: data.cccd_number || '',
              full_name: data.full_name || '',
              dob: data.dob || '',
              reason: data.reason || '',
            });
          } else {
            setCccdResult({
              is_valid_cccd: false,
              cccd_number: '',
              full_name: '',
              dob: '',
              reason: data.error || 'Không thể xác thực ảnh CCCD.',
            });
          }
        } catch {
          setCccdResult({
            is_valid_cccd: false,
            cccd_number: '',
            full_name: '',
            dob: '',
            reason: 'Lỗi kết nối máy chủ xác thực Google AI.',
          });
        }
        setCccdVerifying(false);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);

  const portalUrl =
    typeof window !== 'undefined' && window.location.hostname.includes('atoan')
      ? 'https://meocung-medusa-atoan.vercel.app'
      : typeof window !== 'undefined' && window.location.hostname.includes('tranglibras-projects.vercel.app')
      ? 'https://meocung-medusa-git-dev-trang-tranglibras-projects.vercel.app'
      : 'https://meocung-medusa-sigma.vercel.app';

  const openSellerPortal = async () => {
    if (!user?.email) {
      window.open(portalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setOpeningPortal(true);
    const win = window.open('about:blank', '_blank');
    let targetUrl = portalUrl;
    try {
      const res = await fetch('/api/marketplace/sso', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.token) {
        targetUrl = `${portalUrl}?sso=${encodeURIComponent(data.token)}`;
      }
    } catch {}
    if (win) {
      win.location.href = targetUrl;
    } else {
      window.location.href = targetUrl;
    }
    setOpeningPortal(false);
  };

  useEffect(() => {
    if (!user?.email) {
      setMyVendor(null);
      return;
    }

    setForm((prev) => ({
      ...prev,
      owner_email: user.email,
      phone: prev.phone || user.phone || '',
    }));

    let cancelled = false;
    setLoadingVendor(true);
    fetch(`/api/marketplace/vendors?owner_email=${encodeURIComponent(user.email)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) {
          setMyVendor(data?.vendor || null);
        }
      })
      .catch(() => {
        if (!cancelled) setMyVendor(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingVendor(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.email, user?.phone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const isLoggedIn = Boolean(user?.email);
    const emailClean = (isLoggedIn && user ? user.email : form.owner_email).trim().toLowerCase();
    const phoneClean = form.phone.trim().replace(/\s+/g, '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailClean)) {
      return setError('Email không hợp lệ (VD: shop@gmail.com).');
    }
    if (!/^(0|\+84)[35789][0-9]{8}$/.test(phoneClean)) {
      return setError('Số điện thoại phải là SĐT Việt Nam 10 chữ số hợp lệ (VD: 0901234567).');
    }
    if (!isLoggedIn) {
      if (form.password.length < 6 || !/[a-zA-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
        return setError('Mật khẩu phải từ 6 ký tự trở lên, bao gồm cả chữ và số.');
      }
      if (form.password !== form.confirm_password) {
        return setError('Mật khẩu xác nhận không khớp!');
      }
    }

    if (!cccdImage || !cccdResult?.is_valid_cccd) {
      return setError('Vui lòng tải lên ảnh CCCD mặt trước hợp lệ và chờ Google AI xác thực thành công trước khi gửi!');
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/marketplace/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          owner_email: emailClean,
          phone: phoneClean,
          use_current_account: isLoggedIn,
          cccd_image: cccdImage,
          cccd_number: cccdResult.cccd_number,
          cccd_name: cccdResult.full_name,
          cccd_verified: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.vendor) {
        setError(data.error || 'Không thể gửi đăng ký gian hàng.');
      } else {
        setCreatedVendor(data.vendor);
        setMyVendor(data.vendor);
        setSuccessDialog(
          `🎉 Đã gửi hồ sơ mở gian hàng "${data.vendor.name}" thành công!\n\nHồ sơ kèm CCCD đã được Google AI xác thực (${cccdResult.cccd_number || 'hợp lệ'}) và đang chờ Admin phê duyệt. Sau khi Admin duyệt, nút "Vào Bảng Quản Trị Seller" sẽ tự động mở khóa.`
        );
      }
    } catch {
      setError('Lỗi kết nối máy chủ.');
    }
    setSubmitting(false);
  };

  const handleSellerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    const result = await login(loginEmail.trim().toLowerCase(), loginPassword);
    setLoggingIn(false);
    if (!result.ok) {
      setLoginError(result.error || 'Email hoặc mật khẩu không đúng.');
    }
  };

  const activeVendor = createdVendor || myVendor;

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
          Tiếp cận hàng nghìn khách hàng nuôi mèo mỗi ngày, quản lý sản phẩm &amp; đơn hàng tách biệt ngay trên Kênh Người Bán.
        </p>
        {!user && (
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('login')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#ff7f5c] font-extrabold text-xs shadow-md hover:bg-orange-50 transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Đã có tài khoản / Shop? Đăng nhập ngay</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200 space-y-1.5">
          <Package className="w-6 h-6 text-[#ff7f5c]" />
          <h3 className="font-bold text-gray-900 text-sm">Quản trị kho &amp; sản phẩm riêng</h3>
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

      {authLoading || loadingVendor ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center text-sm text-gray-500">
          ⏳ Đang kiểm tra thông tin tài khoản và gian hàng...
        </div>
      ) : activeVendor ? (
        <div className="bg-white rounded-3xl border border-emerald-200 p-8 text-center space-y-4 shadow-sm">
          {activeVendor.status === 'approved' ? (
            <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
          ) : (
            <Clock className="w-14 h-14 text-amber-500 mx-auto" />
          )}

          <div className="space-y-1">
            <span
              className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold ${
                activeVendor.status === 'approved'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {activeVendor.status === 'approved' ? '✅ Gian hàng đang hoạt động' : '⏳ Đang chờ Super Admin phê duyệt'}
            </span>
            <h2 className="text-2xl font-black text-gray-900 pt-1">{activeVendor.name}</h2>
          </div>

          <p className="text-sm text-gray-600 max-w-lg mx-auto">
            Đường dẫn gian hàng:{' '}
            <Link href={`/shop/${activeVendor.handle}`} className="font-bold text-[#ff7f5c] hover:underline">
              /shop/{activeVendor.handle}
            </Link>
            <br />
            Tài khoản quản trị Seller Portal: <strong>{activeVendor.owner_email}</strong> (dùng chung mật khẩu tài khoản Mèo Cưng của bạn).
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {activeVendor.status === 'approved' ? (
              <>
                <Link
                  href={`/shop/${activeVendor.handle}`}
                  className="px-5 py-2.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold"
                >
                  🏬 Xem Trang Gian Hàng
                </Link>
                <button
                  type="button"
                  onClick={openSellerPortal}
                  disabled={openingPortal}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  <span>{openingPortal ? '⏳ Đang đăng nhập bảng quản trị...' : '🚀 Vào Bảng Quản Trị Seller'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="px-5 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold max-w-md">
                {activeVendor.status === 'suspended'
                  ? '🚫 Gian hàng của bạn hiện đang bị tạm khóa. Vui lòng liên hệ Admin sàn để được hỗ trợ.'
                  : '⏳ Hồ sơ mở gian hàng đang chờ Admin phê duyệt. Ngay sau khi Admin duyệt, nút "Vào Bảng Quản Trị Seller" sẽ tự động hiện tại đây!'}
              </div>
            )}
          </div>

          <div className="pt-4 mt-4 border-t border-gray-100 text-xs text-gray-500 flex flex-col sm:flex-row items-center justify-center gap-2">
            <span>Theo chuẩn sàn Shopee, mỗi Gmail chỉ quản lý 1 gian hàng. Muốn mở thêm shop mới?</span>
            <button
              type="button"
              onClick={async () => {
                setCreatedVendor(null);
                setMyVendor(null);
                await logout();
                setActiveTab('register');
              }}
              className="font-bold text-[#ff7f5c] hover:underline cursor-pointer"
            >
              Đăng xuất để dùng Gmail khác →
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-5">
          {!user && (
            <div className="flex border-b border-gray-100 gap-2 pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('register')}
                className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                  activeTab === 'register'
                    ? 'bg-[#ff7f5c] text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                📝 Đăng Ký Mở Shop Mới
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('login')}
                className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                  activeTab === 'login'
                    ? 'bg-[#ff7f5c] text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                🔐 Đăng Nhập Kênh Người Bán
              </button>
            </div>
          )}

          {!user && activeTab === 'login' ? (
            <form onSubmit={handleSellerLogin} className="space-y-4 max-w-md mx-auto py-4">
              <div className="text-center space-y-1">
                <h2 className="text-lg font-black text-gray-900">Đăng Nhập Tài Khoản Người Bán</h2>
                <p className="text-xs text-gray-500">
                  Đăng nhập bằng Gmail &amp; mật khẩu đã đăng ký trên Mèo Cưng để kiểm tra trạng thái Shop hoặc mở Shop mới.
                </p>
              </div>
              {loginError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold">
                  ⚠️ {loginError}
                </div>
              )}
              <div className="text-xs space-y-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Email (Gmail) *</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="shop@gmail.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Mật khẩu *</label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white font-bold text-xs shadow-md transition cursor-pointer"
              >
                {loggingIn ? '⏳ Đang đăng nhập...' : '🔐 Đăng Nhập & Kiểm Tra Gian Hàng'}
              </button>
              <div className="pt-2 text-center">
                <a
                  href={portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-[#ff7f5c] hover:underline"
                >
                  Hoặc mở thẳng trang quản trị Seller Portal →
                </a>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <h2 className="text-lg font-black text-gray-900 border-b border-gray-100 pb-3">
                📝 Thông Tin Đăng Ký Mở Shop (Seller Onboarding)
              </h2>

              {user ? (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5">
                  <UserCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <div>
                    <p className="font-bold">
                      Đang mở Shop bằng tài khoản: {user.name} ({user.email})
                    </p>
                    <p className="text-emerald-700 mt-0.5">
                      Bạn không cần nhập lại Email hay tạo mật khẩu mới — Seller Portal sẽ dùng chung Gmail &amp; mật khẩu hiện tại của bạn.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-orange-50 border border-orange-200 text-orange-800 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>💡 Đã có tài khoản khách hàng trên Mèo Cưng? Đăng nhập để dùng luôn Gmail hiện tại.</span>
                  <Link
                    href="/login?redirect=/kenh-nguoi-ban"
                    className="font-extrabold text-[#ff7f5c] hover:underline"
                  >
                    Đăng nhập ngay →
                  </Link>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                  <span>⚠️ {error}</span>
                  {!user && error.includes('đăng nhập') && (
                    <button
                      type="button"
                      onClick={() => {
                        setLoginEmail(form.owner_email);
                        setError('');
                        setActiveTab('login');
                      }}
                      className="font-extrabold text-[#ff7f5c] hover:underline cursor-pointer"
                    >
                      Chuyển sang Đăng nhập →
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Tên Gian Hàng (Shop) *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="VD: Pet House Sài Gòn"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Số điện thoại liên hệ *</label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0901234567"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]"
                  />
                </div>

                {!user && (
                  <>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Email đăng nhập Seller Portal *</label>
                      <input
                        type="email"
                        required
                        value={form.owner_email}
                        onChange={(e) => setForm({ ...form, owner_email: e.target.value })}
                        placeholder="shop@gmail.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Mật khẩu quản trị Shop * (chữ + số, &ge; 6 ký tự)</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        placeholder="VD: Shop@123"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Xác nhận mật khẩu *</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={form.confirm_password}
                        onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                        placeholder="Nhập lại mật khẩu"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="text-xs">
                <label className="block font-bold text-gray-700 mb-1">Địa chỉ kho lấy hàng *</label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="VD: 45 Lê Lợi, Quận 1, TP.HCM"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]"
                />
              </div>
              <div className="text-xs">
                <label className="block font-bold text-gray-700 mb-1">Giới thiệu gian hàng &amp; mặt hàng kinh doanh</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Chuyên hạt dinh dưỡng, pate, phụ kiện chính hãng cho mèo..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#ff7f5c]"
                />
              </div>
              {/* Xác thực CCCD bằng Google AI Vision (Bắt buộc) */}
              <div className="text-xs space-y-2 p-4 rounded-2xl bg-orange-50/60 border border-orange-200/80">
                <label className="block font-bold text-gray-800">
                  🪪 Ảnh CCCD mặt trước (Bắt buộc — Xác thực tự động bằng Google AI Vision) *
                </label>
                <p className="text-[11px] text-gray-500">
                  Hệ thống sử dụng Google Vision AI để kiểm tra thẻ CCCD hợp lệ và gửi kèm cho Admin phê duyệt tài khoản Seller.
                </p>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCccdUpload}
                  className="block w-full text-xs text-gray-700 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#ff7f5c] file:text-white hover:file:bg-[#f0643d] cursor-pointer"
                />
                {cccdImage && (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-2">
                    <img
                      src={cccdImage}
                      alt="Ảnh CCCD đã tải lên"
                      className="w-40 h-24 object-cover rounded-xl border border-gray-200 bg-white shadow-xs"
                    />
                    <div className="space-y-1">
                      {cccdVerifying ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[11px]">
                          ⏳ Đang quét &amp; xác thực CCCD bằng Google AI...
                        </span>
                      ) : cccdResult?.is_valid_cccd ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px]">
                            ✅ Xác thực CCCD hợp lệ (Google AI)
                          </span>
                          <p className="text-[11px] text-gray-700">
                            {cccdResult.cccd_number && <>Số CCCD: <strong>{cccdResult.cccd_number}</strong></>}
                            {cccdResult.full_name && <> • Họ tên: <strong>{cccdResult.full_name}</strong></>}
                          </p>
                        </div>
                      ) : cccdResult ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 font-bold text-[11px]">
                          ❌ {cccdResult.reason || 'Ảnh không phải CCCD hợp lệ, vui lòng chụp rõ nét hơn!'}
                        </span>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || cccdVerifying}
                  className="px-6 py-3 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] disabled:opacity-60 text-white font-bold text-xs shadow-md transition cursor-pointer"
                >
                  {submitting ? '⏳ Đang gửi hồ sơ...' : '🚀 Gửi Đăng Ký Mở Gian Hàng'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <CatDialog
        open={Boolean(successDialog)}
        title="Đã gửi hồ sơ mở Gian hàng!"
        message={successDialog}
        confirmText="Đã hiểu"
        onConfirm={() => setSuccessDialog('')}
        onClose={() => setSuccessDialog('')}
      />
    </div>
  );
}
