import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { buildConfig } from 'payload';

export default buildConfig({
  admin: {
    user: 'users',
  },
  collections: [
    {
      slug: 'users',
      auth: true,
      fields: [],
    },
    {
      slug: 'products',
      labels: {
        singular: 'Sáº£n pháº©m MÃ¨o',
        plural: 'Danh sÃ¡ch Sáº£n pháº©m MÃ¨o',
      },
      admin: {
        useAsTitle: 'name',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          label: 'TÃªn sáº£n pháº©m',
          required: true,
        },
        {
          name: 'price',
          type: 'number',
          label: 'GiÃ¡ bÃ¡n (VNÄ)',
          required: true,
        },
        {
          name: 'category',
          type: 'select',
          label: 'Danh má»¥c',
          options: [
            { label: 'Thá»©c Äƒn háº¡t', value: 'thuc-an-hat' },
            { label: 'Pate cho mÃ¨o', value: 'pate-cho-meo' },
            { label: 'CÃ¡t vá»‡ sinh', value: 'cat-ve-sinh' },
            { label: 'Phá»¥ kiá»‡n & Äá»“ chÆ¡i', value: 'phu-kien' },
          ],
          required: true,
        },
        {
          name: 'image',
          type: 'text',
          label: 'URL HÃ¬nh áº£nh',
        },
        {
          name: 'weight',
          type: 'text',
          label: 'Quy cÃ¡ch / Trá»ng lÆ°á»£ng',
        },
        {
          name: 'inStock',
          type: 'checkbox',
          label: 'CÃ²n hÃ ng',
          defaultValue: true,
        },
      ],
    },
    {
      slug: 'posts',
      labels: {
        singular: 'BÃ i viáº¿t Cáº©m nang',
        plural: 'Cáº©m nang ChÄƒm sÃ³c MÃ¨o',
      },
      admin: {
        useAsTitle: 'title',
      },
      fields: [
        {
          name: 'title',
          type: 'text',
          label: 'TiÃªu Ä‘á» bÃ i viáº¿t',
          required: true,
        },
        {
          name: 'slug',
          type: 'text',
          label: 'ÄÆ°á»ng dáº«n (Slug)',
          required: true,
        },
        {
          name: 'category',
          type: 'text',
          label: 'ChuyÃªn má»¥c',
        },
        {
          name: 'summary',
          type: 'textarea',
          label: 'TÃ³m táº¯t bÃ i viáº¿t',
        },
      ],
    },
  ],
  editor: lexicalEditor({}),
  secret: process.env.PAYLOAD_SECRET || 'meocung_payload_secret_key_2026_super_secure',
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || 'postgresql://neondb_owner:npg_Zyjm5sbC0cSk@ep-misty-wildflower-beq8g0v3-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
    },
  }),
});
