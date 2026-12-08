'use client';

import React, { useEffect, useState } from 'react';
import { Heart, Check, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function FollowShopButton({ vendorId }: { vendorId: string }) {
  const router = useRouter();
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!vendorId) return;
    fetch(`/api/marketplace/follow?vendor_id=${encodeURIComponent(vendorId)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setIsFollowing(Boolean(data.isFollowing));
          setFollowerCount(Number(data.followerCount || 0));
        }
      })
      .catch(() => {});
  }, [vendorId]);

  const handleToggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/marketplace/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vendor_id: vendorId }),
      });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setIsFollowing(Boolean(data.isFollowing));
        setFollowerCount(Number(data.followerCount || 0));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={handleToggle}
        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition shadow-sm cursor-pointer disabled:opacity-60 ${
          isFollowing
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100'
            : 'bg-[#ff7f5c] text-white hover:bg-[#f0643d]'
        }`}
      >
        {isFollowing ? <Check className="w-3.5 h-3.5" /> : <Heart className="w-3.5 h-3.5" />}
        <span>{isFollowing ? 'Đang theo dõi' : '+ Theo dõi Shop'}</span>
      </button>
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 bg-gray-100 px-3 py-2 rounded-full">
        <Users className="w-3.5 h-3.5 text-[#ff7f5c]" />
        <span>{followerCount} người theo dõi</span>
      </span>
    </div>
  );
}
