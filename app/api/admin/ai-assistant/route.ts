import { NextResponse } from 'next/server';
import { Pool } from 'pg';
import { createNeonVoucher, deleteNeonVoucher, listNeonVouchers } from '@/lib/neon-vouchers';
import {
  listNeonProducts,
  upsertNeonProduct,
  deleteNeonProduct,
  listNeonCategories,
  createNeonCategory,
  deleteNeonCategory,
} from '@/lib/neon-products';
import { listNeonOrders, updateNeonOrder, deleteNeonOrder, type OrderStatus } from '@/lib/neon-orders';
import { createNeonUser, listNeonUsers, deleteNeonUser } from '@/lib/neon-users';
import { recordAdminAuditLog } from '@/lib/neon-audit-logs';
import { createNeonNewsPost, deleteNeonNewsPost, listNeonNewsPosts, updateNeonNewsPost } from '@/lib/neon-posts';

const aiPgPool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
});

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

async function callGeminiJson(
  apiKey: string,
  systemPrompt: string,
  userMessage: string,
  files: { name: string; mimeType: string; textContent?: string; base64?: string }[] = [],
  callerLabel = 'Admin'
) {
  const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
  let lastErr = '';
  const parts: any[] = [];
  let extraText = '';
  for (const f of files.slice(0, 5)) {
    if (f.textContent) {
      extraText += `\n\n--- Ná»˜I DUNG FILE: ${f.name} ---\n${f.textContent}\n--- Háº¾T FILE ---`;
    } else if (f.base64) {
      if (f.mimeType === 'application/pdf' || f.mimeType.startsWith('image/')) {
        parts.push({ inlineData: { mimeType: f.mimeType, data: f.base64 } });
      } else {
        // Best-effort UTF-8 text extraction for DOCX/XML/etc.
        try {
          const decoded = Buffer.from(f.base64, 'base64').toString('utf8').replace(/<[^>]+>/g, ' ').replace(/[^\x20-\x7E\u00C0-\u1EF9\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();
          if (decoded) {
            extraText += `\n\n--- Ná»˜I DUNG TRÃCH XUáº¤T Tá»ª FILE: ${f.name} ---\n${decoded.slice(0, 15000)}\n--- Háº¾T FILE ---`;
          }
        } catch {}
      }
    }
  }
  parts.unshift({ text: `${systemPrompt}${extraText}\n\nYÃªu cáº§u cá»§a ${callerLabel}: ${userMessage}` });

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts,
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (text) return JSON.parse(text);
    } else {
      lastErr = await res.text().catch(() => String(res.status));
    }
  }
  throw new Error(lastErr || 'KhÃ´ng thá»ƒ gá»i Gemini API.');
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const attachedImage = typeof body.image === 'string' ? body.image.trim() : '';
    const attachedVideo = typeof body.video === 'string' ? body.video.trim() : '';
    const excelRows = Array.isArray(body.excelRows) ? body.excelRows : [];
    const attachedFiles = Array.isArray(body.files) ? body.files : [];
    const isSeller = body.role === 'seller' && typeof body.vendorId === 'string' && body.vendorId.trim().length > 0;
    const sellerVendorId = isSeller ? body.vendorId.trim() : '';
    const sellerVendorName = isSeller && typeof body.vendorName === 'string' && body.vendorName.trim() ? body.vendorName.trim() : 'Gian hÃ ng Seller';

    // Fast bulk import OR bulk delete from Excel + matched folder images
    if (excelRows.length > 0) {
      if (!isSeller) {
        return NextResponse.json(
          {
            reply: 'âš ï¸ á»ž mÃ´ hÃ¬nh **SÃ n thuáº§n (Pure Marketplace)**, chá»‰ tÃ i khoáº£n **Seller (KÃªnh NgÆ°á»i BÃ¡n)** má»›i Ä‘Æ°á»£c nháº­p/xÃ³a hÃ ng loáº¡t sáº£n pháº©m tá»« Excel. Admin chá»‰ duyá»‡t gian hÃ ng, chá»‰nh hoa há»“ng vÃ  gá»¡ sáº£n pháº©m vi pháº¡m.',
            actionExecuted: false,
            actionType: 'forbidden_role',
            refreshTargets: [],
          },
          { status: 200, headers: CORS_HEADERS }
        );
      }
      const pickField = (row: Record<string, any>, regex: RegExp) => {
        const k = Object.keys(row).find((key) => regex.test(key));
        return k ? row[k] : undefined;
      };
      const isDeleteIntent = /(xÃ³a|xoa|delete|remove|gá»¡|huá»·|há»§y)/i.test(message);

      if (isDeleteIntent) {
        const existingProducts = await listNeonProducts().catch(() => []);
        const targetNames = new Set<string>();
        const targetSkus = new Set<string>();
        for (const raw of excelRows.slice(0, 200)) {
          if (!raw || typeof raw !== 'object') continue;
          const n = String(pickField(raw, /ten|tÃªn|name|title|san pham|sáº£n pháº©m/i) || '').trim().toLowerCase();
          const s = String(pickField(raw, /sku|ma|mÃ£/i) || '').trim().toLowerCase();
          if (n) targetNames.add(n);
          if (s) targetSkus.add(s);
        }
        let deletedCount = 0;
        const deletedItems: any[] = [];
        for (const p of existingProducts) {
          const pName = (p.name || '').trim().toLowerCase();
          const pSku = (p.sku || '').trim().toLowerCase();
          if ((pName && targetNames.has(pName)) || (pSku && targetSkus.has(pSku))) {
            await deleteNeonProduct(p.id);
            deletedCount++;
            deletedItems.push({ name: p.name, sku: p.sku || '', price: p.price, note: 'ÄÃ£ xÃ³a' });
          }
        }
        if (deletedCount > 0) {
          await recordAdminAuditLog({
            actor: 'Admin (Trá»£ lÃ½ AI)',
            action: 'XÃ³a hÃ ng loáº¡t tá»« Excel',
            target: `${deletedCount} sáº£n pháº©m`,
            detail: `ÄÃ£ xÃ³a ${deletedCount} sáº£n pháº©m khá»›p vá»›i file Excel`,
            items: deletedItems,
          }).catch(() => {});
        }
        return NextResponse.json(
          {
            reply: deletedCount > 0
              ? `ðŸ—‘ï¸ ÄÃ£ Ä‘á»c file Excel vÃ  xÃ³a thÃ nh cÃ´ng **${deletedCount} sáº£n pháº©m** khá»i há»‡ thá»‘ng!`
              : 'âš ï¸ KhÃ´ng tÃ¬m tháº¥y sáº£n pháº©m nÃ o khá»›p vá»›i file Excel Ä‘á»ƒ xÃ³a.',
            actionExecuted: deletedCount > 0,
            actionType: 'bulk_delete_excel',
            refreshTargets: deletedCount > 0 ? ['products'] : [],
          },
          { status: 200, headers: CORS_HEADERS }
        );
      }

      const DEFAULT_CAT_IMGS: Record<string, string> = {
        'thuc-an-hat': 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=800&auto=format&fit=crop&q=80',
        'pate-cho-meo': 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=800&auto=format&fit=crop&q=80',
        'cat-ve-sinh': 'https://images.unsplash.com/photo-1563865436874-9aef32095fad?w=800&auto=format&fit=crop&q=80',
        'phu-kien': 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=800&auto=format&fit=crop&q=80',
      };
      const existingProducts = await listNeonProducts().catch(() => []);
      const createdList: string[] = [];
      const mergedList: string[] = [];
      const auditItems: any[] = [];
      let matchedImgCount = 0;
      for (const raw of excelRows.slice(0, 100)) {
        if (!raw || typeof raw !== 'object') continue;
        const name = String(pickField(raw, /ten|tÃªn|name|title|san pham|sáº£n pháº©m/i) || '').trim();
        if (!name) continue;
        const priceRaw = String(pickField(raw, /gia|giÃ¡|price/i) || '100000').replace(/[^\d]/g, '');
        const price = Number(priceRaw) || 100000;
        const invRaw = String(pickField(raw, /ton|tá»“n|kho|inventory|stock|so luong|sá»‘ lÆ°á»£ng/i) || '50').replace(/[^\d]/g, '');
        const inventory = Number(invRaw) || 50;
        const weight = String(pickField(raw, /khoi luong|khá»‘i lÆ°á»£ng|weight|size/i) || '1kg').trim();
        const sku = String(pickField(raw, /sku|ma|mÃ£/i) || '').trim();
        const catRaw = String(pickField(raw, /danh muc|danh má»¥c|category|loai|loáº¡i/i) || 'thuc-an-hat').trim().toLowerCase();
        const category = catRaw.includes('pate') ? 'pate-cho-meo' : catRaw.includes('cat') || catRaw.includes('cÃ¡t') ? 'cat-ve-sinh' : catRaw.includes('phu') || catRaw.includes('phá»¥') || catRaw.includes('do choi') || catRaw.includes('Ä‘á»“ chÆ¡i') ? 'phu-kien' : 'thuc-an-hat';
        const desc = String(pickField(raw, /mo ta|mÃ´ táº£|desc/i) || `Sáº£n pháº©m ${name} chÃ­nh hÃ£ng MÃ¨o CÆ°ng Pet Shop.`).trim();
        const directImg = String(pickField(raw, /^(áº£nh|anh|hÃ¬nh|hinh|image|img|photo|thumbnail|url áº£nh|link áº£nh|file áº£nh)/i) || '').trim();
        const videoUrl = String(pickField(raw, /^(video|video_url|link video|url video|vd)/i) || '').trim();
        const matchedImg = typeof raw.__matchedImage === 'string' && raw.__matchedImage ? raw.__matchedImage : '';
        if (matchedImg) matchedImgCount++;
        const finalImg = matchedImg || (directImg.startsWith('http') || directImg.startsWith('data:') ? directImg : DEFAULT_CAT_IMGS[category]);

        // Náº¿u trÃ¹ng SKU hoáº·c trÃ¹ng TÃªn sáº£n pháº©m -> cá»™ng dá»“n sá»‘ lÆ°á»£ng tá»“n kho
        const duplicate = existingProducts.find((ep) => {
          const sameSku = sku && ep.sku && ep.sku.trim().toLowerCase() === sku.toLowerCase();
          const sameName = ep.name && ep.name.trim().toLowerCase() === name.toLowerCase();
          return Boolean(sameSku || sameName);
        });

        if (duplicate) {
          const nextInventory = (Number(duplicate.inventory) || 0) + inventory;
          const updated = await upsertNeonProduct({
            ...duplicate,
            id: duplicate.id,
            price,
            inventory: nextInventory,
            weight: weight || duplicate.weight,
            image: finalImg || duplicate.image,
            video_url: videoUrl || duplicate.video_url || '',
            description: desc || duplicate.description,
          });
          duplicate.inventory = updated.inventory;
          mergedList.push(`${name} (+${inventory} â†’ ${nextInventory})`);
          auditItems.push({
            name,
            sku,
            category,
            weight,
            price,
            inventory: nextInventory,
            image: finalImg,
            description: desc,
            note: `Cá»™ng dá»“n tá»“n kho +${inventory} (tá»•ng ${nextInventory})`,
          });
        } else {
          const created = await upsertNeonProduct({
            name,
            sku,
            price,
            inventory,
            weight,
            category,
            image: finalImg,
            video_url: videoUrl || '',
            description: desc,
          });
          existingProducts.push(created);
          createdList.push(name);
          auditItems.push({
            name,
            sku,
            category,
            weight,
            price,
            inventory,
            image: finalImg,
            description: desc,
            note: `ThÃªm má»›i (tá»“n kho ${inventory})`,
          });
        }
      }

      const totalAffected = createdList.length + mergedList.length;
      if (totalAffected > 0) {
        await recordAdminAuditLog({
          actor: 'Admin (Trá»£ lÃ½ AI)',
          action: 'Nháº­p Excel sáº£n pháº©m',
          target: `${totalAffected} sáº£n pháº©m`,
          detail: `ThÃªm má»›i ${createdList.length} SP, cá»™ng dá»“n tá»“n kho ${mergedList.length} SP trÃ¹ng`,
          items: auditItems,
        }).catch(() => {});
      }

      const parts: string[] = [];
      if (createdList.length > 0) parts.push(`thÃªm má»›i **${createdList.length} sáº£n pháº©m**`);
      if (mergedList.length > 0) parts.push(`cá»™ng dá»“n tá»“n kho **${mergedList.length} sáº£n pháº©m trÃ¹ng**`);

      return NextResponse.json(
        {
          reply: totalAffected > 0
            ? `âœ… ÄÃ£ Ä‘á»c file Excel: ${parts.join(' vÃ  ')}${matchedImgCount > 0 ? ` (tá»± khá»›p **${matchedImgCount} áº£nh**)` : ''}!`
            : 'âš ï¸ KhÃ´ng tÃ¬m tháº¥y cá»™t tÃªn sáº£n pháº©m há»£p lá»‡ trong file Excel (hÃ£y Ä‘áº·t cá»™t tÃªn lÃ  "TÃªn sáº£n pháº©m" hoáº·c "name").',
          actionExecuted: totalAffected > 0,
          actionType: 'bulk_import_excel',
          refreshTargets: totalAffected > 0 ? ['products'] : [],
        },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    if (!message) {
      return NextResponse.json(
        { error: 'Vui lÃ²ng nháº­p yÃªu cáº§u cho Trá»£ lÃ½ AI.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const apiKey = (process.env.ADMIN_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'ChÆ°a cáº¥u hÃ¬nh ADMIN_GEMINI_API_KEY trÃªn server.' },
        { status: 500, headers: CORS_HEADERS }
      );
    }

    // Fetch brief live context from Neon so AI can answer stats or find IDs
    const [vouchers, orders, customers, allProducts, categories, vendorsRes] = await Promise.all([
      listNeonVouchers().catch(() => []),
      listNeonOrders().catch(() => []),
      listNeonUsers().catch(() => []),
      listNeonProducts().catch(() => []),
      listNeonCategories().catch(() => []),
      aiPgPool
        .query('SELECT id, name, handle, status, commission_rate, phone, address FROM marketplace_vendors WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 30')
        .catch(() => ({ rows: [] })),
    ]);

    const vendorsList: any[] = vendorsRes?.rows || [];
    const products = isSeller
      ? allProducts.filter((p) => p.vendor_id === sellerVendorId || (p.vendor || '').toLowerCase() === sellerVendorName.toLowerCase())
      : allProducts.filter((p) => Boolean(p.vendor_id && p.vendor_id !== 'vendor_meocung_official'));

    const contextSummary = isSeller
      ? {
          role: 'seller',
          shopName: sellerVendorName,
          counts: {
            myProducts: products.length,
            categories: categories.length,
          },
          categories: categories.map((c) => ({ id: c.id, name: c.name, handle: c.handle })),
          myProducts: products.slice(0, 20).map((p) => ({ id: p.id, name: p.name, price: p.price, inventory: p.inventory })),
        }
      : {
          role: 'admin_marketplace',
          counts: {
            sellerProducts: products.length,
            vendors: vendorsList.filter((v) => v.id !== 'vendor_meocung_official').length,
            pendingVendors: vendorsList.filter((v) => v.status === 'pending').length,
            categories: categories.length,
            orders: orders.length,
            pendingOrders: orders.filter((o) => o.status === 'pending').length,
            customers: customers.length,
            vouchers: vouchers.length,
          },
          vendors: vendorsList
            .filter((v) => v.id !== 'vendor_meocung_official')
            .slice(0, 20)
            .map((v) => ({ id: v.id, name: v.name, status: v.status, commission_rate: Number(v.commission_rate ?? 5) })),
          categories: categories.map((c) => ({ id: c.id, name: c.name, handle: c.handle })),
          vouchers: vouchers.slice(0, 15).map((v) => ({ id: v.id, code: v.code, type: v.type, discount_value: v.discount_value })),
          products: products.slice(0, 15).map((p) => ({ id: p.id, name: p.name, shop: p.vendor, price: p.price })),
        };

    const systemPrompt = isSeller
      ? `Báº¡n lÃ  Trá»£ lÃ½ AI KÃªnh NgÆ°á»i BÃ¡n cá»§a Gian hÃ ng "${sellerVendorName}" trÃªn sÃ n TMÄT MÃ¨o CÆ°ng.
NgÆ°á»i Ä‘ang nháº¯n tin vá»›i báº¡n CHÃNH LÃ€ Chá»§ gian hÃ ng "${sellerVendorName}" (Seller). Báº¡n cÃ³ toÃ n quyá»n thay Seller thá»±c hiá»‡n Má»ŒI thao tÃ¡c quáº£n lÃ½ gian hÃ ng: thÃªm/sá»­a/xÃ³a sáº£n pháº©m, chá»‰nh tá»“n kho, giáº£m giÃ¡ theo danh má»¥c, táº¡o/xÃ³a voucher riÃªng cá»§a shop, táº¡o/xÃ³a Khu vá»±c giao hÃ ng hoáº·c Flash Sale cá»§a shop, tráº£ lá»i Ä‘Ã¡nh giÃ¡ khÃ¡ch hÃ ng, vÃ  cáº­p nháº­t tráº¡ng thÃ¡i Ä‘Æ¡n hÃ ng cá»§a shop.
Chá»‰ tá»« chá»‘i khi Seller yÃªu cáº§u quyá»n cá»§a Chá»§ SÃ n (duyá»‡t/khÃ³a gian hÃ ng khÃ¡c, chá»‰nh % hoa há»“ng sÃ n, viáº¿t bÃ i tin tá»©c sÃ n, xÃ³a khÃ¡ch hÃ ng).
KHÃ”NG nháº¯c tá»›i tÃªn ká»¹ thuáº­t nhÆ° Neon, PostgreSQL, database hay tÃªn báº£ng.
Dá»¯ liá»‡u hiá»‡n táº¡i cá»§a shop: ${JSON.stringify(contextSummary)}

Báº®T BUá»˜C tráº£ vá» JSON há»£p lá»‡:
{
  "reply": "CÃ¢u tráº£ lá»i ngáº¯n gá»n, rÃµ rÃ ng báº±ng tiáº¿ng Viá»‡t",
  "action": {
    "type": "none" | "create_product" | "update_product" | "delete_product" | "adjust_inventory" | "bulk_discount_category" | "create_voucher" | "delete_voucher" | "create_commerce_rule" | "delete_commerce_rule" | "reply_review" | "update_order_status",
    "payload": {}
  }
}

Quy táº¯c payload:
- "create_product": { "name": "TÃªn SP", "price": number, "inventory": number, "weight": "1kg", "category": "handle danh má»¥c", "image": "url áº£nh náº¿u cÃ³", "video_url": "url video náº¿u cÃ³", "description": "mÃ´ táº£ ngáº¯n" }
- "update_product": { "name": "TÃªn SP cáº§n sá»­a", "price": number (tuá»³ chá»n), "inventory": number (tuá»³ chá»n), "image": "url áº£nh náº¿u cÃ³", "video_url": "url video náº¿u cÃ³", "description": "mÃ´ táº£ náº¿u cÃ³" }
- "delete_product": { "name": "TÃªn SP cáº§n xÃ³a" }
- "adjust_inventory": { "name": "TÃªn SP hoáº·c SKU", "delta": number, "set_inventory": number }
- "bulk_discount_category": { "category": "thuc-an-hat"|"pate-cho-meo"|"cat-ve-sinh"|"phu-kien", "percent": number (1-80) }
- "create_voucher": { "code": "UPPERCASE", "title": "TÃªn voucher shop", "type": "percent"|"fixed"|"freeship", "discount_value": number, "min_order": number }
- "delete_voucher": { "code": "MÃƒ_VOUCHER" }
- "create_commerce_rule": { "rule_type": "shipping_zone"|"flash_sale", "name": "TÃªn quy táº¯c", "config": { "provinces": "...", "base_fee": number, "free_shipping_threshold": number, "discount_percent": number, "target_category": "all" } }
- "delete_commerce_rule": { "name": "TÃªn khu vá»±c giao hÃ ng hoáº·c flash sale cáº§n xÃ³a" }
- "reply_review": { "product_name": "TÃªn SP hoáº·c tÃªn khÃ¡ch", "seller_reply": "Ná»™i dung pháº£n há»“i lá»‹ch sá»± gá»­i khÃ¡ch" }
- "update_order_status": { "order_code": "MC...", "status": "pending"|"confirmed"|"shipping"|"delivered"|"cancelled" }
- "none": {}`
      : `Báº¡n lÃ  Trá»£ lÃ½ AI Chá»§ SÃ n (Admin) cá»§a sÃ n TMÄT thuáº§n Marketplace MÃ¨o CÆ°ng.
NguyÃªn táº¯c Pure Marketplace: Báº¡n cÃ³ toÃ n quyá»n thay Admin thá»±c hiá»‡n Má»ŒI thao tÃ¡c quáº£n trá»‹ sÃ n â€” duyá»‡t / khÃ³a Gian hÃ ng Seller, chá»‰nh % hoa há»“ng sÃ n, gá»¡ sáº£n pháº©m vi pháº¡m cá»§a Seller, táº¡o/xÃ³a voucher sÃ n, táº¡o/xÃ³a Khu vá»±c giao hÃ ng hoáº·c Flash Sale toÃ n sÃ n, quáº£n lÃ½ danh má»¥c, viáº¿t/sá»­a/xÃ³a bÃ i cáº©m nang, quáº£n lÃ½ khÃ¡ch hÃ ng, Ä‘Æ¡n hÃ ng vÃ  thá»‘ng kÃª sÃ n.
Admin KHÃ”NG tá»± Ä‘Äƒng bÃ¡n hay sá»­a sáº£n pháº©m láº» (viá»‡c Ä‘Ã³ thuá»™c quyá»n cá»§a Seller).
KHÃ”NG nháº¯c tá»›i tÃªn ká»¹ thuáº­t nhÆ° Neon, PostgreSQL, database hay tÃªn báº£ng.
Dá»¯ liá»‡u hiá»‡n táº¡i trÃªn sÃ n: ${JSON.stringify(contextSummary)}

Báº®T BUá»˜C tráº£ vá» JSON há»£p lá»‡:
{
  "reply": "CÃ¢u tráº£ lá»i ngáº¯n gá»n, rÃµ rÃ ng báº±ng tiáº¿ng Viá»‡t",
  "action": {
    "type": "none" | "approve_vendor" | "reject_vendor" | "update_vendor_commission" | "approve_product" | "delete_product" | "create_voucher" | "delete_voucher" | "create_commerce_rule" | "delete_commerce_rule" | "create_category" | "delete_category" | "update_order_status" | "delete_order" | "create_customer" | "delete_customer" | "create_post" | "update_post" | "delete_post",
    "payload": {}
  }
}

Quy táº¯c payload:
      - "approve_vendor": { "name": "TÃªn gian hÃ ng Seller cáº§n duyá»‡t" }
- "reject_vendor": { "name": "TÃªn gian hÃ ng Seller cáº§n táº¡m khÃ³a/tá»« chá»‘i" }
- "update_vendor_commission": { "name": "TÃªn gian hÃ ng Seller", "commission_rate": number (0-50) }
- "approve_product": { "name": "TÃªn SP chá» duyá»‡t cáº§n duyá»‡t Ä‘Äƒng bÃ¡n (hoáº·c 'ALL' Ä‘á»ƒ duyá»‡t táº¥t cáº£ SP chá» duyá»‡t)" }
- "delete_product": { "name": "TÃªn SP vi pháº¡m cáº§n gá»¡ khá»i sÃ n" }
- "create_voucher": { "code": "UPPERCASE", "title": "TÃªn chÆ°Æ¡ng trÃ¬nh", "type": "percent"|"fixed"|"freeship", "discount_value": number (0 náº¿u freeship), "min_order": number }
- "delete_voucher": { "code": "MÃƒ_VOUCHER" }
- "create_commerce_rule": { "rule_type": "shipping_zone"|"flash_sale", "name": "TÃªn quy táº¯c", "config": { "provinces": "...", "base_fee": number, "free_shipping_threshold": number, "discount_percent": number, "target_category": "all" } }
- "delete_commerce_rule": { "name": "TÃªn khu vá»±c giao hÃ ng hoáº·c flash sale cáº§n xÃ³a" }
- "create_category": { "name": "TÃªn danh má»¥c má»›i", "description": "mÃ´ táº£ ngáº¯n (tuá»³ chá»n)" }
- "delete_category": { "name": "TÃªn danh má»¥c cáº§n xÃ³a" }
- "update_order_status": { "order_code": "MC...", "status": "pending"|"confirmed"|"shipping"|"delivered"|"cancelled" }
- "delete_order": { "order_code": "MC..." }
- "create_customer": { "name": "TÃªn", "email": "email@...", "phone": "09...", "password": "Ã­t nháº¥t 6 kÃ½ tá»±" }
- "delete_customer": { "email": "email@..." }
- "create_post": { "title": "TiÃªu Ä‘á» bÃ i tin tá»©c", "category": "Tin tá»©c"|"Dinh dÆ°á»¡ng"|"ChÄƒm sÃ³c mÃ¨o", "excerpt": "TÃ³m táº¯t ngáº¯n 1-2 cÃ¢u", "content": "Ná»™i dung bÃ i viáº¿t Ä‘áº§y Ä‘á»§" }
- "update_post": { "title": "TiÃªu Ä‘á» bÃ i viáº¿t cáº§n sá»­a", "new_title": "tiÃªu Ä‘á» má»›i (tuá»³ chá»n)", "excerpt": "tÃ³m táº¯t má»›i (tuá»³ chá»n)", "content": "ná»™i dung má»›i (tuá»³ chá»n)", "image": "url áº£nh náº¿u cÃ³" }
- "delete_post": { "title": "TiÃªu Ä‘á» bÃ i viáº¿t cáº§n xÃ³a" }
- "none": {}`;

    const DEFAULT_CATEGORY_IMAGES: Record<string, string> = {
      'thuc-an-hat': 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=800&auto=format&fit=crop&q=80',
      'pate-cho-meo': 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=800&auto=format&fit=crop&q=80',
      'cat-ve-sinh': 'https://images.unsplash.com/photo-1563865436874-9aef32095fad?w=800&auto=format&fit=crop&q=80',
      'phu-kien': 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=800&auto=format&fit=crop&q=80',
    };

    const callerLabel = isSeller ? `Chá»§ gian hÃ ng "${sellerVendorName}" (Seller)` : 'Admin';
    const aiResult = await callGeminiJson(apiKey, systemPrompt, message, attachedFiles, callerLabel);
    const actionType = aiResult?.action?.type || 'none';
    const payload = aiResult?.action?.payload || {};
    let reply = String(aiResult?.reply || 'ÄÃ£ xá»­ lÃ½ yÃªu cáº§u cá»§a báº¡n.');
    let actionExecuted = false;
    const refreshTargets: string[] = [];
    let actionLink: { label: string; url: string; tab?: string } | null = null;

    const ADMIN_ONLY_ACTIONS = new Set([
      'approve_vendor',
      'reject_vendor',
      'update_vendor_commission',
      'approve_product',
      'create_category',
      'delete_category',
      'create_post',
      'update_post',
      'delete_post',
      'create_customer',
      'delete_customer',
      'delete_order',
    ]);
    const SELLER_ONLY_ACTIONS = new Set([
      'create_product',
      'update_product',
      'adjust_inventory',
      'bulk_discount_category',
      'reply_review',
    ]);

    if (isSeller && ADMIN_ONLY_ACTIONS.has(actionType)) {
      reply = 'âš ï¸ Chá»©c nÄƒng nÃ y thuá»™c quyá»n **Quáº£n trá»‹ SÃ n (Admin)**, tÃ i khoáº£n Seller khÃ´ng cÃ³ quyá»n thá»±c hiá»‡n.';
    } else if (!isSeller && SELLER_ONLY_ACTIONS.has(actionType)) {
      reply = 'âš ï¸ á»ž mÃ´ hÃ¬nh **SÃ n thuáº§n (Pure Marketplace)**, chá»‰ **Seller** má»›i Ä‘Æ°á»£c thÃªm/sá»­a sáº£n pháº©m vÃ  tá»“n kho. Admin chá»‰ duyá»‡t Gian hÃ ng, chá»‰nh % hoa há»“ng vÃ  gá»¡ sáº£n pháº©m vi pháº¡m.';
    } else if (actionType === 'approve_vendor' && payload.name) {
      const targetName = String(payload.name).trim().toLowerCase();
      const target = vendorsList.find((v) => (v.name || '').toLowerCase().includes(targetName) || (v.handle || '').toLowerCase().includes(targetName));
      if (target) {
        await aiPgPool.query(`UPDATE marketplace_vendors SET status = 'approved', updated_at = NOW() WHERE id = $1`, [target.id]);
        actionExecuted = true;
        refreshTargets.push('vendors');
        reply = `âœ… ÄÃ£ **duyá»‡t** gian hÃ ng **${target.name}** thÃ nh cÃ´ng! Shop Ä‘Ã£ cÃ³ thá»ƒ Ä‘Äƒng bÃ¡n sáº£n pháº©m trÃªn sÃ n.`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y gian hÃ ng **${payload.name}** trÃªn há»‡ thá»‘ng.`;
      }
    } else if (actionType === 'reject_vendor' && payload.name) {
      const targetName = String(payload.name).trim().toLowerCase();
      const target = vendorsList.find((v) => (v.name || '').toLowerCase().includes(targetName) || (v.handle || '').toLowerCase().includes(targetName));
      if (target) {
        await aiPgPool.query(`UPDATE marketplace_vendors SET status = 'suspended', updated_at = NOW() WHERE id = $1`, [target.id]);
        actionExecuted = true;
        refreshTargets.push('vendors');
        reply = `ðŸš« ÄÃ£ **táº¡m khÃ³a / tá»« chá»‘i** gian hÃ ng **${target.name}**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y gian hÃ ng **${payload.name}** trÃªn há»‡ thá»‘ng.`;
      }
    } else if (actionType === 'update_vendor_commission' && payload.name && payload.commission_rate !== undefined) {
      const targetName = String(payload.name).trim().toLowerCase();
      const rate = Math.min(50, Math.max(0, Number(payload.commission_rate) || 5));
      const target = vendorsList.find((v) => (v.name || '').toLowerCase().includes(targetName) || (v.handle || '').toLowerCase().includes(targetName));
      if (target) {
        await aiPgPool.query(`UPDATE marketplace_vendors SET commission_rate = $1, updated_at = NOW() WHERE id = $2`, [rate, target.id]);
        actionExecuted = true;
        refreshTargets.push('vendors');
        reply = `âœ… ÄÃ£ cáº­p nháº­t phÃ­ hoa há»“ng sÃ n cá»§a **${target.name}** thÃ nh **${rate}%**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y gian hÃ ng **${payload.name}** trÃªn há»‡ thá»‘ng.`;
      }
    } else if (actionType === 'approve_product' && payload.name) {
      const targetName = String(payload.name).trim();
      if (targetName.toUpperCase() === 'ALL' || /táº¥t cáº£|tat ca/i.test(targetName)) {
        const resAll = await aiPgPool.query(
          `UPDATE product SET status = 'published', updated_at = NOW() WHERE deleted_at IS NULL AND status IN ('proposed', 'draft') RETURNING id`
        );
        actionExecuted = resAll.rows.length > 0;
        refreshTargets.push('products');
        reply = resAll.rows.length > 0
          ? `âœ… ÄÃ£ duyá»‡t Ä‘Äƒng bÃ¡n **${resAll.rows.length} sáº£n pháº©m** Ä‘ang chá» duyá»‡t lÃªn sÃ n!`
          : 'Hiá»‡n khÃ´ng cÃ³ sáº£n pháº©m nÃ o Ä‘ang chá» duyá»‡t.';
      } else {
        const resOne = await aiPgPool.query(
          `UPDATE product SET status = 'published', updated_at = NOW() WHERE deleted_at IS NULL AND LOWER(title) LIKE LOWER($1) RETURNING id, title`,
          [`%${targetName}%`]
        );
        if (resOne.rows.length > 0) {
          actionExecuted = true;
          refreshTargets.push('products');
          reply = `âœ… ÄÃ£ duyá»‡t sáº£n pháº©m **${resOne.rows[0].title}** hiá»ƒn thá»‹ lÃªn sÃ n!`;
        } else {
          reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y sáº£n pháº©m **${targetName}** Ä‘ang chá» duyá»‡t.`;
        }
      }
    } else if (actionType === 'create_voucher' && payload.code) {
      const created = await createNeonVoucher({
        code: String(payload.code),
        title: String(payload.title || `Khuyáº¿n mÃ£i ${payload.code}`),
        type: payload.type === 'fixed' || payload.type === 'freeship' ? payload.type : 'percent',
        discount_value: Number(payload.discount_value) || 0,
        min_order: Number(payload.min_order) || 0,
        vendor_id: isSeller ? sellerVendorId : '',
        vendor_name: isSeller ? sellerVendorName : '',
      });
      actionExecuted = true;
      refreshTargets.push('vouchers');
      reply = `âœ… ÄÃ£ táº¡o mÃ£ **${created.code}** (${created.title})${isSeller ? ` cho shop **${sellerVendorName}**` : ' toÃ n sÃ n'} thÃ nh cÃ´ng!`;
    } else if (actionType === 'delete_voucher' && payload.code) {
      const target = vouchers.find(
        (v) =>
          v.code.toUpperCase() === String(payload.code).toUpperCase() &&
          (!isSeller || v.vendor_id === sellerVendorId)
      );
      if (target) {
        await deleteNeonVoucher(target.id);
        actionExecuted = true;
        refreshTargets.push('vouchers');
        reply = `ðŸ—‘ï¸ ÄÃ£ xÃ³a mÃ£ voucher **${target.code}**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y mÃ£ voucher **${payload.code}**${isSeller ? ' thuá»™c gian hÃ ng cá»§a báº¡n' : ' trÃªn há»‡ thá»‘ng'}.`;
      }
    } else if (actionType === 'create_commerce_rule' && payload.name) {
      const ruleType = payload.rule_type === 'flash_sale' ? 'flash_sale' : 'shipping_zone';
      await aiPgPool.query(`ALTER TABLE commerce_rules ADD COLUMN IF NOT EXISTS vendor_id TEXT NOT NULL DEFAULT '';`).catch(() => {});
      await aiPgPool.query(
        `INSERT INTO commerce_rules (rule_type, name, config, is_active, vendor_id) VALUES ($1, $2, $3::jsonb, true, $4)`,
        [ruleType, String(payload.name), JSON.stringify(payload.config || {}), isSeller ? sellerVendorId : '']
      );
      actionExecuted = true;
      refreshTargets.push('commerce_rules');
      reply = `âœ… ÄÃ£ táº¡o ${ruleType === 'flash_sale' ? 'chiáº¿n dá»‹ch Flash Sale' : 'Khu vá»±c giao hÃ ng'} **${payload.name}** thÃ nh cÃ´ng!`;
    } else if (actionType === 'delete_commerce_rule' && payload.name) {
      const targetName = `%${String(payload.name).trim()}%`;
      const resDel = await aiPgPool.query(
        `UPDATE commerce_rules SET deleted_at = NOW() WHERE LOWER(name) LIKE LOWER($1) AND COALESCE(vendor_id, '') = $2 AND deleted_at IS NULL RETURNING name`,
        [targetName, isSeller ? sellerVendorId : '']
      );
      if (resDel.rows.length > 0) {
        actionExecuted = true;
        refreshTargets.push('commerce_rules');
        reply = `ðŸ—‘ï¸ ÄÃ£ xÃ³a quy táº¯c **${resDel.rows[0].name}**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y quy táº¯c **${payload.name}**.`;
      }
    } else if (actionType === 'reply_review' && payload.seller_reply) {
      const key = `%${String(payload.product_name || '').trim()}%`;
      const revRes = await aiPgPool.query(
        `UPDATE public.reviews
         SET seller_reply = $1, replied_at = NOW(), updated_at = NOW()
         WHERE id = (
           SELECT id FROM public.reviews
           WHERE vendor_id = $2 AND ($3 = '%%' OR LOWER(COALESCE(product_name,'')) LIKE LOWER($3) OR LOWER(COALESCE(reviewer_name,'')) LIKE LOWER($3))
           ORDER BY created_at DESC LIMIT 1
         )
         RETURNING id, reviewer_name, product_name`,
        [String(payload.seller_reply).trim(), sellerVendorId, key]
      );
      if (revRes.rows.length > 0) {
        actionExecuted = true;
        refreshTargets.push('reviews');
        reply = `ðŸ’¬ ÄÃ£ gá»­i pháº£n há»“i tá»›i khÃ¡ch **${revRes.rows[0].reviewer_name}** (${revRes.rows[0].product_name || 'sáº£n pháº©m cá»§a shop'})!`;
      } else {
        reply = `âš ï¸ ChÆ°a tÃ¬m tháº¥y Ä‘Ã¡nh giÃ¡ nÃ o phÃ¹ há»£p cá»§a shop Ä‘á»ƒ tráº£ lá»i.`;
      }
    } else if (actionType === 'create_product' && payload.name) {
      const cat = String(payload.category || 'thuc-an-hat');
      const img = attachedImage || (typeof payload.image === 'string' && payload.image.trim()) || DEFAULT_CATEGORY_IMAGES[cat] || DEFAULT_CATEGORY_IMAGES['thuc-an-hat'];
      const created = await upsertNeonProduct({
        name: String(payload.name),
        price: Number(payload.price) || 100000,
        inventory: Number(payload.inventory) || 50,
        weight: String(payload.weight || '1kg'),
        category: cat,
        vendor: sellerVendorName,
        vendor_id: sellerVendorId,
        status: 'published',
        image: img,
        video_url: attachedVideo || (typeof payload.video_url === 'string' ? payload.video_url.trim() : ''),
        description: String(payload.description || `Sáº£n pháº©m ${payload.name} chÃ­nh hÃ£ng MÃ¨o CÆ°ng Pet Shop.`),
      });
      actionExecuted = true;
      refreshTargets.push('products');
      reply = `âœ… ÄÃ£ thÃªm sáº£n pháº©m **${created.name}** (${created.price.toLocaleString('vi-VN')}â‚«, tá»“n kho ${created.inventory}) thÃ nh cÃ´ng!`;
    } else if (actionType === 'update_product' && payload.name) {
      const q = String(payload.name).toLowerCase();
      const target = products.find((p) => p.name.toLowerCase().includes(q));
      if (target) {
        const nextImg = attachedImage || (typeof payload.image === 'string' && payload.image.trim()) || target.image;
        const nextVideo = attachedVideo || (typeof payload.video_url === 'string' && payload.video_url.trim()) || target.video_url || '';
        const updated = await upsertNeonProduct({
          ...target,
          price: payload.price !== undefined ? Number(payload.price) : target.price,
          inventory: payload.inventory !== undefined ? Number(payload.inventory) : target.inventory,
          image: nextImg,
          video_url: nextVideo,
          description: payload.description ? String(payload.description) : target.description,
        });
        actionExecuted = true;
        refreshTargets.push('products');
        reply = `âœ… ÄÃ£ cáº­p nháº­t sáº£n pháº©m **${updated.name}** (giÃ¡ ${updated.price.toLocaleString('vi-VN')}â‚«, tá»“n kho ${updated.inventory}${nextImg ? ', Ä‘Ã£ cáº­p nháº­t áº£nh' : ''})!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y sáº£n pháº©m khá»›p vá»›i "${payload.name}".`;
      }
    } else if (actionType === 'delete_product' && payload.name) {
      const q = String(payload.name).toLowerCase();
      const target = products.find((p) => p.name.toLowerCase().includes(q));
      if (target) {
        await deleteNeonProduct(target.id);
        actionExecuted = true;
        refreshTargets.push('products');
        reply = `ðŸ—‘ï¸ ÄÃ£ xÃ³a sáº£n pháº©m **${target.name}**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y sáº£n pháº©m khá»›p vá»›i "${payload.name}".`;
      }
    } else if (actionType === 'create_category' && payload.name) {
      const created = await createNeonCategory({
        name: String(payload.name),
        description: payload.description ? String(payload.description) : '',
      });
      actionExecuted = true;
      refreshTargets.push('categories');
      reply = `âœ… ÄÃ£ thÃªm danh má»¥c **${created.name}** thÃ nh cÃ´ng!`;
    } else if (actionType === 'delete_category' && payload.name) {
      const q = String(payload.name).toLowerCase();
      const target = categories.find((c) => c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q));
      if (target) {
        await deleteNeonCategory(target.id);
        actionExecuted = true;
        refreshTargets.push('categories');
        reply = `ðŸ—‘ï¸ ÄÃ£ xÃ³a danh má»¥c **${target.name}**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y danh má»¥c khá»›p vá»›i "${payload.name}".`;
      }
    } else if (actionType === 'update_order_status' && payload.order_code && payload.status) {
      const codeNorm = String(payload.order_code).replace(/^#/, '').toLowerCase();
      const target = orders.find((o) => o.order_code.toLowerCase() === codeNorm);
      if (target) {
        await updateNeonOrder(target.id, { status: payload.status as OrderStatus });
        actionExecuted = true;
        refreshTargets.push('orders');
        reply = `âœ… ÄÃ£ cáº­p nháº­t Ä‘Æ¡n **#${target.order_code}** sang tráº¡ng thÃ¡i **${payload.status}**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y Ä‘Æ¡n hÃ ng **#${payload.order_code}**.`;
      }
    } else if (actionType === 'create_customer' && payload.email) {
      const created = await createNeonUser({
        name: String(payload.name || 'KhÃ¡ch hÃ ng má»›i'),
        email: String(payload.email),
        phone: payload.phone ? String(payload.phone) : undefined,
        password: String(payload.password || '123456'),
      });
      actionExecuted = true;
      refreshTargets.push('customers');
      reply = `âœ… ÄÃ£ táº¡o tÃ i khoáº£n khÃ¡ch hÃ ng **${created.name}** (${created.email}) thÃ nh cÃ´ng!`;
    } else if (actionType === 'create_post' && payload.title) {
      const created = await createNeonNewsPost({
        title: String(payload.title),
        category: payload.category ? String(payload.category) : 'Tin tá»©c',
        excerpt: payload.excerpt ? String(payload.excerpt) : '',
        content: String(payload.content || payload.excerpt || payload.title),
        image: attachedImage || (typeof payload.image === 'string' ? payload.image.trim() : ''),
      });
      actionExecuted = true;
      refreshTargets.push('posts');
      actionLink = {
        label: `Xem bÃ i viáº¿t "${created.title}" â†’`,
        url: `https://meocung-ecommerce-atoan.vercel.app/tin-tuc/${created.slug}`,
        tab: 'posts',
      };
      reply = `âœ… ÄÃ£ viáº¿t vÃ  Ä‘Äƒng bÃ i tin tá»©c **${created.title}**${attachedImage ? ' (kÃ¨m hÃ¬nh áº£nh báº¡n gá»­i)' : ''} thÃ nh cÃ´ng!`;
    } else if (actionType === 'update_post' && payload.title) {
      const allPosts = await listNeonNewsPosts().catch(() => []);
      const q = String(payload.title).toLowerCase();
      const target = allPosts.find((p) => p.title.toLowerCase().includes(q));
      if (target) {
        const nextImg = attachedImage || (typeof payload.image === 'string' && payload.image.trim()) || target.image;
        const updated = await updateNeonNewsPost(target.id, {
          title: payload.new_title ? String(payload.new_title) : target.title,
          excerpt: payload.excerpt ? String(payload.excerpt) : target.excerpt,
          content: payload.content ? String(payload.content) : target.content,
          image: nextImg,
        });
        if (updated) {
          actionExecuted = true;
          refreshTargets.push('posts');
          actionLink = {
            label: `Xem bÃ i viáº¿t "${updated.title}" â†’`,
            url: `https://meocung-ecommerce-atoan.vercel.app/tin-tuc/${updated.slug}`,
            tab: 'posts',
          };
          reply = `âœ… ÄÃ£ cáº­p nháº­t bÃ i viáº¿t **${updated.title}**${nextImg !== target.image ? ' (Ä‘Ã£ Ä‘á»•i áº£nh Ä‘áº¡i diá»‡n)' : ''} thÃ nh cÃ´ng!`;
        }
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y bÃ i viáº¿t khá»›p vá»›i "${payload.title}".`;
      }
    } else if (actionType === 'delete_post' && payload.title) {
      const allPosts = await listNeonNewsPosts().catch(() => []);
      const q = String(payload.title).toLowerCase();
      const target = allPosts.find((p) => p.title.toLowerCase().includes(q));
      if (target) {
        await deleteNeonNewsPost(target.id);
        actionExecuted = true;
        refreshTargets.push('posts');
        reply = `ðŸ—‘ï¸ ÄÃ£ xÃ³a bÃ i viáº¿t **${target.title}**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y bÃ i viáº¿t khá»›p vá»›i "${payload.title}".`;
      }
    } else if (actionType === 'adjust_inventory' && payload.name) {
      const q = String(payload.name).toLowerCase();
      const target = products.find((p) => p.name.toLowerCase().includes(q) || (p.sku && p.sku.toLowerCase() === q));
      if (target) {
        const nextInv = payload.set_inventory !== undefined
          ? Math.max(0, Number(payload.set_inventory) || 0)
          : Math.max(0, (Number(target.inventory) || 0) + (Number(payload.delta) || 0));
        await upsertNeonProduct({ ...target, inventory: nextInv });
        actionExecuted = true;
        refreshTargets.push('products');
        reply = `ðŸ“¦ ÄÃ£ cáº­p nháº­t tá»“n kho **${target.name}**: ${target.inventory} â†’ **${nextInv}** sáº£n pháº©m!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y sáº£n pháº©m khá»›p vá»›i "${payload.name}".`;
      }
    } else if (actionType === 'bulk_discount_category' && payload.category && payload.percent) {
      const pct = Math.min(80, Math.max(1, Number(payload.percent) || 10));
      const cat = String(payload.category).toLowerCase();
      const targets = products.filter((p) => p.category.toLowerCase() === cat);
      for (const p of targets) {
        const newPrice = Math.max(1000, Math.round((p.price * (100 - pct)) / 100 / 1000) * 1000);
        await upsertNeonProduct({ ...p, price: newPrice });
      }
      actionExecuted = targets.length > 0;
      refreshTargets.push('products');
      reply = targets.length > 0
        ? `ðŸ·ï¸ ÄÃ£ giáº£m giÃ¡ **${pct}%** cho **${targets.length} sáº£n pháº©m** thuá»™c danh má»¥c **${cat}**!`
        : `âš ï¸ KhÃ´ng cÃ³ sáº£n pháº©m nÃ o trong danh má»¥c "${cat}".`;
    } else if (actionType === 'delete_order' && payload.order_code) {
      const codeNorm = String(payload.order_code).replace(/^#/, '').toLowerCase();
      const target = orders.find((o) => o.order_code.toLowerCase() === codeNorm);
      if (target) {
        await deleteNeonOrder(target.id);
        actionExecuted = true;
        refreshTargets.push('orders');
        reply = `ðŸ—‘ï¸ ÄÃ£ xÃ³a Ä‘Æ¡n hÃ ng **#${target.order_code}**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y Ä‘Æ¡n hÃ ng **#${payload.order_code}**.`;
      }
    } else if (actionType === 'delete_customer' && payload.email) {
      const target = customers.find((c) => c.email.toLowerCase() === String(payload.email).toLowerCase());
      if (target) {
        await deleteNeonUser(target.id);
        actionExecuted = true;
        refreshTargets.push('customers');
        reply = `ðŸ—‘ï¸ ÄÃ£ xÃ³a tÃ i khoáº£n khÃ¡ch hÃ ng **${target.email}**!`;
      } else {
        reply = `âš ï¸ KhÃ´ng tÃ¬m tháº¥y khÃ¡ch hÃ ng **${payload.email}**.`;
      }
    }

    if (actionExecuted) {
      await recordAdminAuditLog({
        actor: 'Admin (Trá»£ lÃ½ AI)',
        action: actionType,
        target: String(payload.name || payload.code || payload.order_code || payload.email || ''),
        detail: reply.replace(/\*\*/g, ''),
        items: [
          {
            name: payload.name || payload.title || payload.code || payload.order_code || payload.email || actionType,
            sku: payload.sku || payload.code || payload.order_code || '',
            category: payload.category || payload.type || payload.status || '',
            weight: payload.weight || '',
            price: payload.price || payload.discount_value || 0,
            inventory: payload.inventory ?? '',
            image: attachedImage || payload.image || '',
            description: payload.description || payload.phone || payload.email || '',
            note: reply.replace(/\*\*/g, ''),
          },
        ],
      }).catch(() => {});
    }

    return NextResponse.json(
      { reply, actionExecuted, actionType, refreshTargets, link: actionLink },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Trá»£ lÃ½ AI gáº·p lá»—i khi xá»­ lÃ½.' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
