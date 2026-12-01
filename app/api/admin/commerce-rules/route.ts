import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

export const dynamic = 'force-dynamic';

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

let tableReady = false;

async function ensureCommerceRulesTable() {
  if (tableReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS commerce_rules (
      id SERIAL PRIMARY KEY,
      rule_type TEXT NOT NULL,
      name TEXT NOT NULL,
      config JSONB NOT NULL DEFAULT '{}'::jsonb,
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
  const { rows } = await pool.query(`SELECT COUNT(*)::int AS cnt FROM commerce_rules`);
  if (rows[0]?.cnt === 0) {
    const seeds = [
      {
        rule_type: 'shipping_zone',
        name: 'Ná»™i thÃ nh HÃ  Ná»™i & TP.HCM',
        is_active: true,
        config: {
          provinces: 'HÃ  Ná»™i, TP. Há»“ ChÃ­ Minh',
          base_fee: 20000,
          free_shipping_threshold: 300000,
          estimated_days: 'Giao nhanh 2H - 1 ngÃ y',
        },
      },
      {
        rule_type: 'shipping_zone',
        name: 'CÃ¡c tá»‰nh thÃ nh khÃ¡c (ToÃ n quá»‘c)',
        is_active: true,
        config: {
          provinces: 'ÄÃ  Náºµng, Háº£i PhÃ²ng, Cáº§n ThÆ¡, BÃ¬nh DÆ°Æ¡ng, ToÃ n quá»‘c',
          base_fee: 35000,
          free_shipping_threshold: 500000,
          estimated_days: '2 - 4 ngÃ y lÃ m viá»‡c',
        },
      },
      {
        rule_type: 'flash_sale',
        name: 'Flash Sale Cuá»‘i Tuáº§n - Háº¡t Dinh DÆ°á»¡ng',
        is_active: true,
        config: {
          discount_percent: 15,
          target_category: 'thuc-an-hat',
          start_at: '2026-11-27T00:00',
          end_at: '2026-12-31T23:59',
        },
      },
    ];
    for (const s of seeds) {
      await pool.query(
        `INSERT INTO commerce_rules (rule_type, name, config, is_active) VALUES ($1, $2, $3::jsonb, $4)`,
        [s.rule_type, s.name, JSON.stringify(s.config), s.is_active]
      );
    }
  }
  tableReady = true;
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET(request: NextRequest) {
  try {
    await ensureCommerceRulesTable();
    await pool.query(`
      ALTER TABLE commerce_rules ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
      ALTER TABLE commerce_rules ADD COLUMN IF NOT EXISTS vendor_id TEXT NOT NULL DEFAULT '';
    `);
    const { searchParams } = new URL(request.url);
    const ruleType = searchParams.get('rule_type');
    const vendorId = (searchParams.get('vendor_id') || '').trim();
    const conditions = ['deleted_at IS NULL'];
    const params: any[] = [];
    if (ruleType) {
      params.push(ruleType);
      conditions.push(`rule_type = $${params.length}`);
    }
    if (vendorId) {
      params.push(vendorId);
      conditions.push(`vendor_id = $${params.length}`);
    } else {
      conditions.push(`COALESCE(vendor_id, '') = ''`);
    }
    const res = await pool.query(
      `SELECT * FROM commerce_rules WHERE ${conditions.join(' AND ')} ORDER BY id DESC`,
      params
    );
    return NextResponse.json({ rules: res.rows }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureCommerceRulesTable();
    await pool.query(`ALTER TABLE commerce_rules ADD COLUMN IF NOT EXISTS vendor_id TEXT NOT NULL DEFAULT '';`);
    const body = await request.json();
    if (!body.rule_type || !body.name) {
      return NextResponse.json({ error: 'Thiáº¿u rule_type hoáº·c name' }, { status: 400, headers: corsHeaders });
    }
    const vendorId = typeof body.vendor_id === 'string' ? body.vendor_id.trim() : '';
    const res = await pool.query(
      `INSERT INTO commerce_rules (rule_type, name, config, is_active, vendor_id)
       VALUES ($1, $2, $3::jsonb, $4, $5)
       RETURNING *`,
      [body.rule_type, body.name, JSON.stringify(body.config || {}), body.is_active !== false, vendorId]
    );
    return NextResponse.json({ rule: res.rows[0] }, { status: 201, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureCommerceRulesTable();
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ error: 'Thiáº¿u id' }, { status: 400, headers: corsHeaders });
    }
    const res = await pool.query(
      `UPDATE commerce_rules
       SET name = COALESCE($2, name),
           config = COALESCE($3::jsonb, config),
           is_active = COALESCE($4, is_active),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        Number(body.id),
        body.name ?? null,
        body.config ? JSON.stringify(body.config) : null,
        typeof body.is_active === 'boolean' ? body.is_active : null,
      ]
    );
    return NextResponse.json({ rule: res.rows[0] }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureCommerceRulesTable();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Thiáº¿u id' }, { status: 400, headers: corsHeaders });
    }
    await pool.query(`ALTER TABLE commerce_rules ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;`);
    await pool.query(`UPDATE commerce_rules SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1`, [Number(id)]);
    return NextResponse.json({ deleted: true, softDeleted: true, id: Number(id) }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
