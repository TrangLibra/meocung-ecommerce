'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Search, Navigation, X, Check } from 'lucide-react';

interface MapAddressPickerProps {
  open: boolean;
  initialAddress?: string;
  onSelect: (address: string) => void;
  onClose: () => void;
}

interface GeoResult {
  display_name: string;
  lat: string;
  lon: string;
}

declare global {
  interface Window {
    L?: any;
  }
}

function loadLeaflet(): Promise<any> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('SSR'));
    if (window.L) return resolve(window.L);
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    const existing = document.getElementById('leaflet-js') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(window.L));
      return;
    }
    const script = document.createElement('script');
    script.id = 'leaflet-js';
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => resolve(window.L);
    script.onerror = () => reject(new Error('Failed to load Leaflet'));
    document.head.appendChild(script);
  });
}

export default function MapAddressPicker({
  open,
  initialAddress = '',
  onSelect,
  onClose,
}: MapAddressPickerProps) {
  const [searchText, setSearchText] = useState(initialAddress);
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [reverseLoading, setReverseLoading] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lon: number }>({
    lat: 10.7769,
    lon: 106.7009,
  });
  const [pickedAddress, setPickedAddress] = useState(initialAddress);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  const reverseGeocode = async (lat: number, lon: number) => {
    setReverseLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=vi`
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.display_name) {
          setPickedAddress(data.display_name);
          setSearchText(data.display_name);
        }
      }
    } catch {}
    setReverseLoading(false);
  };

  useEffect(() => {
    if (!open) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
      return;
    }

    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !mapContainerRef.current || mapInstanceRef.current) return;
        const map = L.map(mapContainerRef.current).setView([coords.lat, coords.lon], 15);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap',
          maxZoom: 19,
        }).addTo(map);

        const marker = L.marker([coords.lat, coords.lon], { draggable: true }).addTo(map);
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          setCoords({ lat: pos.lat, lon: pos.lng });
          reverseGeocode(pos.lat, pos.lng);
        });

        map.on('click', (e: any) => {
          const { lat, lng } = e.latlng;
          marker.setLatLng([lat, lng]);
          setCoords({ lat, lon: lng });
          reverseGeocode(lat, lng);
        });

        mapInstanceRef.current = map;
        markerRef.current = marker;
        setTimeout(() => map.invalidateSize(), 150);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [open]);

  const movePinTo = (lat: number, lon: number) => {
    setCoords({ lat, lon });
    if (mapInstanceRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lon]);
      mapInstanceRef.current.setView([lat, lon], 16, { animate: true });
    }
  };

  if (!open) return null;

  const mergeHouseNumber = (query: string, displayName: string): string => {
    const m = query.trim().match(/^(\d+[A-Za-z0-9/\-]*)\s+/);
    if (!m) return displayName;
    const houseNo = m[1];
    if (displayName.toLowerCase().startsWith(houseNo.toLowerCase())) return displayName;
    return `${houseNo} ${displayName}`;
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchText.trim();
    if (!q) return;
    setSearching(true);
    try {
      // Nếu địa chỉ có dạng hẻm "86/33 đình phong phú", ưu tiên tìm "Hẻm 86 đình phong phú" để ghim đúng hẻm
      const alleyMatch = q.match(/^(\d+)\/\S+\s+(.+)$/);
      const queries = alleyMatch ? [`Hẻm ${alleyMatch[1]} ${alleyMatch[2]}`, q] : [q];
      let found: GeoResult[] = [];
      for (const queryStr of queries) {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&countrycodes=vn&limit=5&q=${encodeURIComponent(queryStr)}`
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            found = data;
            break;
          }
        }
      }
      const mapped = found.map((item: GeoResult) => ({
        ...item,
        display_name: mergeHouseNumber(q, item.display_name),
      }));
      setResults(mapped);
      if (mapped.length > 0) {
        movePinTo(Number(mapped[0].lat), Number(mapped[0].lon));
        setPickedAddress(mapped[0].display_name);
      }
    } catch {}
    setSearching(false);
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        movePinTo(lat, lon);
        await reverseGeocode(lat, lon);
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92vh] bg-white rounded-3xl border border-gray-200 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-orange-50/50 shrink-0">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#ff7f5c]" />
            <div>
              <h3 className="text-sm sm:text-base font-black text-gray-900">
                Chọn địa chỉ trực tiếp trên bản đồ
              </h3>
              <p className="text-[11px] text-gray-500">
                Chạm vào bất kỳ điểm nào trên bản đồ hoặc kéo ghim để lấy địa chỉ chính xác
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-gray-200 text-gray-500 hover:text-gray-900 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1">
          <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Nhập tên đường, phường, quận (VD: Nguyễn Huệ, Quận 1)..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 text-xs text-gray-900 outline-none focus:border-[#ff7f5c]"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2.5 rounded-xl bg-[#ff7f5c] hover:bg-[#f0643d] text-white font-bold text-xs shrink-0 cursor-pointer"
            >
              {searching ? 'Đang tìm...' : 'Tìm kiếm'}
            </button>
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              className="px-3.5 py-2.5 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-[#ff7f5c] font-bold text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{locating ? 'Đang định vị...' : 'Vị trí của tôi'}</span>
            </button>
          </form>

          {results.length > 0 && (
            <div className="rounded-xl border border-gray-200 divide-y divide-gray-100 max-h-32 overflow-y-auto">
              {results.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    movePinTo(Number(r.lat), Number(r.lon));
                    setPickedAddress(r.display_name);
                    setSearchText(r.display_name);
                    setResults([]);
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-orange-50 text-gray-700 flex items-start gap-2"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#ff7f5c] shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{r.display_name}</span>
                </button>
              ))}
            </div>
          )}

          <div
            ref={mapContainerRef}
            className="w-full h-[300px] sm:h-[340px] rounded-2xl overflow-hidden border border-gray-200 bg-gray-100 z-0"
          />

          <div className="p-3 rounded-xl bg-orange-50/60 border border-orange-100 text-xs space-y-1">
            <span className="text-[10px] font-bold text-gray-500 uppercase block">
              Địa chỉ đang ghim (có thể chỉnh thêm số nhà / hẻm):
            </span>
            <input
              type="text"
              value={reverseLoading ? 'Đang lấy tên đường tại điểm vừa chọn...' : pickedAddress}
              onChange={(e) => setPickedAddress(e.target.value)}
              disabled={reverseLoading}
              placeholder="Nhấn lên bản đồ hoặc nhập số nhà, tên đường..."
              className="w-full px-3 py-2 rounded-lg bg-white border border-orange-200 font-bold text-gray-900 text-xs outline-none focus:border-[#ff7f5c]"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-gray-100 flex items-center justify-end gap-2 bg-gray-50/60 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-white border border-gray-200 text-gray-600 text-xs font-bold"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={!pickedAddress.trim() || reverseLoading}
            onClick={() => {
              onSelect(pickedAddress.trim());
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Xác nhận địa chỉ này</span>
          </button>
        </div>
      </div>
    </div>
  );
}
