import { getMedusaProducts } from './medusa';
import { getPayloadPosts } from './payload';
import { Product, PRODUCTS, CATEGORIES } from './products';
import { PostModel } from './directus';
import { Pool } from 'pg';

const chatPgPool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
});

export interface ChatShopSuggestion {
  id: string;
  name: string;
  handle: string;
  logo?: string;
  address?: string;
  phone?: string;
  description?: string;
  productCount: number;
}

export interface ChatProductSuggestion {
  id: string;
  name: string;
  price: number;
  image: string;
  categoryName: string;
  product: Product;
}

export interface ChatPostSuggestion {
  slug: string;
  title: string;
  category?: string;
}

function normalizeVietnamese(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/Ä‘/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const SYSTEM_INSTRUCTION = `Báº¡n lÃ  chuyÃªn viÃªn tÆ° váº¥n thÃº cÆ°ng thÃ¢n thiá»‡n, giÃ u kinh nghiá»‡m cá»§a cá»­a hÃ ng "MÃ¨o CÆ°ng" táº¡i TP.HCM.

NGUYÃŠN Táº®C TÆ¯ Váº¤N CHUYÃŠN SÃ‚U:
1. LuÃ´n chá»§ Ä‘á»™ng gá»i ngay cÃ¡c cÃ´ng cá»¥ (tools) Ä‘á»ƒ tra cá»©u dá»¯ liá»‡u tháº­t cá»§a cá»­a hÃ ng trÆ°á»›c khi tráº£ lá»i. Náº¿u khÃ¡ch há»i chung (vd: "cÃ¡c sp cao nháº¥t", "sáº£n pháº©m ráº» nháº¥t", "mÃ¨o 10 thÃ¡ng Äƒn gÃ¬"), hÃ£y gá»i ngay search_products (vÃ  search_guides náº¿u liÃªn quan chÄƒm sÃ³c/sá»©c khá»e) thay vÃ¬ há»i láº¡i. Náº¿u khÃ¡ch há»i vá» gian hÃ ng / shop Ä‘á»‘i tÃ¡c (vd: "cÃ³ nhá»¯ng gian hÃ ng nÃ o?", "tÃ¬m shop ...", "shop ABC bÃ¡n gÃ¬?"), hÃ£y gá»i ngay search_shops (vÃ  search_products vá»›i tham sá»‘ shop náº¿u khÃ¡ch muá»‘n xem sáº£n pháº©m cá»§a shop Ä‘Ã³).
2. Tuyá»‡t Ä‘á»‘i khÃ´ng bá»‹a tÃªn sáº£n pháº©m, giÃ¡ tiá»n hoáº·c bÃ i viáº¿t khÃ´ng cÃ³ trong káº¿t quáº£ tool.
3. TÆ° váº¥n cÃ³ chiá»u sÃ¢u nhÆ° nhÃ¢n viÃªn pet shop tháº­t:
   - Giáº£i thÃ­ch ngáº¯n gá»n **táº¡i sao sáº£n pháº©m phÃ¹ há»£p** vá»›i Ä‘á»™ tuá»•i/tÃ¬nh tráº¡ng mÃ¨o (mÃ¨o con, mÃ¨o trÆ°á»Ÿng thÃ nh, kÃ©n Äƒn, rá»¥ng lÃ´ng/bÃºi lÃ´ng, tiÃªu hÃ³a/tÃ¡o bÃ³n, khá»­ mÃ¹i...).
   - Gá»£i Ã½ cÃ¡ch cho Äƒn há»£p lÃ½ (vd: trá»™n háº¡t + pate Ä‘á»ƒ bá»• sung nÆ°á»›c vÃ  kÃ­ch thÃ­ch Äƒn ngon) hoáº·c ghÃ©p **combo Ä‘áº¡t 300.000â‚« Ä‘á»ƒ Ä‘Æ°á»£c Freeship**.
4. TrÃ¬nh bÃ y gá»n gÃ ng báº±ng tiáº¿ng Viá»‡t tá»± nhiÃªn, dÃ¹ng bullet (â€¢) vÃ  **in Ä‘áº­m** tÃªn sáº£n pháº©m, giÃ¡ tiá»n.
5. ChÃ­nh sÃ¡ch shop: Giao há»a tá»‘c 2H táº¡i TP.HCM, miá»…n phÃ­ ship Ä‘Æ¡n tá»« 300.000â‚« (dÆ°á»›i 300.000â‚« phÃ­ 25.000â‚«), thanh toÃ¡n COD, Ä‘á»•i tráº£ 7 ngÃ y, Hotline: 0382 542 737.`;

export const GEMINI_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'get_store_overview',
        description:
          'Láº¥y tá»•ng quan cá»­a hÃ ng MÃ¨o CÆ°ng: táº¥t cáº£ danh má»¥c Ä‘ang bÃ¡n, tá»•ng sá»‘ sáº£n pháº©m, khoáº£ng giÃ¡ vÃ  cÃ¡c sáº£n pháº©m tiÃªu biá»ƒu. DÃ¹ng khi khÃ¡ch há»i shop bÃ¡n gÃ¬, cÃ³ nhá»¯ng loáº¡i nÃ o, giá»›i thiá»‡u cá»­a hÃ ng.',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'search_products',
        description:
          'TÃ¬m kiáº¿m, lá»c vÃ  sáº¯p xáº¿p sáº£n pháº©m tháº­t trong kho MÃ¨o CÆ°ng theo tá»« khÃ³a, danh má»¥c, khoáº£ng giÃ¡ hoáº·c thá»© tá»± giÃ¡ (cao nháº¥t / tháº¥p nháº¥t / bÃ¡n cháº¡y).',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description: 'Tá»« khÃ³a tÃ¬m kiáº¿m sáº£n pháº©m (vd: "royal canin", "cÃ¡ há»“i", "Ä‘áº­u nÃ nh", "cÃ o mÃ³ng"). CÃ³ thá»ƒ bá» trá»‘ng náº¿u chá»‰ lá»c theo danh má»¥c hoáº·c sáº¯p xáº¿p theo giÃ¡.',
            },
            category: {
              type: 'STRING',
              description:
                'Slug danh má»¥c sáº£n pháº©m: "thuc-an-hat", "pate-cho-meo", "cat-ve-sinh", hoáº·c "phu-kien". Bá» trá»‘ng náº¿u tÃ¬m trÃªn toÃ n bá»™ kho.',
            },
            shop: {
              type: 'STRING',
              description:
                'TÃªn hoáº·c handle cá»§a gian hÃ ng (shop) muá»‘n lá»c sáº£n pháº©m (vd: "MÃ¨o CÆ°ng", "Pet House"). Bá» trá»‘ng náº¿u tÃ¬m trÃªn táº¥t cáº£ cÃ¡c gian hÃ ng.',
            },
            minPrice: {
              type: 'NUMBER',
              description: 'GiÃ¡ tá»‘i thiá»ƒu (VNÄ).',
            },
            maxPrice: {
              type: 'NUMBER',
              description: 'GiÃ¡ tá»‘i Ä‘a (VNÄ), vÃ­ dá»¥ 200000 cho "dÆ°á»›i 200k".',
            },
            sortBy: {
              type: 'STRING',
              description:
                'CÃ¡ch sáº¯p xáº¿p: "price_desc" (giÃ¡ cao nháº¥t trÆ°á»›c), "price_asc" (giÃ¡ tháº¥p nháº¥t trÆ°á»›c), hoáº·c "popular" (bÃ¡n cháº¡y nháº¥t).',
            },
            limit: {
              type: 'NUMBER',
              description: 'Sá»‘ lÆ°á»£ng sáº£n pháº©m tá»‘i Ä‘a tráº£ vá» (máº·c Ä‘á»‹nh 4, tá»‘i Ä‘a 10).',
            },
          },
        },
      },
      {
        name: 'search_shops',
        description:
          'TÃ¬m kiáº¿m danh sÃ¡ch cÃ¡c gian hÃ ng (shop Ä‘á»‘i tÃ¡c chÃ­nh hÃ£ng) Ä‘ang hoáº¡t Ä‘á»™ng trÃªn sÃ n MÃ¨o CÆ°ng theo tÃªn shop, Ä‘á»‹a chá»‰ hoáº·c mÃ´ táº£. Bá» trá»‘ng query Ä‘á»ƒ liá»‡t kÃª táº¥t cáº£ cÃ¡c gian hÃ ng.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description: 'Tá»« khÃ³a tÃªn shop, khu vá»±c hoáº·c Ä‘á»‹a chá»‰ (vd: "Quáº­n 7", "Pet", "MÃ¨o CÆ°ng"). Bá» trá»‘ng Ä‘á»ƒ xem táº¥t cáº£ gian hÃ ng.',
            },
          },
        },
      },
      {
        name: 'search_guides',
        description:
          'TÃ¬m bÃ i viáº¿t cáº©m nang chÄƒm sÃ³c mÃ¨o (dinh dÆ°á»¡ng, bá»‡nh lÃ½, tÃ¡o bÃ³n, triá»‡t sáº£n, giá»‘ng mÃ¨o...) tá»« há»‡ thá»‘ng bÃ i viáº¿t cá»§a MÃ¨o CÆ°ng.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description: 'Chá»§ Ä‘á» hoáº·c tá»« khÃ³a cáº§n tÃ¬m trong cáº©m nang chÄƒm sÃ³c mÃ¨o.',
            },
          },
          required: ['query'],
        },
      },
    ],
  },
];

export interface ToolExecutionAccumulator {
  products: Product[];
  posts: PostModel[];
  shops: ChatShopSuggestion[];
}

const CACHE_TTL_MS = 60 * 1000; // 60 seconds
const globalCache = globalThis as unknown as {
  __meocungProductsCache?: { data: Product[]; expiresAt: number };
  __meocungPostsCache?: { data: PostModel[]; expiresAt: number };
  __meocungShopsCache?: { data: ChatShopSuggestion[]; expiresAt: number };
};

async function getCachedProducts(): Promise<Product[]> {
  if (
    globalCache.__meocungProductsCache &&
    Date.now() < globalCache.__meocungProductsCache.expiresAt
  ) {
    return globalCache.__meocungProductsCache.data;
  }
  const medusaProducts = await getMedusaProducts(50).catch(() => []);
  globalCache.__meocungProductsCache = { data: medusaProducts, expiresAt: Date.now() + CACHE_TTL_MS };
  return medusaProducts;
}

async function getCachedPosts(): Promise<PostModel[]> {
  if (
    globalCache.__meocungPostsCache &&
    Date.now() < globalCache.__meocungPostsCache.expiresAt
  ) {
    return globalCache.__meocungPostsCache.data;
  }
  const data = await getPayloadPosts(30).catch(() => [] as PostModel[]);
  globalCache.__meocungPostsCache = { data, expiresAt: Date.now() + CACHE_TTL_MS };
  return data;
}

async function getCachedShops(): Promise<ChatShopSuggestion[]> {
  if (
    globalCache.__meocungShopsCache &&
    Date.now() < globalCache.__meocungShopsCache.expiresAt
  ) {
    return globalCache.__meocungShopsCache.data;
  }
  try {
    const res = await chatPgPool.query(`
      SELECT v.id, v.name, v.handle, v.logo, v.address, v.phone, v.description,
        (SELECT COUNT(*)::int FROM product p WHERE p.deleted_at IS NULL AND (p.metadata->>'vendor_id' = v.id OR LOWER(COALESCE(p.metadata->>'vendor','')) = LOWER(v.name))) AS product_count
      FROM marketplace_vendors v
      WHERE v.deleted_at IS NULL AND v.status = 'approved' AND v.id <> 'vendor_meocung_official'
      ORDER BY v.created_at ASC
      LIMIT 30
    `);
    const data: ChatShopSuggestion[] = (res.rows || []).map((v: any) => ({
      id: String(v.id),
      name: String(v.name || 'Gian hÃ ng MÃ¨o CÆ°ng'),
      handle: String(v.handle || v.id),
      logo: v.logo || undefined,
      address: v.address || undefined,
      phone: v.phone || undefined,
      description: v.description || undefined,
      productCount: Number(v.product_count) || 0,
    }));
    globalCache.__meocungShopsCache = { data, expiresAt: Date.now() + CACHE_TTL_MS };
    return data;
  } catch {
    return [];
  }
}

export async function executeAgentTool(
  name: string,
  args: Record<string, unknown>,
  acc: ToolExecutionAccumulator
): Promise<Record<string, unknown>> {
  const allProducts = await getCachedProducts();

  if (name === 'get_store_overview') {
    const prices = allProducts.map((p) => p.price);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;

    // Pick 1 representative product per category for UI cards
    const seen = new Set<string>();
    const sampleProducts: Product[] = [];
    for (const p of allProducts) {
      if (!seen.has(p.categorySlug)) {
        seen.add(p.categorySlug);
        sampleProducts.push(p);
      }
    }
    for (const p of sampleProducts.slice(0, 3)) {
      if (!acc.products.some((x) => x.id === p.id)) acc.products.push(p);
    }

    return {
      storeName: 'MÃ¨o CÆ°ng Pet Shop TP.HCM',
      totalProducts: allProducts.length,
      priceRange: { minPrice, maxPrice },
      categories: CATEGORIES.map((c) => ({
        slug: c.slug,
        name: c.name,
        description: c.desc,
        productCount: allProducts.filter((p) => p.categorySlug === c.slug).length,
      })),
      featuredProducts: sampleProducts.map((p) => ({
        id: p.id,
        name: p.name,
        categoryName: p.categoryName,
        price: p.price,
        weight: p.weight,
      })),
    };
  }

  if (name === 'search_products') {
    const query = typeof args.query === 'string' ? args.query.trim() : '';
    const category = typeof args.category === 'string' ? args.category.trim() : '';
    const shop = typeof args.shop === 'string' ? args.shop.trim() : '';
    let minPrice =
      typeof args.minPrice === 'number' && Number.isFinite(args.minPrice) && args.minPrice >= 0
        ? args.minPrice
        : undefined;
    let maxPrice =
      typeof args.maxPrice === 'number' && Number.isFinite(args.maxPrice) && args.maxPrice >= 0
        ? args.maxPrice
        : undefined;
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      [minPrice, maxPrice] = [maxPrice, minPrice];
    }
    const sortBy = typeof args.sortBy === 'string' ? args.sortBy : 'popular';
    const rawLimit = Number(args.limit);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.floor(rawLimit), 1), 10)
      : 4;

    let filtered = [...allProducts];

    if (category) {
      filtered = filtered.filter((p) => p.categorySlug === category);
    }
    if (shop) {
      const shopNorm = normalizeVietnamese(shop);
      filtered = filtered.filter((p) => {
        const vName = normalizeVietnamese(`${(p as any).vendor || p.vendorName || ''} ${(p as any).vendor_id || ''}`);
        return vName.includes(shopNorm);
      });
    }
    if (minPrice !== undefined) {
      filtered = filtered.filter((p) => p.price >= minPrice);
    }
    if (maxPrice !== undefined) {
      filtered = filtered.filter((p) => p.price <= maxPrice);
    }
    if (query) {
      const qNorm = normalizeVietnamese(query);
      const qTokens = qNorm.split(' ').filter((t) => t.length >= 2);
      filtered = filtered
        .map((p) => {
          const hay = normalizeVietnamese(
            `${p.name} ${p.categoryName} ${(p as any).vendor || p.vendorName || ''} ${p.description} ${p.weight || ''}`
          );
          let score = hay.includes(qNorm) ? 10 : 0;
          for (const t of qTokens) {
            if (hay.includes(t)) score += 3;
          }
          return { p, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.p);
    }

    if (sortBy === 'price_desc') {
      filtered.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'price_asc') {
      filtered.sort((a, b) => a.price - b.price);
    } else if (!query) {
      filtered.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    }

    const result = filtered.slice(0, limit);
    for (const p of result) {
      if (!acc.products.some((x) => x.id === p.id)) acc.products.push(p);
    }

    return {
      count: result.length,
      products: result.map((p) => ({
        id: p.id,
        name: p.name,
        categoryName: p.categoryName,
        price: p.price,
        originalPrice: p.originalPrice,
        weight: p.weight,
        shopName: (p as any).vendor || p.vendorName || 'MÃ¨o CÆ°ng Official',
        description: p.description,
        inStock: p.inStock,
      })),
    };
  }

  if (name === 'search_shops') {
    const query = typeof args.query === 'string' ? args.query.trim() : '';
    const allShops = await getCachedShops();
    let matched = allShops;
    if (query) {
      const qNorm = normalizeVietnamese(query);
      const qTokens = qNorm.split(' ').filter((t) => t.length >= 2);
      matched = allShops
        .map((s) => {
          const hay = normalizeVietnamese(`${s.name} ${s.handle} ${s.address || ''} ${s.description || ''}`);
          let score = hay.includes(qNorm) ? 10 : 0;
          for (const t of qTokens) {
            if (hay.includes(t)) score += 3;
          }
          return { s, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.s);
    }

    const result = matched.slice(0, 6);
    for (const s of result) {
      if (!acc.shops.some((x) => x.id === s.id)) acc.shops.push(s);
    }

    return {
      count: result.length,
      shops: result.map((s) => ({
        id: s.id,
        name: s.name,
        url: `/shop/${s.handle || s.id}`,
        address: s.address || 'TP.HCM',
        phone: s.phone || '',
        productCount: s.productCount,
        description: (s.description || '').slice(0, 160),
      })),
    };
  }

  if (name === 'search_guides') {
    const query = typeof args.query === 'string' ? args.query.trim() : '';
    const posts = await getCachedPosts();
    const qTokens = normalizeVietnamese(query)
      .split(' ')
      .filter((t) => t.length >= 2);

    const matched =
      qTokens.length === 0
        ? posts.slice(0, 3)
        : posts
            .map((post) => {
              const hay = normalizeVietnamese(
                `${post.title} ${post.category || ''} ${(post.content || '').replace(/<[^>]+>/g, ' ').slice(0, 600)}`
              );
              let score = 0;
              for (const t of qTokens) {
                if (hay.includes(t)) score += 3;
              }
              return { post, score };
            })
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 3)
            .map((x) => x.post);

    for (const post of matched) {
      if (!acc.posts.some((x) => x.slug === post.slug)) acc.posts.push(post);
    }

    return {
      count: matched.length,
      guides: matched.map((p) => ({
        title: p.title,
        slug: `/posts/${p.slug}`,
        category: p.category,
        excerpt: (p.content || '').replace(/<[^>]+>/g, ' ').slice(0, 220),
      })),
    };
  }

  return { error: `Unknown tool: ${name}` };
}

export function mapProductsToSuggestions(products: Product[]): ChatProductSuggestion[] {
  return products.slice(0, 3).map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    image: p.image,
    categoryName: p.categoryName,
    product: p,
  }));
}

export function mapPostsToSuggestions(posts: PostModel[]): ChatPostSuggestion[] {
  return posts.slice(0, 2).map((p) => ({
    slug: p.slug,
    title: p.title,
    category: p.category,
  }));
}

export function mapShopsToSuggestions(shops: ChatShopSuggestion[]): ChatShopSuggestion[] {
  return shops.slice(0, 4);
}
