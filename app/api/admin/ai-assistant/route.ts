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
      extraText += `\n\n--- NỘI DUNG FILE: ${f.name} ---\n${f.textContent}\n--- HẾT FILE ---`;
    } else if (f.base64) {
      if (f.mimeType === 'application/pdf' || f.mimeType.startsWith('image/')) {
        parts.push({ inlineData: { mimeType: f.mimeType, data: f.base64 } });
      } else {
        // Best-effort UTF-8 text extraction for DOCX/XML/etc.
        try {
          const decoded = Buffer.from(f.base64, 'base64').toString('utf8').replace(/<[^>]+>/g, ' ').replace(/[^\x20-\x7E\u00C0-\u1EF9\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();
          if (decoded) {
            extraText += `\n\n--- NỘI DUNG TRÍCH XUẤT TỪ FILE: ${f.name} ---\n${decoded.slice(0, 15000)}\n--- HẾT FILE ---`;
          }
        } catch {}
      }
    }
  }
  parts.unshift({ text: `${systemPrompt}${extraText}\n\nYêu cầu của ${callerLabel}: ${userMessage}` });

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
  throw new Error(lastErr || 'Không thể gọi Gemini API.');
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
    const sellerVendorName = isSeller && typeof body.vendorName === 'string' && body.vendorName.trim() ? body.vendorName.trim() : 'Gian hàng Seller';

    // Fast bulk import OR bulk delete from Excel + matched folder images
    if (excelRows.length > 0) {
      if (!isSeller) {
        return NextResponse.json(
          {
            reply: '⚠️ Ở mô hình **Sàn thuần (Pure Marketplace)**, chỉ tài khoản **Seller (Kênh Người Bán)** mới được nhập/xóa hàng loạt sản phẩm từ Excel. Admin chỉ duyệt gian hàng, chỉnh hoa hồng và gỡ sản phẩm vi phạm.',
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
      const isDeleteIntent = /(xóa|xoa|delete|remove|gỡ|huỷ|hủy)/i.test(message);

      if (isDeleteIntent) {
        const existingProducts = await listNeonProducts().catch(() => []);
        const targetNames = new Set<string>();
        const targetSkus = new Set<string>();
        for (const raw of excelRows.slice(0, 200)) {
          if (!raw || typeof raw !== 'object') continue;
          const n = String(pickField(raw, /ten|tên|name|title|san pham|sản phẩm/i) || '').trim().toLowerCase();
          const s = String(pickField(raw, /sku|ma|mã/i) || '').trim().toLowerCase();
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
            deletedItems.push({ name: p.name, sku: p.sku || '', price: p.price, note: 'Đã xóa' });
          }
        }
        if (deletedCount > 0) {
          await recordAdminAuditLog({
            actor: 'Admin (Trợ lý AI)',
            action: 'Xóa hàng loạt từ Excel',
            target: `${deletedCount} sản phẩm`,
            detail: `Đã xóa ${deletedCount} sản phẩm khớp với file Excel`,
            items: deletedItems,
          }).catch(() => {});
        }
        return NextResponse.json(
          {
            reply: deletedCount > 0
              ? `🗑️ Đã đọc file Excel và xóa thành công **${deletedCount} sản phẩm** khỏi hệ thống!`
              : '⚠️ Không tìm thấy sản phẩm nào khớp với file Excel để xóa.',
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
        const name = String(pickField(raw, /ten|tên|name|title|san pham|sản phẩm/i) || '').trim();
        if (!name) continue;
        const priceRaw = String(pickField(raw, /gia|giá|price/i) || '100000').replace(/[^\d]/g, '');
        const price = Number(priceRaw) || 100000;
        const invRaw = String(pickField(raw, /ton|tồn|kho|inventory|stock|so luong|số lượng/i) || '50').replace(/[^\d]/g, '');
        const inventory = Number(invRaw) || 50;
        const weight = String(pickField(raw, /khoi luong|khối lượng|weight|size/i) || '1kg').trim();
        const sku = String(pickField(raw, /sku|ma|mã/i) || '').trim();
        const catRaw = String(pickField(raw, /danh muc|danh mục|category|loai|loại/i) || 'thuc-an-hat').trim().toLowerCase();
        const category = catRaw.includes('pate') ? 'pate-cho-meo' : catRaw.includes('cat') || catRaw.includes('cát') ? 'cat-ve-sinh' : catRaw.includes('phu') || catRaw.includes('phụ') || catRaw.includes('do choi') || catRaw.includes('đồ chơi') ? 'phu-kien' : 'thuc-an-hat';
        const desc = String(pickField(raw, /mo ta|mô tả|desc/i) || `Sản phẩm ${name} chính hãng Mèo Cưng Pet Shop.`).trim();
        const directImg = String(pickField(raw, /^(ảnh|anh|hình|hinh|image|img|photo|thumbnail|url ảnh|link ảnh|file ảnh)/i) || '').trim();
        const videoUrl = String(pickField(raw, /^(video|video_url|link video|url video|vd)/i) || '').trim();
        const matchedImg = typeof raw.__matchedImage === 'string' && raw.__matchedImage ? raw.__matchedImage : '';
        if (matchedImg) matchedImgCount++;
        const finalImg = matchedImg || (directImg.startsWith('http') || directImg.startsWith('data:') ? directImg : DEFAULT_CAT_IMGS[category]);

        // Nếu trùng SKU hoặc trùng Tên sản phẩm -> cộng dồn số lượng tồn kho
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
          mergedList.push(`${name} (+${inventory} → ${nextInventory})`);
          auditItems.push({
            name,
            sku,
            category,
            weight,
            price,
            inventory: nextInventory,
            image: finalImg,
            description: desc,
            note: `Cộng dồn tồn kho +${inventory} (tổng ${nextInventory})`,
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
            note: `Thêm mới (tồn kho ${inventory})`,
          });
        }
      }

      const totalAffected = createdList.length + mergedList.length;
      if (totalAffected > 0) {
        await recordAdminAuditLog({
          actor: 'Admin (Trợ lý AI)',
          action: 'Nhập Excel sản phẩm',
          target: `${totalAffected} sản phẩm`,
          detail: `Thêm mới ${createdList.length} SP, cộng dồn tồn kho ${mergedList.length} SP trùng`,
          items: auditItems,
        }).catch(() => {});
      }

      const parts: string[] = [];
      if (createdList.length > 0) parts.push(`thêm mới **${createdList.length} sản phẩm**`);
      if (mergedList.length > 0) parts.push(`cộng dồn tồn kho **${mergedList.length} sản phẩm trùng**`);

      return NextResponse.json(
        {
          reply: totalAffected > 0
            ? `✅ Đã đọc file Excel: ${parts.join(' và ')}${matchedImgCount > 0 ? ` (tự khớp **${matchedImgCount} ảnh**)` : ''}!`
            : '⚠️ Không tìm thấy cột tên sản phẩm hợp lệ trong file Excel (hãy đặt cột tên là "Tên sản phẩm" hoặc "name").',
          actionExecuted: totalAffected > 0,
          actionType: 'bulk_import_excel',
          refreshTargets: totalAffected > 0 ? ['products'] : [],
        },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    if (!message) {
      return NextResponse.json(
        { error: 'Vui lòng nhập yêu cầu cho Trợ lý AI.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const apiKey = (process.env.ADMIN_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Chưa cấu hình ADMIN_GEMINI_API_KEY trên server.' },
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
      ? `Bạn là Trợ lý AI Kênh Người Bán của Gian hàng "${sellerVendorName}" trên sàn TMĐT Mèo Cưng.
Người đang nhắn tin với bạn CHÍNH LÀ Chủ gian hàng "${sellerVendorName}" (Seller). Bạn có toàn quyền thay Seller thực hiện MỌI thao tác: thêm/sửa/xóa sản phẩm, chỉnh tồn kho, giảm giá theo danh mục, tạo/xóa voucher riêng của shop (KHÔNG tạo mã freeship — freeship thuộc quyền Admin), tạo/xóa Khu vực giao hàng hoặc Flash Sale của shop, trả lời đánh giá khách hàng, cập nhật trạng thái đơn hàng của shop, thêm/xóa danh mục, viết/sửa/xóa bài Cẩm nang và quản lý khách hàng.
Chỉ từ chối khi Seller yêu cầu quyền của Chủ Sàn (duyệt/khóa gian hàng khác, chỉnh % hoa hồng sàn, tạo mã Free Ship).
KHÔNG nhắc tới tên kỹ thuật như Neon, PostgreSQL, database hay tên bảng.
Dữ liệu hiện tại của shop: ${JSON.stringify(contextSummary)}

BẮT BUỘC trả về JSON hợp lệ:
{
  "reply": "Câu trả lời ngắn gọn, rõ ràng bằng tiếng Việt",
  "action": {
    "type": "none" | "create_product" | "update_product" | "delete_product" | "adjust_inventory" | "bulk_discount_category" | "create_voucher" | "delete_voucher" | "create_commerce_rule" | "delete_commerce_rule" | "reply_review" | "update_order_status" | "create_category" | "delete_category" | "create_post" | "update_post" | "delete_post" | "create_customer" | "delete_customer",
    "payload": {}
  }
}

Quy tắc payload:
- "create_product": { "name": "Tên SP", "price": number, "inventory": number, "weight": "1kg", "category": "handle danh mục", "image": "url ảnh nếu có", "video_url": "url video nếu có", "description": "mô tả ngắn" }
- "update_product": { "name": "Tên SP cần sửa", "price": number (tuỳ chọn), "inventory": number (tuỳ chọn), "image": "url ảnh nếu có", "video_url": "url video nếu có", "description": "mô tả nếu có" }
- "delete_product": { "name": "Tên SP cần xóa" }
- "adjust_inventory": { "name": "Tên SP hoặc SKU", "delta": number, "set_inventory": number }
- "bulk_discount_category": { "category": "thuc-an-hat"|"pate-cho-meo"|"cat-ve-sinh"|"phu-kien", "percent": number (1-80) }
- "create_voucher": { "code": "UPPERCASE", "title": "Tên voucher shop", "type": "percent"|"fixed", "discount_value": number, "min_order": number }
- "delete_voucher": { "code": "MÃ_VOUCHER" }
- "create_commerce_rule": { "rule_type": "shipping_zone"|"flash_sale", "name": "Tên quy tắc", "config": { "provinces": "...", "base_fee": number, "free_shipping_threshold": number, "discount_percent": number, "target_category": "all" } }
- "delete_commerce_rule": { "name": "Tên khu vực giao hàng hoặc flash sale cần xóa" }
- "reply_review": { "product_name": "Tên SP hoặc tên khách", "seller_reply": "Nội dung phản hồi lịch sự gửi khách" }
- "update_order_status": { "order_code": "MC...", "status": "pending"|"confirmed"|"shipping"|"delivered"|"cancelled" }
- "create_category": { "name": "Tên danh mục mới", "description": "mô tả ngắn (tuỳ chọn)" }
- "delete_category": { "name": "Tên danh mục cần xóa" }
- "create_post": { "title": "Tiêu đề bài tin tức", "category": "Tin tức"|"Dinh dưỡng"|"Chăm sóc mèo", "excerpt": "Tóm tắt ngắn 1-2 câu", "content": "Nội dung bài viết đầy đủ" }
- "update_post": { "title": "Tiêu đề bài viết cần sửa", "new_title": "tiêu đề mới (tuỳ chọn)", "excerpt": "tóm tắt mới (tuỳ chọn)", "content": "nội dung mới (tuỳ chọn)", "image": "url ảnh nếu có" }
- "delete_post": { "title": "Tiêu đề bài viết cần xóa" }
- "create_customer": { "name": "Tên", "email": "email@...", "phone": "09...", "password": "ít nhất 6 ký tự" }
- "delete_customer": { "email": "email@..." }
- "none": {}`
      : `Bạn là Trợ lý AI Chủ Sàn (Admin) của sàn TMĐT thuần Marketplace Mèo Cưng.
Nguyên tắc Pure Marketplace: Bạn hỗ trợ Admin thực hiện các thao tác quản trị sàn — duyệt / khóa Gian hàng Seller, chỉnh % hoa hồng sàn, gỡ sản phẩm vi phạm của Seller, tạo/xóa voucher sàn & mã Free Ship, tạo/xóa Khu vực giao hàng hoặc Flash Sale toàn sàn, xem & xử lý đơn hàng và thống kê sàn.
Admin KHÔNG tự đăng bán/sửa sản phẩm lẻ, không quản lý Danh mục, Cẩm nang hay Khách hàng (các phần này thuộc quyền Seller).
KHÔNG nhắc tới tên kỹ thuật như Neon, PostgreSQL, database hay tên bảng.
Dữ liệu hiện tại trên sàn: ${JSON.stringify(contextSummary)}

BẮT BUỘC trả về JSON hợp lệ:
{
  "reply": "Câu trả lời ngắn gọn, rõ ràng bằng tiếng Việt",
  "action": {
    "type": "none" | "approve_vendor" | "reject_vendor" | "update_vendor_commission" | "delete_product" | "create_voucher" | "delete_voucher" | "create_commerce_rule" | "delete_commerce_rule" | "update_order_status" | "delete_order",
    "payload": {}
  }
}

Quy tắc payload:
- "approve_vendor": { "name": "Tên gian hàng Seller cần duyệt" }
- "reject_vendor": { "name": "Tên gian hàng Seller cần tạm khóa/từ chối" }
- "update_vendor_commission": { "name": "Tên gian hàng Seller", "commission_rate": number (0-50) }
- "delete_product": { "name": "Tên SP vi phạm cần gỡ khỏi sàn" }
- "create_voucher": { "code": "UPPERCASE", "title": "Tên chương trình", "type": "percent"|"fixed"|"freeship", "discount_value": number (0 nếu freeship), "min_order": number }
- "delete_voucher": { "code": "MÃ_VOUCHER" }
- "create_commerce_rule": { "rule_type": "shipping_zone"|"flash_sale", "name": "Tên quy tắc", "config": { "provinces": "...", "base_fee": number, "free_shipping_threshold": number, "discount_percent": number, "target_category": "all" } }
- "delete_commerce_rule": { "name": "Tên khu vực giao hàng hoặc flash sale cần xóa" }
- "update_order_status": { "order_code": "MC...", "status": "pending"|"confirmed"|"shipping"|"delivered"|"cancelled" }
- "delete_order": { "order_code": "MC..." }
- "none": {}`;

    const DEFAULT_CATEGORY_IMAGES: Record<string, string> = {
      'thuc-an-hat': 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=800&auto=format&fit=crop&q=80',
      'pate-cho-meo': 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=800&auto=format&fit=crop&q=80',
      'cat-ve-sinh': 'https://images.unsplash.com/photo-1563865436874-9aef32095fad?w=800&auto=format&fit=crop&q=80',
      'phu-kien': 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=800&auto=format&fit=crop&q=80',
    };

    const callerLabel = isSeller ? `Chủ gian hàng "${sellerVendorName}" (Seller)` : 'Admin';
    const aiResult = await callGeminiJson(apiKey, systemPrompt, message, attachedFiles, callerLabel);
    const actionType = aiResult?.action?.type || 'none';
    const payload = aiResult?.action?.payload || {};
    let reply = String(aiResult?.reply || 'Đã xử lý yêu cầu của bạn.');
    let actionExecuted = false;
    const refreshTargets: string[] = [];
    let actionLink: { label: string; url: string; tab?: string } | null = null;

    const ADMIN_ONLY_ACTIONS = new Set([
      'approve_vendor',
      'reject_vendor',
      'update_vendor_commission',
      'delete_order',
    ]);
    const SELLER_ONLY_ACTIONS = new Set([
      'create_product',
      'update_product',
      'adjust_inventory',
      'bulk_discount_category',
      'reply_review',
      'create_category',
      'delete_category',
      'create_post',
      'update_post',
      'delete_post',
      'create_customer',
      'delete_customer',
    ]);

    if (isSeller && ADMIN_ONLY_ACTIONS.has(actionType)) {
      reply = '⚠️ Chức năng này thuộc quyền **Quản trị Sàn (Admin)**, tài khoản Seller không có quyền thực hiện.';
    } else if (isSeller && actionType === 'create_voucher' && payload.type === 'freeship') {
      reply = '⚠️ Chỉ **Chủ Sàn (Admin)** mới có quyền tạo mã **Free Ship**. Seller chỉ được tạo mã giảm giá (% hoặc VNĐ) cho riêng gian hàng mình.';
    } else if (!isSeller && SELLER_ONLY_ACTIONS.has(actionType)) {
      reply = '⚠️ Chức năng này thuộc quyền của **Seller (Kênh Người Bán)**. Admin chỉ quản lý duyệt Gian hàng, hoa hồng, gỡ sản phẩm vi phạm, Voucher sàn & Free Ship.';
    } else if (actionType === 'approve_vendor' && payload.name) {
      const targetName = String(payload.name).trim().toLowerCase();
      const target = vendorsList.find((v) => (v.name || '').toLowerCase().includes(targetName) || (v.handle || '').toLowerCase().includes(targetName));
      if (target) {
        await aiPgPool.query(`UPDATE marketplace_vendors SET status = 'approved', updated_at = NOW() WHERE id = $1`, [target.id]);
        actionExecuted = true;
        refreshTargets.push('vendors');
        reply = `✅ Đã **duyệt** gian hàng **${target.name}** thành công! Shop đã có thể đăng bán sản phẩm trên sàn.`;
      } else {
        reply = `⚠️ Không tìm thấy gian hàng **${payload.name}** trên hệ thống.`;
      }
    } else if (actionType === 'reject_vendor' && payload.name) {
      const targetName = String(payload.name).trim().toLowerCase();
      const target = vendorsList.find((v) => (v.name || '').toLowerCase().includes(targetName) || (v.handle || '').toLowerCase().includes(targetName));
      if (target) {
        await aiPgPool.query(`UPDATE marketplace_vendors SET status = 'suspended', updated_at = NOW() WHERE id = $1`, [target.id]);
        actionExecuted = true;
        refreshTargets.push('vendors');
        reply = `🚫 Đã **tạm khóa / từ chối** gian hàng **${target.name}**!`;
      } else {
        reply = `⚠️ Không tìm thấy gian hàng **${payload.name}** trên hệ thống.`;
      }
    } else if (actionType === 'update_vendor_commission' && payload.name && payload.commission_rate !== undefined) {
      const targetName = String(payload.name).trim().toLowerCase();
      const rate = Math.min(50, Math.max(0, Number(payload.commission_rate) || 5));
      const target = vendorsList.find((v) => (v.name || '').toLowerCase().includes(targetName) || (v.handle || '').toLowerCase().includes(targetName));
      if (target) {
        await aiPgPool.query(`UPDATE marketplace_vendors SET commission_rate = $1, updated_at = NOW() WHERE id = $2`, [rate, target.id]);
        actionExecuted = true;
        refreshTargets.push('vendors');
        reply = `✅ Đã cập nhật phí hoa hồng sàn của **${target.name}** thành **${rate}%**!`;
      } else {
        reply = `⚠️ Không tìm thấy gian hàng **${payload.name}** trên hệ thống.`;
      }
    } else if (actionType === 'approve_product' && payload.name) {
      const targetName = String(payload.name).trim();
      if (targetName.toUpperCase() === 'ALL' || /tất cả|tat ca/i.test(targetName)) {
        const resAll = await aiPgPool.query(
          `UPDATE product SET status = 'published', updated_at = NOW() WHERE deleted_at IS NULL AND status IN ('proposed', 'draft') RETURNING id`
        );
        actionExecuted = resAll.rows.length > 0;
        refreshTargets.push('products');
        reply = resAll.rows.length > 0
          ? `✅ Đã duyệt đăng bán **${resAll.rows.length} sản phẩm** đang chờ duyệt lên sàn!`
          : 'Hiện không có sản phẩm nào đang chờ duyệt.';
      } else {
        const resOne = await aiPgPool.query(
          `UPDATE product SET status = 'published', updated_at = NOW() WHERE deleted_at IS NULL AND LOWER(title) LIKE LOWER($1) RETURNING id, title`,
          [`%${targetName}%`]
        );
        if (resOne.rows.length > 0) {
          actionExecuted = true;
          refreshTargets.push('products');
          reply = `✅ Đã duyệt sản phẩm **${resOne.rows[0].title}** hiển thị lên sàn!`;
        } else {
          reply = `⚠️ Không tìm thấy sản phẩm **${targetName}** đang chờ duyệt.`;
        }
      }
    } else if (actionType === 'create_voucher' && payload.code) {
      const created = await createNeonVoucher({
        code: String(payload.code),
        title: String(payload.title || `Khuyến mãi ${payload.code}`),
        type: payload.type === 'fixed' || payload.type === 'freeship' ? payload.type : 'percent',
        discount_value: Number(payload.discount_value) || 0,
        min_order: Number(payload.min_order) || 0,
        vendor_id: isSeller ? sellerVendorId : '',
        vendor_name: isSeller ? sellerVendorName : '',
      });
      actionExecuted = true;
      refreshTargets.push('vouchers');
      reply = `✅ Đã tạo mã **${created.code}** (${created.title})${isSeller ? ` cho shop **${sellerVendorName}**` : ' toàn sàn'} thành công!`;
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
        reply = `🗑️ Đã xóa mã voucher **${target.code}**!`;
      } else {
        reply = `⚠️ Không tìm thấy mã voucher **${payload.code}**${isSeller ? ' thuộc gian hàng của bạn' : ' trên hệ thống'}.`;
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
      reply = `✅ Đã tạo ${ruleType === 'flash_sale' ? 'chiến dịch Flash Sale' : 'Khu vực giao hàng'} **${payload.name}** thành công!`;
    } else if (actionType === 'delete_commerce_rule' && payload.name) {
      const targetName = `%${String(payload.name).trim()}%`;
      const resDel = await aiPgPool.query(
        `UPDATE commerce_rules SET deleted_at = NOW() WHERE LOWER(name) LIKE LOWER($1) AND COALESCE(vendor_id, '') = $2 AND deleted_at IS NULL RETURNING name`,
        [targetName, isSeller ? sellerVendorId : '']
      );
      if (resDel.rows.length > 0) {
        actionExecuted = true;
        refreshTargets.push('commerce_rules');
        reply = `🗑️ Đã xóa quy tắc **${resDel.rows[0].name}**!`;
      } else {
        reply = `⚠️ Không tìm thấy quy tắc **${payload.name}**.`;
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
        reply = `💬 Đã gửi phản hồi tới khách **${revRes.rows[0].reviewer_name}** (${revRes.rows[0].product_name || 'sản phẩm của shop'})!`;
      } else {
        reply = `⚠️ Chưa tìm thấy đánh giá nào phù hợp của shop để trả lời.`;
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
        description: String(payload.description || `Sản phẩm ${payload.name} chính hãng Mèo Cưng Pet Shop.`),
      });
      actionExecuted = true;
      refreshTargets.push('products');
      reply = `✅ Đã thêm sản phẩm **${created.name}** (${created.price.toLocaleString('vi-VN')}₫, tồn kho ${created.inventory}) thành công!`;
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
        reply = `✅ Đã cập nhật sản phẩm **${updated.name}** (giá ${updated.price.toLocaleString('vi-VN')}₫, tồn kho ${updated.inventory}${nextImg ? ', đã cập nhật ảnh' : ''})!`;
      } else {
        reply = `⚠️ Không tìm thấy sản phẩm khớp với "${payload.name}".`;
      }
    } else if (actionType === 'delete_product' && payload.name) {
      const q = String(payload.name).toLowerCase();
      const target = products.find((p) => p.name.toLowerCase().includes(q));
      if (target) {
        await deleteNeonProduct(target.id);
        actionExecuted = true;
        refreshTargets.push('products');
        reply = `🗑️ Đã xóa sản phẩm **${target.name}**!`;
      } else {
        reply = `⚠️ Không tìm thấy sản phẩm khớp với "${payload.name}".`;
      }
    } else if (actionType === 'create_category' && payload.name) {
      const created = await createNeonCategory({
        name: String(payload.name),
        description: payload.description ? String(payload.description) : '',
      });
      actionExecuted = true;
      refreshTargets.push('categories');
      reply = `✅ Đã thêm danh mục **${created.name}** thành công!`;
    } else if (actionType === 'delete_category' && payload.name) {
      const q = String(payload.name).toLowerCase();
      const target = categories.find((c) => c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q));
      if (target) {
        await deleteNeonCategory(target.id);
        actionExecuted = true;
        refreshTargets.push('categories');
        reply = `🗑️ Đã xóa danh mục **${target.name}**!`;
      } else {
        reply = `⚠️ Không tìm thấy danh mục khớp với "${payload.name}".`;
      }
    } else if (actionType === 'update_order_status' && payload.order_code && payload.status) {
      const codeNorm = String(payload.order_code).replace(/^#/, '').toLowerCase();
      const target = orders.find((o) => o.order_code.toLowerCase() === codeNorm);
      if (target) {
        await updateNeonOrder(target.id, { status: payload.status as OrderStatus });
        actionExecuted = true;
        refreshTargets.push('orders');
        reply = `✅ Đã cập nhật đơn **#${target.order_code}** sang trạng thái **${payload.status}**!`;
      } else {
        reply = `⚠️ Không tìm thấy đơn hàng **#${payload.order_code}**.`;
      }
    } else if (actionType === 'create_customer' && payload.email) {
      const created = await createNeonUser({
        name: String(payload.name || 'Khách hàng mới'),
        email: String(payload.email),
        phone: payload.phone ? String(payload.phone) : undefined,
        password: String(payload.password || '123456'),
      });
      actionExecuted = true;
      refreshTargets.push('customers');
      reply = `✅ Đã tạo tài khoản khách hàng **${created.name}** (${created.email}) thành công!`;
    } else if (actionType === 'create_post' && payload.title) {
      const created = await createNeonNewsPost({
        title: String(payload.title),
        category: payload.category ? String(payload.category) : 'Tin tức',
        excerpt: payload.excerpt ? String(payload.excerpt) : '',
        content: String(payload.content || payload.excerpt || payload.title),
        image: attachedImage || (typeof payload.image === 'string' ? payload.image.trim() : ''),
      });
      actionExecuted = true;
      refreshTargets.push('posts');
      actionLink = {
        label: `Xem bài viết "${created.title}" →`,
        url: `https://meocung-ecommerce-atoan.vercel.app/tin-tuc/${created.slug}`,
        tab: 'posts',
      };
      reply = `✅ Đã viết và đăng bài tin tức **${created.title}**${attachedImage ? ' (kèm hình ảnh bạn gửi)' : ''} thành công!`;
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
            label: `Xem bài viết "${updated.title}" →`,
            url: `https://meocung-ecommerce-atoan.vercel.app/tin-tuc/${updated.slug}`,
            tab: 'posts',
          };
          reply = `✅ Đã cập nhật bài viết **${updated.title}**${nextImg !== target.image ? ' (đã đổi ảnh đại diện)' : ''} thành công!`;
        }
      } else {
        reply = `⚠️ Không tìm thấy bài viết khớp với "${payload.title}".`;
      }
    } else if (actionType === 'delete_post' && payload.title) {
      const allPosts = await listNeonNewsPosts().catch(() => []);
      const q = String(payload.title).toLowerCase();
      const target = allPosts.find((p) => p.title.toLowerCase().includes(q));
      if (target) {
        await deleteNeonNewsPost(target.id);
        actionExecuted = true;
        refreshTargets.push('posts');
        reply = `🗑️ Đã xóa bài viết **${target.title}**!`;
      } else {
        reply = `⚠️ Không tìm thấy bài viết khớp với "${payload.title}".`;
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
        reply = `📦 Đã cập nhật tồn kho **${target.name}**: ${target.inventory} → **${nextInv}** sản phẩm!`;
      } else {
        reply = `⚠️ Không tìm thấy sản phẩm khớp với "${payload.name}".`;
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
        ? `🏷️ Đã giảm giá **${pct}%** cho **${targets.length} sản phẩm** thuộc danh mục **${cat}**!`
        : `⚠️ Không có sản phẩm nào trong danh mục "${cat}".`;
    } else if (actionType === 'delete_order' && payload.order_code) {
      const codeNorm = String(payload.order_code).replace(/^#/, '').toLowerCase();
      const target = orders.find((o) => o.order_code.toLowerCase() === codeNorm);
      if (target) {
        await deleteNeonOrder(target.id);
        actionExecuted = true;
        refreshTargets.push('orders');
        reply = `🗑️ Đã xóa đơn hàng **#${target.order_code}**!`;
      } else {
        reply = `⚠️ Không tìm thấy đơn hàng **#${payload.order_code}**.`;
      }
    } else if (actionType === 'delete_customer' && payload.email) {
      const target = customers.find((c) => c.email.toLowerCase() === String(payload.email).toLowerCase());
      if (target) {
        await deleteNeonUser(target.id);
        actionExecuted = true;
        refreshTargets.push('customers');
        reply = `🗑️ Đã xóa tài khoản khách hàng **${target.email}**!`;
      } else {
        reply = `⚠️ Không tìm thấy khách hàng **${payload.email}**.`;
      }
    }

    if (actionExecuted) {
      await recordAdminAuditLog({
        actor: 'Admin (Trợ lý AI)',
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
      { error: err?.message || 'Trợ lý AI gặp lỗi khi xử lý.' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
