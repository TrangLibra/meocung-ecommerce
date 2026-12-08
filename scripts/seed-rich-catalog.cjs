/**
 * Idempotent Rich Catalog Demo Seed for Meo Cung
 * - Strictly uses EXISTING approved sellers from marketplace_vendors (never creates/modifies seller accounts).
 * - Seeds 5 rich product groups with true variants (unique SKU, VND price, inventory, unit_label),
 *   bulk-buy tiered pricing (mua nhiều giảm giá), Vietnamese clothing size guide, and sales channels.
 * - Safe to run multiple times without creating duplicates or touching non-demo products.
 *
 * Usage (local/staging/preview test DB only):
 *   ALLOW_DEMO_SEED=1 DATABASE_URL="postgresql://..." node scripts/seed-rich-catalog.cjs
 */

const { Client } = require('pg');

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== '1') {
  console.error('Refusing to run demo seed in production without ALLOW_DEMO_SEED=1.');
  process.exit(1);
}

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL environment variable.');
  process.exit(1);
}

const CLOTHING_SIZE_GUIDE = {
  title: 'Hướng dẫn chọn size quần áo cho mèo',
  disclaimer:
    'Lưu ý: Số đo dưới đây chỉ mang tính tham khảo cho các giống mèo phổ biến, không phải chuẩn cố định cho mọi bé mèo. Quý khách nên ưu tiên đo trực tiếp vòng cổ, vòng ngực, chiều dài lưng của bé và đối chiếu bảng size bên dưới.',
  how_to_measure: [
    {
      part: 'Vòng cổ (cm)',
      guide: 'Dùng thước dây đo quanh phần cổ nơi mèo thường đeo vòng cổ, chừa dư 1–2 cm để bé thở thoải mái.',
    },
    {
      part: 'Vòng ngực (cm)',
      guide: 'Đo quanh phần ngực rộng nhất ngay sau hai chân trước (đây là thông số quan trọng nhất khi chọn áo).',
    },
    {
      part: 'Chiều dài lưng (cm)',
      guide: 'Đo từ gáy (chân cổ) dọc theo sống lưng đến gốc đuôi khi mèo đứng thẳng tự nhiên.',
    },
  ],
  between_sizes_tip:
    'Nếu số đo của bé nằm giữa hai size (hoặc mèo lông dài như mèo Ba Tư, Anh Lông Dài), hãy ưu tiên chọn lớn hơn 1 size để bé vận động thoải mái.',
  rows: [
    { size: 'XS', neck_cm: '18 - 22 cm', chest_cm: '26 - 30 cm', back_cm: '20 - 23 cm', weight_kg: '1.0 - 2.0 kg' },
    { size: 'S', neck_cm: '22 - 26 cm', chest_cm: '30 - 35 cm', back_cm: '24 - 28 cm', weight_kg: '2.0 - 3.5 kg' },
    { size: 'M', neck_cm: '26 - 30 cm', chest_cm: '36 - 42 cm', back_cm: '29 - 33 cm', weight_kg: '3.5 - 5.0 kg' },
    { size: 'L', neck_cm: '30 - 35 cm', chest_cm: '43 - 50 cm', back_cm: '34 - 39 cm', weight_kg: '5.0 - 7.5 kg' },
  ],
};

(async () => {
  const client = new Client({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  // 1. Query EXISTING approved sellers (strictly read-only on seller accounts)
  const vRes = await client.query(
    `SELECT id, name, handle, owner_email
     FROM marketplace_vendors
     WHERE deleted_at IS NULL AND status = 'approved' AND id <> 'vendor_meocung_official'
     ORDER BY id ASC
     LIMIT 4`
  );
  const sellers = vRes.rows;
  if (sellers.length < 4) {
    console.error('Expected at least 4 existing approved sellers in marketplace_vendors.');
    process.exit(1);
  }

  const [s1, s2, s3, s4] = sellers;

  // 2. Ensure clothing category exists (idempotent)
  await client.query(`
    INSERT INTO product_category (id, name, description, handle, mpath, is_active, is_internal, rank, created_at, updated_at)
    VALUES ('pcat_quanaomeo05', 'Quần áo & Thời trang mèo', 'Áo thun, hoodie, váy và phụ kiện thời trang cho mèo mọi kích cỡ', 'quan-ao-meo', 'pcat_quanaomeo05.', true, false, 4, NOW(), NOW())
    ON CONFLICT (id) DO NOTHING;
  `);

  const nowIso = new Date().toISOString();
  const endIso = new Date(Date.now() + 30 * 86400000).toISOString();

  // 3. Define 5 rich catalog products across all required categories & existing sellers
  const richProducts = [
    // 1. Thức ăn hạt
    {
      id: 'rich_demo_hat_royal_indoor',
      handle: 'hat-royal-canin-indoor-demo',
      title: 'Hạt Royal Canin Indoor 27 Cho Mèo Trưởng Thành Trong Nhà',
      category: 'thuc-an-hat',
      category_name: 'Thức ăn hạt',
      vendor: s1,
      channels: ['Web Storefront', 'Kênh Shopee Mall Sync'],
      thumbnail: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=800',
      description:
        'Thức ăn hạt cao cấp hỗ trợ giảm mùi phân, kiểm soát búi lông và duy trì cân nặng lý tưởng cho mèo sống trong nhà từ 1–7 tuổi.',
      variants: [
        { id: 'var_hat_400g', sku: 'RC-INDOOR-400G', title: '400g', unit_label: '1 túi 400 g', price: 125000, stock: 40 },
        { id: 'var_hat_1500g', sku: 'RC-INDOOR-1.5KG', title: '1.5kg', unit_label: '1 túi 1.5 kg', price: 365000, stock: 28 },
        { id: 'var_hat_2kg', sku: 'RC-INDOOR-2KG', title: '2kg', unit_label: '1 túi 2 kg', price: 455000, stock: 22 },
        { id: 'var_hat_4kg', sku: 'RC-INDOOR-4KG', title: '4kg', unit_label: '1 bao 4 kg', price: 840000, stock: 6 },
      ],
      bulk_tiers: [
        {
          min_qty: 2,
          discount_per_unit: 15000,
          label: 'Mua 2 túi giảm 15.000đ/túi (Tiết kiệm 30.000đ)',
          applies_to_variants: ['var_hat_1500g', 'var_hat_2kg'],
          start_at: nowIso,
          end_at: endIso,
        },
        {
          min_qty: 3,
          discount_per_unit: 25000,
          label: 'Mua từ 3 túi giảm 25.000đ/túi (Tiết kiệm từ 75.000đ)',
          applies_to_variants: ['var_hat_1500g', 'var_hat_2kg'],
          start_at: nowIso,
          end_at: endIso,
        },
      ],
    },

    // 2. Pate / Thức ăn ướt
    {
      id: 'rich_demo_pate_nekko',
      handle: 'pate-nekko-ca-ngu-demo',
      title: 'Pate Nekko Nhật Bản Vị Cá Ngừ Thạch Mềm (Lon / Lốc / Thùng)',
      category: 'pate-cho-meo',
      category_name: 'Pate cho mèo',
      vendor: s2,
      channels: ['Web Storefront', 'Kênh Giao Hỏa Tốc 2H'],
      thumbnail: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800',
      description:
        'Pate thịt cá ngừ tự nhiên 100%, bổ sung Taurine, Vitamin E và dầu cá giúp mèo ăn ngon miệng và bổ sung nước hiệu quả.',
      variants: [
        { id: 'var_pate_1lon', sku: 'NEKKO-TUNA-1LON', title: '1 lon 85g', unit_label: '1 lon (85g)', price: 24000, stock: 120 },
        { id: 'var_pate_6lon', sku: 'NEKKO-TUNA-LOC6', title: 'Lốc 6 lon', unit_label: '1 lốc gồm 6 lon × 85g', price: 135000, stock: 35 },
        { id: 'var_pate_24lon', sku: 'NEKKO-TUNA-THUNG24', title: 'Thùng 24 lon', unit_label: '1 thùng gồm 24 lon × 85g', price: 510000, stock: 10 },
      ],
      bulk_tiers: [
        {
          min_qty: 2,
          discount_per_unit: 10000,
          label: 'Mua 2 lốc 6 lon giảm còn 125.000đ/lốc (Tiết kiệm 20.000đ)',
          applies_to_variants: ['var_pate_6lon'],
          start_at: nowIso,
          end_at: endIso,
        },
        {
          min_qty: 3,
          discount_per_unit: 15000,
          label: 'Mua từ 3 lốc 6 lon giảm còn 120.000đ/lốc (Tiết kiệm từ 45.000đ)',
          applies_to_variants: ['var_pate_6lon'],
          start_at: nowIso,
          end_at: endIso,
        },
      ],
    },

    // 3. Cát vệ sinh
    {
      id: 'rich_demo_cat_tofu',
      handle: 'cat-dau-nanh-tofu-cature-demo',
      title: 'Cát Đậu Nành Tofu Cature Khử Mùi Vón Cục Nhanh',
      category: 'cat-ve-sinh',
      category_name: 'Cát vệ sinh',
      vendor: s3,
      channels: ['Web Storefront'],
      thumbnail: 'https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?w=800',
      description:
        'Cát đậu nành tự nhiên ít bụi 99%, vón cục trong 3 giây, có thể xả trực tiếp vào bồn cầu, an toàn cho hệ hô hấp của mèo.',
      variants: [
        { id: 'var_cat_6l_traxanh', sku: 'TOFU-6L-TRAXANH', title: '6 lít - Trà Xanh', unit_label: '1 bịch 6 lít (2.4 kg)', price: 135000, stock: 50 },
        { id: 'var_cat_6l_oaihuong', sku: 'TOFU-6L-OAIHUONG', title: '6 lít - Oải Hương', unit_label: '1 bịch 6 lít (2.4 kg)', price: 135000, stock: 42 },
        { id: 'var_cat_10l_khongmui', sku: 'TOFU-10L-KHONGMUI', title: '10 lít - Không mùi', unit_label: '1 bịch lớn 10 lít (4 kg)', price: 210000, stock: 18 },
      ],
      bulk_tiers: [
        {
          min_qty: 2,
          discount_per_unit: 10000,
          label: 'Mua 2 bịch 6 lít giảm còn 125.000đ/bịch (Tiết kiệm 20.000đ)',
          applies_to_variants: ['var_cat_6l_traxanh', 'var_cat_6l_oaihuong'],
          start_at: nowIso,
          end_at: endIso,
        },
        {
          min_qty: 3,
          discount_per_unit: 15000,
          label: 'Mua 3 bịch 6 lít giảm còn 120.000đ/bịch (Tiết kiệm 45.000đ)',
          applies_to_variants: ['var_cat_6l_traxanh', 'var_cat_6l_oaihuong'],
          start_at: nowIso,
          end_at: endIso,
        },
      ],
    },

    // 4. Quần áo cho mèo (có bảng hướng dẫn chọn size chi tiết)
    {
      id: 'rich_demo_ao_hoodie_meo',
      handle: 'ao-hoodie-cotton-meo-cung-demo',
      title: 'Áo Hoodie Cotton Mềm Mại Giữ Ấm Cho Mèo (Size XS – L)',
      category: 'quan-ao-meo',
      category_name: 'Quần áo & Thời trang mèo',
      vendor: s4,
      channels: ['Web Storefront', 'Kênh Thời Trang Pet'],
      thumbnail: 'https://images.unsplash.com/photo-1519052537078-e6302a4968d4?w=800',
      description:
        'Áo hoodie vải cotton 100% co giãn 4 chiều, thoáng khí, không xù lông, giúp giữ ấm cho mèo khi nằm điều hòa hoặc mùa lạnh.',
      size_guide: CLOTHING_SIZE_GUIDE,
      variants: [
        { id: 'var_ao_xs', sku: 'HOODIE-CAT-XS', title: 'Size XS', unit_label: '1 áo (Size XS: ngực 26–30 cm)', price: 115000, stock: 15 },
        { id: 'var_ao_s', sku: 'HOODIE-CAT-S', title: 'Size S', unit_label: '1 áo (Size S: ngực 30–35 cm)', price: 125000, stock: 22 },
        { id: 'var_ao_m', sku: 'HOODIE-CAT-M', title: 'Size M', unit_label: '1 áo (Size M: ngực 36–42 cm)', price: 135000, stock: 18 },
        { id: 'var_ao_l', sku: 'HOODIE-CAT-L', title: 'Size L', unit_label: '1 áo (Size L: ngực 43–50 cm)', price: 149000, stock: 4 },
      ],
      bulk_tiers: [
        {
          min_qty: 2,
          discount_per_unit: 15000,
          label: 'Mua 2 áo giảm 15.000đ/áo (Tiết kiệm 30.000đ)',
          applies_to_variants: ['var_ao_xs', 'var_ao_s', 'var_ao_m', 'var_ao_l'],
          start_at: nowIso,
          end_at: endIso,
        },
      ],
    },

    // 5. Chăm sóc sức khỏe & Phụ kiện
    {
      id: 'rich_demo_sua_tam_meo',
      handle: 'sua-tam-duong-long-meo-demo',
      title: 'Sữa Tắm Thảo Dược Dưỡng Lông & Giảm Rụng Lông Cho Mèo',
      category: 'phu-kien',
      category_name: 'Phụ kiện & Đồ chơi',
      vendor: s1,
      channels: ['Web Storefront'],
      thumbnail: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=800',
      description:
        'Sữa tắm chiết xuất yến mạch & nha đam dịu nhẹ pH cân bằng cho da mèo, hỗ trợ khử mùi và làm bông mượt lông.',
      variants: [
        { id: 'var_suatam_100ml', sku: 'SHAMPOO-CAT-100ML', title: 'Chai 100ml', unit_label: '1 chai 100 ml (dùng thử)', price: 79000, stock: 30 },
        { id: 'var_suatam_250ml', sku: 'SHAMPOO-CAT-250ML', title: 'Chai 250ml', unit_label: '1 chai 250 ml (tiết kiệm)', price: 155000, stock: 25 },
        { id: 'var_suatam_500ml', sku: 'SHAMPOO-CAT-500ML', title: 'Chai 500ml', unit_label: '1 chai lớn 500 ml (vòi nhấn)', price: 265000, stock: 12 },
      ],
      bulk_tiers: [
        {
          min_qty: 2,
          discount_per_unit: 15000,
          label: 'Mua 2 chai 250ml giảm còn 140.000đ/chai (Tiết kiệm 30.000đ)',
          applies_to_variants: ['var_suatam_250ml'],
          start_at: nowIso,
          end_at: endIso,
        },
      ],
    },
  ];

  for (const rp of richProducts) {
    const firstVar = rp.variants[0];
    const totalStock = rp.variants.reduce((s, v) => s + v.stock, 0);
    const meta = {
      is_demo_rich_catalog: true,
      sku: firstVar.sku,
      category: rp.category,
      category_name: rp.category_name,
      price: firstVar.price,
      weight: firstVar.unit_label,
      actual_weight: firstVar.unit_label,
      inventory: totalStock,
      stock: totalStock,
      vendor_id: rp.vendor.id,
      vendor: rp.vendor.name,
      channels: rp.channels,
      variants: rp.variants,
      bulk_tiers: rp.bulk_tiers || [],
      size_guide: rp.size_guide || null,
    };

    await client.query(
      `INSERT INTO public.product (id, title, handle, subtitle, description, thumbnail, status, metadata, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'published', $7::jsonb, NOW(), NOW())
       ON CONFLICT (id) DO UPDATE
       SET title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, description = EXCLUDED.description,
           thumbnail = EXCLUDED.thumbnail, status = 'published', metadata = EXCLUDED.metadata, updated_at = NOW()`,
      [rp.id, rp.title, rp.handle, firstVar.unit_label, rp.description, rp.thumbnail, JSON.stringify(meta)]
    );
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        seededRichProducts: richProducts.length,
        totalVariants: richProducts.reduce((s, p) => s + p.variants.length, 0),
        sellersUsed: sellers.map((s) => ({ id: s.id, name: s.name })),
      },
      null,
      2
    )
  );
  await client.end();
})();
