'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const EXTRA_GALLERY_POOL = [
  'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1519052537078-e6302a4968d4?w=800&auto=format&fit=crop&q=80',
];

interface ProductImageGalleryProps {
  primaryImage: string;
  images?: string[];
  alt: string;
}

export default function ProductImageGallery({
  primaryImage,
  images,
  alt,
}: ProductImageGalleryProps) {
  const gallery = useMemo(() => {
    const base = [
      ...(primaryImage ? [primaryImage] : []),
      ...(Array.isArray(images) ? images.filter(Boolean) : []),
    ];
    const unique = Array.from(new Set(base));
    for (const extra of EXTRA_GALLERY_POOL) {
      if (unique.length >= 4) break;
      if (!unique.includes(extra)) unique.push(extra);
    }
    return unique;
  }, [primaryImage, images]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
  }, [primaryImage]);

  useEffect(() => {
    if (paused || gallery.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % gallery.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [paused, gallery.length]);

  const goPrev = () => setActiveIdx((prev) => (prev - 1 + gallery.length) % gallery.length);
  const goNext = () => setActiveIdx((prev) => (prev + 1) % gallery.length);

  return (
    <div
      className="space-y-3"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Main Slide */}
      <div className="aspect-square rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 relative group">
        <img
          src={gallery[activeIdx] || primaryImage}
          alt={alt}
          className="w-full h-full object-cover transition-all duration-500"
        />

        {gallery.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Ảnh trước"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-gray-800 shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Ảnh tiếp theo"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-gray-800 shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/35 backdrop-blur-xs px-2.5 py-1 rounded-full">
              {gallery.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-label={`Xem ảnh ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === activeIdx ? 'w-5 bg-[#ff7f5c]' : 'w-1.5 bg-white/70 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Thumbnail Strip */}
      {gallery.length > 1 && (
        <div className="grid grid-cols-4 gap-2.5">
          {gallery.map((imgUrl, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`aspect-square rounded-xl overflow-hidden border-2 transition cursor-pointer ${
                idx === activeIdx
                  ? 'border-[#ff7f5c] ring-2 ring-orange-100'
                  : 'border-gray-100 opacity-75 hover:opacity-100'
              }`}
            >
              <img src={imgUrl} alt={`${alt} ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
