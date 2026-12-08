/**
 * Idempotent Linked Demo Seed Script for Meo Cung
 * - Strictly uses EXISTING approved sellers from marketplace_vendors (never creates/modifies seller accounts).
 * - Seeds linked Products/Inventory, Shipping Zones, Flash Sales, Orders (exact totals), and PayloadCMS Seller Posts (pending / needs_revision / published).
 * - Safe to run multiple times without creating duplicates or orphan records.
 *
 * Usage (local/staging only):
 *   ALLOW_DEMO_SEED=1 DATABASE_URL="postgresql://..." node scripts/seed-demo-linked.cjs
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

const DEMO_CUSTOMERS = [
  { name: 'Khách Demo Minh An', email: 'demo.minhan@example.com', phone: '0900000101', address: '12 Đường Demo 1, Quận 1, TP. Hồ Chí Minh', zone: 'hcm_hn' },
  { name: 'Khách Demo Gia Bảo', email: 'demo.giabao@example.com', phone: '0900000102', address: '34 Đường Demo 2, Quận Hải Châu, Đà Nẵng', zone: 'central_south' },
  { name: 'Khách Demo Thảo Nhi', email: 'demo.thaonhi@example.com', phone: '0900000103', address: '56 Đường Demo 3, Quận Cầu Giấy, Hà Nội', zone: 'hcm_hn' },
];

const SHIPPING_ZONES_TEMPLATE = [
  {
    key: 'hcm_hn',
    name: 'Nội thành TP.HCM & Hà Nội (Demo)',
    config: {
      provinces: 'TP. Hồ Chí Minh, Hà Nội',
      base_fee: 20000,
      free_shipping_threshold: 300000,
      estimated_days: 'Giao nhanh 2H - 1 ngày',
    },
  },
  {
    key: 'central_south',
    name: 'Miền Nam & Miền Trung (Demo)',
    config: {
      provinces: 'Bình Dương, Đồng Nai, Cần Thơ, Đà Nẵng, Khánh Hòa',
      base_fee: 30000,
      free_shipping_threshold: 450000,
      estimated_days: '1 - 3 ngày làm việc',
    },
  },
  {
    key: 'north_other',
    name: 'Miền Bắc & Các tỉnh khác (Demo)',
    config: {
      provinces: 'Hải Phòng, Quảng Ninh, Bắc Ninh, Toàn quốc',
      base_fee: 35000,
      free_shipping_threshold: 500000,
      estimated_days: '2 - 4 ngày làm việc',
    },
  },
];

async function upsertCommerceRule(client, { rule_type, name, vendor_id, config, is_active }) {
  const existing = await client.query(
    `SELECT id FROM commerce_rules WHERE rule_type = $1 AND name = $2 AND vendor_id = $3 AND deleted_at IS NULL LIMIT 1`,
    [rule_type, name, vendor_id]
  );
  if (existing.rows.length > 0) {
    await client.query(
      `UPDATE commerce_rules SET config = $1::jsonb, is_active = $2, updated_at = NOW() WHERE id = $3`,
      [JSON.stringify(config), is_active, existing.rows[0].id]
    );
    return existing.rows[0].id;
  }
  const ins = await client.query(
    `INSERT INTO commerce_rules (rule_type, name, vendor_id, config, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, $4::jsonb, $5, NOW(), NOW())
     RETURNING id`,
    [rule_type, name, vendor_id, JSON.stringify(config), is_active]
  );
  return ins.rows[0].id;
}

(async () => {
  const client = new Client({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  // Ensure required moderation & rule columns exist
  await client.query(`
    ALTER TABLE commerce_rules ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
    ALTER TABLE commerce_rules ADD COLUMN IF NOT EXISTS vendor_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS vendor_id VARCHAR;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS submitted_by VARCHAR;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS review_note TEXT;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS approved_by VARCHAR;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
  `);

  // 1. Discover EXISTING approved sellers (do NOT create or modify any seller account)
  const vendorRes = await client.query(
    `SELECT id, name, handle, email, owner_email, status
     FROM marketplace_vendors
     WHERE deleted_at IS NULL AND status = 'approved' AND id <> 'vendor_meocung_official'
     ORDER BY id ASC
     LIMIT 4`
  );
  const sellers = vendorRes.rows;
  if (sellers.length === 0) {
    console.error('No existing approved sellers found in marketplace_vendors.');
    process.exit(1);
  }
  console.log('Using existing sellers:', sellers.map((s) => `${s.id} (${s.owner_email || s.email})`).join(', '));

  let prodCount = 0;
  let zoneCount = 0;
  let flashCount = 0;
  let orderCount = 0;
  let postCount = 0;

  // Global shipping zones (vendor_id = '')
  for (const z of SHIPPING_ZONES_TEMPLATE) {
    await upsertCommerceRule(client, {
      rule_type: 'shipping_zone',
      name: z.name,
      vendor_id: '',
      config: z.config,
      is_active: true,
    });
    zoneCount++;
  }

  for (let sIdx = 0; sIdx < sellers.length; sIdx++) {
    const seller = sellers[sIdx];
    const sellerEmail = seller.owner_email || seller.email || `seller_${seller.id}@example.com`;

    // 2. Seed 3 linked demo products per seller (in-stock, low-stock, draft/pending)
    const demoProducts = [
      {
        id: `demo_prod_${seller.id}_active`,
        sku: `SKU-${seller.id.toUpperCase()}-001`,
        title: `Hạt Dinh Dưỡng Cao Cấp ${seller.name} (2kg)`,
        handle: `demo-hat-${seller.handle}-01`,
        category: 'thuc-an-hat',
        price: 260000,
        stock: 45,
        status: 'published',
        thumb: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600',
      },
      {
        id: `demo_prod_${seller.id}_lowstock`,
        sku: `SKU-${seller.id.toUpperCase()}-002`,
        title: `Pate Cá Ngừ Sốt Thạch ${seller.name} (Combo 6 gói)`,
        handle: `demo-pate-${seller.handle}-02`,
        category: 'pate-cho-meo',
        price: 165000,
        stock: 3, // Low stock example
        status: 'published',
        thumb: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600',
      },
      {
        id: `demo_prod_${seller.id}_pending`,
        sku: `SKU-${seller.id.toUpperCase()}-003`,
        title: `Cát Đậu Nành Hữu Cơ ${seller.name} (Chờ duyệt)`,
        handle: `demo-cat-${seller.handle}-03`,
        category: 'cat-ve-sinh',
        price: 145000,
        stock: 20,
        status: 'draft', // Pending/hidden example
        thumb: 'https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?w=600',
      },
    ];

    for (const dp of demoProducts) {
      await client.query(
        `INSERT INTO public.product (id, title, handle, subtitle, description, thumbnail, status, metadata, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, NOW(), NOW())
         ON CONFLICT (id) DO UPDATE
         SET title = EXCLUDED.title, status = EXCLUDED.status, metadata = EXCLUDED.metadata, updated_at = NOW()`,
        [
          dp.id,
          dp.title,
          dp.handle,
          `SKU: ${dp.sku} • Tồn kho: ${dp.stock}`,
          `Sản phẩm demo liên kết trực tiếp với gian hàng ${seller.name}.`,
          dp.thumb,
          dp.status,
          JSON.stringify({
            sku: dp.sku,
            category: dp.category,
            price: dp.price,
            stock: dp.stock,
            inventory_quantity: dp.stock,
            low_stock: dp.stock <= 5,
            vendor_id: seller.id,
            vendor: seller.name,
            variants: [{ sku: dp.sku, title: 'Tiêu chuẩn', price: dp.price, stock: dp.stock }],
          }),
        ]
      );
      prodCount++;
    }

    // 3. Seed Shipping Zones for this seller
    for (const z of SHIPPING_ZONES_TEMPLATE) {
      await upsertCommerceRule(client, {
        rule_type: 'shipping_zone',
        name: z.name,
        vendor_id: seller.id,
        config: z.config,
        is_active: true,
      });
      zoneCount++;
    }

    // 4. Seed Flash Sales for this seller (1 active, 1 upcoming/scheduled, 1 ended)
    const now = Date.now();
    const dayMs = 86400000;
    const flashCampaigns = [
      {
        name: `Flash Sale Đang Diễn Ra - ${seller.name}`,
        is_active: true,
        config: {
          discount_percent: 15,
          target_category: 'thuc-an-hat',
          target_product_ids: [demoProducts[0].id],
          start_at: new Date(now - dayMs).toISOString().slice(0, 16),
          end_at: new Date(now + 7 * dayMs).toISOString().slice(0, 16),
          state: 'active',
        },
      },
      {
        name: `Flash Sale Sắp Tới - ${seller.name}`,
        is_active: false,
        config: {
          discount_percent: 20,
          target_category: 'pate-cho-meo',
          target_product_ids: [demoProducts[1].id],
          start_at: new Date(now + 3 * dayMs).toISOString().slice(0, 16),
          end_at: new Date(now + 10 * dayMs).toISOString().slice(0, 16),
          state: 'scheduled',
        },
      },
      {
        name: `Flash Sale Đã Kết Thúc - ${seller.name}`,
        is_active: false,
        config: {
          discount_percent: 10,
          target_category: 'thuc-an-hat',
          target_product_ids: [demoProducts[0].id],
          start_at: new Date(now - 14 * dayMs).toISOString().slice(0, 16),
          end_at: new Date(now - 2 * dayMs).toISOString().slice(0, 16),
          state: 'ended',
        },
      },
    ];
    for (const fc of flashCampaigns) {
      await upsertCommerceRule(client, {
        rule_type: 'flash_sale',
        name: fc.name,
        vendor_id: seller.id,
        config: fc.config,
        is_active: fc.is_active,
      });
      flashCount++;
    }

    // 5. Seed Linked Demo Orders (pending, delivered, cancelled) with exact totals
    const orderSpecs = [
      { code: `DEMO-${seller.id.toUpperCase()}-01`, status: 'pending', cust: DEMO_CUSTOMERS[0], qty: 1, prod: demoProducts[0] },
      { code: `DEMO-${seller.id.toUpperCase()}-02`, status: 'delivered', cust: DEMO_CUSTOMERS[1], qty: 2, prod: demoProducts[0] }, // 520k -> free ship!
      { code: `DEMO-${seller.id.toUpperCase()}-03`, status: 'cancelled', cust: DEMO_CUSTOMERS[2], qty: 1, prod: demoProducts[1] },
    ];
    for (const os of orderSpecs) {
      const zone = SHIPPING_ZONES_TEMPLATE.find((z) => z.key === os.cust.zone) || SHIPPING_ZONES_TEMPLATE[0];
      const subtotal = os.prod.price * os.qty;
      const shippingFee = subtotal >= zone.config.free_shipping_threshold ? 0 : zone.config.base_fee;
      const grandTotal = subtotal + shippingFee;
      const items = [
        {
          product_id: os.prod.id,
          sku: os.prod.sku,
          name: os.prod.title,
          quantity: os.qty,
          price: os.prod.price,
          vendor_id: seller.id,
          vendor_name: seller.name,
        },
      ];
      const timeline = [
        { time: new Date().toISOString(), type: 'created', message: `Đơn demo ${os.code} (${os.status}) - Khu vực: ${zone.name}` },
      ];

      const existOrd = await client.query(`SELECT id FROM public.orders WHERE order_code = $1 LIMIT 1`, [os.code]);
      if (existOrd.rows.length > 0) {
        await client.query(
          `UPDATE public.orders
           SET vendor_id = $1, vendor_name = $2, items = $3::jsonb, subtotal = $4, shipping_fee = $5, grand_total = $6::integer, total_amount = $6::numeric, status = $7, updated_at = NOW()
           WHERE id = $8`,
          [seller.id, seller.name, JSON.stringify(items), subtotal, shippingFee, grandTotal, os.status, existOrd.rows[0].id]
        );
      } else {
        await client.query(
          `INSERT INTO public.orders (order_code, vendor_id, vendor_name, customer_name, customer_email, customer_phone, shipping_address, items, subtotal, shipping_fee, grand_total, total_amount, status, timeline, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11::integer, $11::numeric, $12, $13::jsonb, NOW(), NOW())`,
          [
            os.code,
            seller.id,
            seller.name,
            os.cust.name,
            os.cust.email,
            os.cust.phone,
            os.cust.address,
            JSON.stringify(items),
            subtotal,
            shippingFee,
            grandTotal,
            os.status,
            JSON.stringify(timeline),
          ]
        );
      }
      orderCount++;
    }

    // 6. Seed Seller Posts for PayloadCMS approval workflow (pending, needs_revision, published)
    const demoPosts = [
      {
        slug: `demo-post-pending-${seller.handle}`,
        title: `[Chờ duyệt] Giới thiệu ${demoProducts[0].title}`,
        status: 'pending',
        summary: `Bài viết quảng bá sản phẩm ${demoProducts[0].title} đang chờ Admin duyệt trên PayloadCMS.`,
        review_note: null,
        approved_by: null,
        approved_at: null,
      },
      {
        slug: `demo-post-revision-${seller.handle}`,
        title: `[Cần sửa] Hướng dẫn chọn ${demoProducts[1].title}`,
        status: 'needs_revision',
        summary: `Bài viết hướng dẫn sử dụng ${demoProducts[1].title} cần bổ sung thêm thành phần dinh dưỡng.`,
        review_note: 'Vui lòng bổ sung bảng thành phần chi tiết và hình ảnh thực tế sản phẩm trước khi gửi duyệt lại.',
        approved_by: null,
        approved_at: null,
      },
      {
        slug: `demo-post-published-${seller.handle}`,
        title: `Bí quyết dinh dưỡng với ${demoProducts[0].title}`,
        status: 'published',
        summary: `Bài viết đã được Admin duyệt và xuất bản công khai cho sản phẩm ${demoProducts[0].title}.`,
        review_note: 'Nội dung đạt chuẩn, đã duyệt xuất bản.',
        approved_by: 'admin@gmail.com',
        approved_at: new Date().toISOString(),
      },
    ];

    for (const post of demoPosts) {
      const content = JSON.stringify({
        root: {
          type: 'root',
          children: [
            {
              type: 'paragraph',
              children: [
                {
                  type: 'text',
                  text: `${post.summary} Sản phẩm chính hãng từ gian hàng ${seller.name} (/products/${demoProducts[0].handle}).`,
                },
              ],
            },
          ],
        },
      });
      const existPost = await client.query(`SELECT id FROM public.posts WHERE slug = $1 LIMIT 1`, [post.slug]);
      if (existPost.rows.length > 0) {
        await client.query(
          `UPDATE public.posts
           SET title = $1, status = $2, summary = $3, excerpt = $3, vendor_id = $4, submitted_by = $5, review_note = $6, approved_by = $7, approved_at = $8, content = $9::jsonb, updated_at = NOW()
           WHERE id = $10`,
          [
            post.title,
            post.status,
            post.summary,
            seller.id,
            sellerEmail,
            post.review_note,
            post.approved_by,
            post.approved_at,
            content,
            existPost.rows[0].id,
          ]
        );
      } else {
        await client.query(
          `INSERT INTO public.posts (title, slug, category, summary, excerpt, cover_image, content, status, vendor_id, submitted_by, review_note, approved_by, approved_at, published_at, created_at, updated_at)
           VALUES ($1, $2, 'thuc-an-hat', $3, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, NOW(), NOW(), NOW())`,
          [
            post.title,
            post.slug,
            post.summary,
            demoProducts[0].thumb,
            content,
            post.status,
            seller.id,
            sellerEmail,
            post.review_note,
            post.approved_by,
            post.approved_at,
          ]
        );
      }
      postCount++;
    }
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        sellersUsed: sellers.map((s) => s.id),
        productsUpserted: prodCount,
        shippingZonesUpserted: zoneCount,
        flashSalesUpserted: flashCount,
        ordersUpserted: orderCount,
        postsUpserted: postCount,
      },
      null,
      2
    )
  );
  await client.end();
})();
