'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { User, Phone, MapPin, Mail, ShieldCheck, Package, Save, CheckCircle2 } from 'lucide-react';
import CatDialog from '@/components/CatDialog';
import SellerProfileSection from '@/components/SellerProfileSection';
import FollowedShopsSection from '@/components/FollowedShopsSection';

interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  avatar?: string;
  role?: string;
}

export default function ProfilePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [avatar, setAvatar] = useState('');
  const [dialogMsg, setDialogMsg] = useState('');

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setName(data.user.name || '');
          setPhone(data.user.phone || '');
          setAddress(data.user.address || '');
          setAvatar(data.user.avatar || '');
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handlePickAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        setAvatar(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setDialogMsg('Vui lòng nhập họ tên của bạn.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          avatar: avatar || '',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.user) {
        setUser(data.user);
        try {
          localStorage.setItem(
            'meocung_checkout_info',
            JSON.stringify({ name: name.trim(), phone: phone.trim(), address: address.trim() })
          );
        } catch {}
        setDialogMsg('Đã cập nhật thông tin cá nhân thành công!');
      } else {
        setDialogMsg(data?.error || 'Không thể lưu thông tin lúc này.');
      }
    } catch {
      setDialogMsg('Lỗi kết nối, vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center text-sm text-gray-500 font-medium">
        Đang tải thông tin cá nhân...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-16 bg-white p-8 rounded-3xl border border-gray-200 text-center space-y-4 shadow-sm">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-3xl">
          🐱
        </div>
        <h1 className="text-xl font-black text-gray-900">Bạn chưa đăng nhập</h1>
        <p className="text-sm text-gray-500">
          Vui lòng đăng nhập tài khoản Mèo Cưng để xem và chỉnh sửa thông tin cá nhân của bạn.
        </p>
        <Link
          href="/login"
          className="inline-block px-6 py-3 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white font-bold text-sm shadow-md shadow-orange-200 transition"
        >
          Đăng nhập ngay
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      <div className="bg-gradient-to-r from-orange-50 via-white to-orange-50 p-6 sm:p-8 rounded-3xl border border-orange-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <label className="relative cursor-pointer group shrink-0" title="Bấm để đổi ảnh đại diện">
            {avatar ? (
              <img
                src={avatar}
                alt={user.name || 'Avatar'}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-[#ff7f5c] shadow-md shadow-orange-200"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#ff7f5c] text-white flex items-center justify-center text-2xl font-black shadow-md shadow-orange-200">
                {(user.name || user.email || 'M').charAt(0).toUpperCase()}
              </div>
            )}
            <span className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-white border border-orange-200 shadow text-xs flex items-center justify-center group-hover:scale-110 transition">
              📷
            </span>
            <input type="file" accept="image/*" onChange={handlePickAvatar} className="hidden" />
          </label>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900">Thông Tin Cá Nhân</h1>
            <p className="text-xs sm:text-sm text-gray-500 flex items-center gap-1.5 mt-0.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span>{user.email}</span>
            </p>
            <label className="inline-block mt-1.5 text-[11px] font-bold text-[#ff7f5c] hover:underline cursor-pointer">
              📷 Đổi ảnh đại diện
              <input type="file" accept="image/*" onChange={handlePickAvatar} className="hidden" />
            </label>
          </div>
        </div>
        <Link
          href="/orders"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-orange-200 text-[#ff7f5c] hover:bg-orange-50 font-bold text-xs shadow-xs transition"
        >
          <Package className="w-4 h-4" />
          <span>Trạng thái đơn hàng</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleSave} className="lg:col-span-4 bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4 lg:sticky lg:top-24">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#ff7f5c]" />
              <span>Họ và tên *</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nhập họ tên của bạn"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-900 outline-none focus:border-[#ff7f5c]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#ff7f5c]" />
              <span>Số điện thoại</span>
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="VD: 0901234567"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-900 outline-none focus:border-[#ff7f5c]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-700 uppercase flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-[#ff7f5c]" />
            <span>Email tài khoản</span>
          </label>
          <input
            type="email"
            disabled
            value={user.email}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-500 cursor-not-allowed"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-700 uppercase flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#ff7f5c]" />
            <span>Địa chỉ giao hàng mặc định</span>
          </label>
          <textarea
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Số nhà, đường, phường/xã, quận/huyện, TP.HCM..."
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-900 outline-none focus:border-[#ff7f5c] resize-none"
          />
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100">
          <span className="text-xs text-gray-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Thông tin được tự động điền sẵn khi bạn đặt hàng</span>
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white font-bold text-sm shadow-md shadow-orange-200 disabled:opacity-60 transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Đang lưu...' : 'Lưu thông tin'}</span>
          </button>
        </div>
      </form>

      <div className="lg:col-span-8 space-y-6">
        {user?.email && <SellerProfileSection email={user.email} />}
        <FollowedShopsSection />
      </div>
      </div>

      <CatDialog
        open={Boolean(dialogMsg)}
        title="Thông báo Mèo Cưng"
        message={dialogMsg}
        mode="alert"
        onConfirm={() => setDialogMsg('')}
        onClose={() => setDialogMsg('')}
      />
    </div>
  );
}
