import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  categories,
  coupons,
  products,
  serviceAreas,
  shopSettings,
} from '../db/schema.ts';
import {
  DEFAULT_SHOP_SETTINGS,
  SEED_AREAS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from '../lib/shop-data.ts';

let seedPromise: Promise<void> | null = null;
let seeded = false;

async function runSeed(): Promise<void> {
  try {
    // 1. Seed shop settings idempotently
    const settingsRows = Object.entries(DEFAULT_SHOP_SETTINGS).map(([key, value]) => ({ key, value }));
    if (settingsRows.length > 0) {
      await db
        .insert(shopSettings)
        .values(settingsRows)
        .onConflictDoNothing({ target: shopSettings.key });
    }

    // 2. Seed categories idempotently
    if (SEED_CATEGORIES.length > 0) {
      await db
        .insert(categories)
        .values(SEED_CATEGORIES)
        .onConflictDoNothing({ target: categories.slug });
    }

    const catRows = await db.select().from(categories);
    const catBySlug = new Map(catRows.map((c) => [c.slug, c.id]));

    // 3. Seed products only if products table is empty (preserve admin edits)
    const countRes = await db.select({ count: sql<number>`count(*)::int` }).from(products);
    if ((countRes[0]?.count ?? 0) === 0) {
      const productRows = SEED_PRODUCTS.flatMap((prod) => {
        const categoryId = catBySlug.get(prod.categorySlug);
        if (!categoryId) return [];
        return [
          {
            categoryId,
            name: prod.name,
            slug: prod.slug,
            description: prod.description,
            unit: prod.unit,
            pricePaise: prod.pricePaise,
            offerPercent: prod.offerPercent,
            featured: prod.featured,
            inStock: true,
            available: true,
            stock: null,
            cutKey: prod.cutKey,
            imageUrl: '',
            sortOrder: prod.sortOrder,
          },
        ];
      });
      if (productRows.length > 0) {
        await db
          .insert(products)
          .values(productRows)
          .onConflictDoNothing({ target: products.slug });
      }
    }

    // 4. Seed service areas idempotently
    if (SEED_AREAS.length > 0) {
      await db
        .insert(serviceAreas)
        .values(
          SEED_AREAS.map((area) => ({
            pincode: area.pincode,
            name: area.name,
            chargePaise: null,
            etaMinutes: area.etaMinutes,
            active: true,
          })),
        )
        .onConflictDoNothing({ target: serviceAreas.pincode });
    }

    // 5. Seed starter coupon idempotently
    if (SEED_COUPONS.length > 0) {
      await db
        .insert(coupons)
        .values(SEED_COUPONS)
        .onConflictDoNothing({ target: coupons.code });
    }

    // Ensure admin phone/whatsapp setting exists if blank
    const existingWa = await db
      .select()
      .from(shopSettings)
      .where(eq(shopSettings.key, 'whatsapp'));
    if (!existingWa[0]?.value) {
      await db
        .insert(shopSettings)
        .values({ key: 'whatsapp', value: DEFAULT_SHOP_SETTINGS.whatsapp })
        .onConflictDoUpdate({
          target: shopSettings.key,
          set: { value: DEFAULT_SHOP_SETTINGS.whatsapp },
        });
    }

    seeded = true;
  } catch (error) {
    console.error('Database seed failed:', error);
    throw new Error('Failed to initialize shop catalog.', { cause: error });
  }
}

export async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  if (!seedPromise) {
    seedPromise = runSeed().finally(() => {
      seedPromise = null;
    });
  }
  await seedPromise;
}
