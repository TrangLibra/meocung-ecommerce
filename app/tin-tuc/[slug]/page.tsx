import React from 'react';
import Link from 'next/link';
import { Pool } from 'pg';
import { Store, MapPin, Phone, Package, ArrowRight } from 'lucide-react';

export const dynamic = 'force-dynamic';

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
});

async function getApprovedVendors() {
  try {
    const res = await pool.query(`
      SELECT v.*,
        (SELECT COUNT(*)::int FROM product p WHERE p.deleted_at IS NULL AND (p.metadata->>'vendor_id' = v.id OR LOWER(COALESCE(p.metadata->>'vendor','')) = LOWER(v.name))) AS product_count
      FROM marketplace_vendors v
      WHERE v.deleted_at IS NULL AND v.status = 'approved' AND v.id <> 'vendor_meocung_official'
      ORDER BY v.created_at ASC
    `);
    return res.rows || [];
  } catch {
    return [];
  }
}

export default async function ShopsDirectoryPage() {
  const vendors = await getApprovedVendors();

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      <div className="bg-gradient-to-r from-[#ff7f5c] to-amber-500 rounded-3xl p-7 sm:p-10 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
            <Store className="w-4 h-4" />
            <span>MÃ¨o CÆ°ng Marketplace</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black">Há»‡ Thá»‘ng Gian HÃ ng Äá»‘i TÃ¡c</h1>
          <p className="text-xs sm:text-sm opacity-90 max-w-2xl">
            KhÃ¡m phÃ¡ cÃ¡c cá»­a hÃ ng thÃº cÆ°ng chÃ­nh hÃ£ng, nhÃ  phÃ¢n phá»‘i háº¡t &amp; phá»¥ kiá»‡n uy tÃ­n Ä‘ang bÃ¡n trÃªn sÃ n MÃ¨o CÆ°ng.
          </p>
        </div>
        <Link
          href="/kenh-nguoi-ban"
          className="px-5 py-3 rounded-full bg-white text-[#ff7f5c] font-extrabold text-xs shadow-md hover:bg-orange-50 transition self-start md:self-auto shrink-0"
        >
          ðŸª ÄÄƒng kÃ½ má»Ÿ Gian hÃ ng â†’
        </Link>
      </div>

      {vendors.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-3xl border border-dashed border-gray-200 text-sm text-gray-500">
          Hiá»‡n chÆ°a cÃ³ gian hÃ ng nÃ o Ä‘Æ°á»£c duyá»‡t.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {vendors.map((v: any) => (
            <Link
              key={v.id}
              href={`/shop/${v.handle}`}
              className="group bg-white rounded-3xl border border-gray-200 overflow-hidden hover:shadow-xl hover:-translate-y-0.5 transition-all flex flex-col"
            >
              <div className="h-32 bg-gradient-to-r from-orange-100 to-amber-100 relative overflow-hidden">
                {v.banner && (
                  <img
                    src={v.banner}
                    alt={v.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                )}
              </div>
              <div className="p-5 pt-0 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-end gap-3 -mt-8 relative z-10 mb-3">
                    <img
                      src={v.logo || 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=200'}
                      alt={v.name}
                      className="w-16 h-16 rounded-2xl object-cover border-4 border-white shadow bg-white shrink-0"
                    />
                    <div className="pb-1 min-w-0">
                      <h2 className="font-black text-gray-900 text-base truncate">{v.name}</h2>
                      <span className="text-[11px] font-bold text-[#ff7f5c] inline-flex items-center gap-1">
                        <Package className="w-3 h-3" /> {v.product_count || 0} sáº£n pháº©m
                      </span>
                    </div>
                  </div>

                  {v.description && (
                    <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed mb-3">{v.description}</p>
                  )}

                  <div className="space-y-1 text-[11px] text-gray-500">
                    {v.address && (
                      <div className="flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span className="truncate">{v.address}</span>
                      </div>
                    )}
                    {v.phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span>{v.phone}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-[#ff7f5c]">
                  <span>GhÃ© thÄƒm gian hÃ ng</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
