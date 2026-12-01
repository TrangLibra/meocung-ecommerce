import { Pool } from 'pg';

const DEFAULT_NEON_URL =
  'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require';

export type OrderStatus = 'draft' | 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';

export interface OrderTimelineEvent {
  time: string;
  type: 'created' | 'status' | 'tracking' | 'note';
  message: string;
}

export interface NeonOrderItem {
  name: string;
  quantity: number;
  price: number;
  vendor_id?: string;
  vendor_name?: string;
}

export interface NeonOrder {
  id: string;
  order_code: string;
  user_id: string | null;
  vendor_id: string | null;
  vendor_name: string | null;
  parent_order_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  note: string | null;
  internal_note: string | null;
  items: NeonOrderItem[];
  timeline: OrderTimelineEvent[];
  subtotal: number;
  shipping_fee: number;
  grand_total: number;
  status: OrderStatus;
  tracking_code: string | null;
  created_at: string;
  updated_at: string;
}

const globalForOrderPg = globalThis as unknown as {
  __meocungNeonPool?: Pool;
  __meocungOrdersTableReady?: boolean;
};

function getPool(): Pool {
  if (!globalForOrderPg.__meocungNeonPool) {
    globalForOrderPg.__meocungNeonPool = new Pool({
      connectionString: process.env.DATABASE_URL || DEFAULT_NEON_URL,
      ssl: { rejectUnauthorized: false },
      max: 5,
    });
  }
  return globalForOrderPg.__meocungNeonPool;
}

async function ensureOrderTable(): Promise<void> {
  if (globalForOrderPg.__meocungOrdersTableReady) return;
  const pool = getPool();
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "order_code" text NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "user_id" text NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "customer_email" text NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "items" jsonb NOT NULL DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "subtotal" integer NOT NULL DEFAULT 0;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shipping_fee" integer NOT NULL DEFAULT 0;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "tracking_code" text NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "internal_note" text NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "timeline" jsonb NOT NULL DEFAULT '[]'::jsonb;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "vendor_id" text NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "vendor_name" text NULL;`);
  await pool.query(`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "parent_order_id" text NULL;`);
  globalForOrderPg.__meocungOrdersTableReady = true;
}

function mapRowToOrder(row: any): NeonOrder {
  const rawStatus = String(row.order_status || 'pending');
  const status: OrderStatus = ['draft', 'pending', 'confirmed', 'shipping', 'delivered', 'cancelled'].includes(rawStatus)
    ? (rawStatus as OrderStatus)
    : 'pending';
  return {
    id: String(row.id),
    order_code: row.order_code ? String(row.order_code) : `ORD-${row.id}`,
    user_id: row.user_id ? String(row.user_id) : null,
    vendor_id: row.vendor_id ? String(row.vendor_id) : null,
    vendor_name: row.vendor_name ? String(row.vendor_name) : null,
    parent_order_id: row.parent_order_id ? String(row.parent_order_id) : null,
    customer_name: String(row.customer_name || ''),
    customer_email: row.customer_email ? String(row.customer_email) : '',
    customer_phone: String(row.customer_phone || ''),
    shipping_address: String(row.shipping_address || ''),
    note: row.notes ? String(row.notes) : null,
    internal_note: row.internal_note ? String(row.internal_note) : null,
    items: Array.isArray(row.items) ? row.items : [],
    timeline: Array.isArray(row.timeline) ? row.timeline : [],
    subtotal: Number(row.subtotal) || Number(row.total_amount) || 0,
    shipping_fee: Number(row.shipping_fee) || 0,
    grand_total: Number(row.total_amount) || 0,
    status,
    tracking_code: row.tracking_code ? String(row.tracking_code) : null,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
  };
}

export async function createNeonOrder(input: {
  orderCode: string;
  userId?: string | null;
  vendorId?: string | null;
  vendorName?: string | null;
  parentOrderId?: string | null;
  name: string;
  email: string;
  phone: string;
  address: string;
  note?: string;
  internalNote?: string;
  status?: OrderStatus;
  items: NeonOrderItem[];
  subtotal: number;
  shippingFee: number;
  grandTotal: number;
}): Promise<NeonOrder> {
  await ensureOrderTable();
  const pool = getPool();
  const initialStatus: OrderStatus =
    input.status && ['draft', 'pending', 'confirmed'].includes(input.status) ? input.status : 'pending';
  const initialTimeline: OrderTimelineEvent[] = [
    {
      time: new Date().toISOString(),
      type: 'created',
      message: initialStatus === 'draft' ? 'Táº¡o Ä‘Æ¡n hÃ ng nhÃ¡p (Draft Order) tá»« Admin' : 'ÄÆ¡n hÃ ng Ä‘Æ°á»£c táº¡o',
    },
  ];
  const { rows } = await pool.query(
    `INSERT INTO "orders" (
      "order_code", "user_id", "vendor_id", "vendor_name", "parent_order_id", "customer_name", "customer_email",
      "customer_phone", "shipping_address", "notes", "internal_note", "items", "timeline",
      "subtotal", "shipping_fee", "total_amount", "order_status", "created_at", "updated_at"
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, $14, $15, $16, $17, now(), now())
    RETURNING *`,
    [
      input.orderCode,
      input.userId || null,
      input.vendorId || null,
      input.vendorName || null,
      input.parentOrderId || null,
      input.name,
      input.email,
      input.phone,
      input.address,
      input.note || null,
      input.internalNote || null,
      JSON.stringify(input.items),
      JSON.stringify(initialTimeline),
      Math.round(input.subtotal),
      Math.round(input.shippingFee),
      Math.round(input.grandTotal),
      initialStatus,
    ]
  );
  return mapRowToOrder(rows[0]);
}

export async function listNeonOrders(options?: {
  q?: string;
  status?: string;
  vendorId?: string;
}): Promise<NeonOrder[]> {
  await ensureOrderTable();
  const pool = getPool();
  const params: unknown[] = [];
  const where: string[] = ['"deleted_at" IS NULL'];

  if (options?.vendorId && options.vendorId.trim()) {
    params.push(options.vendorId.trim());
    where.push(`"vendor_id" = $${params.length}`);
  }

  if (
    options?.status &&
    ['draft', 'pending', 'confirmed', 'shipping', 'delivered', 'cancelled'].includes(options.status)
  ) {
    params.push(options.status);
    where.push(`"order_status" = $${params.length}`);
  }

  if (options?.q && options.q.trim()) {
    params.push(`%${options.q.trim().toLowerCase()}%`);
    const idx = params.length;
    where.push(
      `(LOWER(COALESCE("order_code", '')) LIKE $${idx} OR LOWER("customer_name") LIKE $${idx} OR LOWER(COALESCE("customer_email", '')) LIKE $${idx} OR LOWER("customer_phone") LIKE $${idx})`
    );
  }

  const { rows } = await pool.query(
    `SELECT * FROM "orders" WHERE ${where.join(' AND ')} ORDER BY "created_at" DESC LIMIT 200`,
    params
  );
  return rows.map(mapRowToOrder);
}

export async function updateNeonOrder(
  id: string,
  input: {
    status?: OrderStatus;
    tracking_code?: string | null;
    internal_note?: string | null;
    timeline_message?: string;
  }
): Promise<NeonOrder | null> {
  await ensureOrderTable();
  const pool = getPool();
  const sets: string[] = ['"updated_at" = now()'];
  const params: unknown[] = [];
  const newEvents: OrderTimelineEvent[] = [];
  const nowIso = new Date().toISOString();

  if (
    input.status &&
    ['draft', 'pending', 'confirmed', 'shipping', 'delivered', 'cancelled'].includes(input.status)
  ) {
    params.push(input.status);
    sets.push(`"order_status" = $${params.length}`);
    newEvents.push({ time: nowIso, type: 'status', message: `Chuyá»ƒn tráº¡ng thÃ¡i sang: ${input.status}` });
  }

  if (input.tracking_code !== undefined) {
    const cleanCode =
      typeof input.tracking_code === 'string' && input.tracking_code.trim()
        ? input.tracking_code.trim()
        : null;
    params.push(cleanCode);
    sets.push(`"tracking_code" = $${params.length}`);
    if (cleanCode) {
      newEvents.push({ time: nowIso, type: 'tracking', message: `Cáº­p nháº­t mÃ£ váº­n Ä‘Æ¡n: ${cleanCode}` });
    }
  }

  if (input.internal_note !== undefined) {
    const cleanNote = typeof input.internal_note === 'string' ? input.internal_note.trim() : '';
    params.push(cleanNote || null);
    sets.push(`"internal_note" = $${params.length}`);
    if (cleanNote) {
      newEvents.push({ time: nowIso, type: 'note', message: `Ghi chÃº ná»™i bá»™: ${cleanNote}` });
    }
  }

  if (input.timeline_message) {
    newEvents.push({ time: nowIso, type: 'note', message: input.timeline_message });
  }

  if (newEvents.length > 0) {
    params.push(JSON.stringify(newEvents));
    sets.push(`"timeline" = COALESCE("timeline", '[]'::jsonb) || $${params.length}::jsonb`);
  }

  params.push(Number(id));
  const { rows } = await pool.query(
    `UPDATE "orders" SET ${sets.join(', ')} WHERE "id" = $${params.length} RETURNING *`,
    params
  );
  return rows[0] ? mapRowToOrder(rows[0]) : null;
}

export async function deleteNeonOrder(id: string): Promise<boolean> {
  await ensureOrderTable();
  const pool = getPool();
  const { rowCount } = await pool.query(
    `UPDATE "orders" SET "deleted_at" = now(), "updated_at" = now() WHERE "id" = $1`,
    [Number(id)]
  );
  return (rowCount || 0) > 0;
}

export async function listNeonOrdersByCustomer(user: {
  id?: string;
  email?: string;
}): Promise<NeonOrder[]> {
  await ensureOrderTable();
  const pool = getPool();
  const email = (user.email || '').trim().toLowerCase();
  const userId = user.id ? String(user.id) : '';
  if (!email && !userId) return [];

  const { rows } = await pool.query(
    `SELECT * FROM "orders"
     WHERE "deleted_at" IS NULL
       AND (($1 <> '' AND "user_id" = $1)
         OR ($2 <> '' AND LOWER(COALESCE("customer_email", '')) = $2))
     ORDER BY "created_at" DESC
     LIMIT 100`,
    [userId, email]
  );
  return rows.map(mapRowToOrder);
}

export async function cancelNeonOrderByCustomer(
  orderId: string,
  user: { id?: string; email?: string }
): Promise<{ ok: true; order: NeonOrder } | { ok: false; status: number; error: string }> {
  await ensureOrderTable();
  const pool = getPool();
  const email = (user.email || '').trim().toLowerCase();
  const userId = user.id ? String(user.id) : '';

  const { rows } = await pool.query(
    `SELECT * FROM "orders" WHERE "id" = $1 LIMIT 1`,
    [Number(orderId)]
  );
  const existing = rows[0];
  if (!existing) {
    return { ok: false, status: 404, error: 'KhÃ´ng tÃ¬m tháº¥y Ä‘Æ¡n hÃ ng.' };
  }

  const ownsOrder =
    (userId && existing.user_id && String(existing.user_id) === userId) ||
    (email && existing.customer_email && String(existing.customer_email).toLowerCase() === email);

  if (!ownsOrder) {
    return { ok: false, status: 403, error: 'Báº¡n khÃ´ng cÃ³ quyá»n há»§y Ä‘Æ¡n hÃ ng nÃ y.' };
  }

  const currentStatus = String(existing.order_status || 'pending');
  if (currentStatus !== 'pending' && currentStatus !== 'confirmed') {
    return {
      ok: false,
      status: 400,
      error: 'Chá»‰ cÃ³ thá»ƒ há»§y Ä‘Æ¡n hÃ ng á»Ÿ tráº¡ng thÃ¡i Chá» xÃ¡c nháº­n hoáº·c ÄÃ£ xÃ¡c nháº­n.',
    };
  }

  const updated = await pool.query(
    `UPDATE "orders" SET "order_status" = 'cancelled', "updated_at" = now() WHERE "id" = $1 RETURNING *`,
    [Number(orderId)]
  );
  return { ok: true, order: mapRowToOrder(updated.rows[0]) };
}
