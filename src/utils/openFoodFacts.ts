import { OpenFoodFactsProduct } from '../types';
import { FOOD_CATEGORIES } from '../db/categories';

/**
 * Maps OpenFoodFacts categories or keywords to the best Amul Parlour stock category.
 */
export function mapOffCategoryToPantryCategory(categoriesStr = '', productName = ''): string {
  const text = `${categoriesStr} ${productName}`.toLowerCase();

  if (text.includes('kulfi')) return 'amul_kulfi';
  if (text.includes('tricone') || text.includes('cone')) return 'amul_cones';
  if (text.includes('chocobar') || text.includes('bar') || text.includes('stick') || text.includes('epic') || text.includes('frostik')) {
    return 'amul_sticks';
  }
  if (text.includes('cup') || text.includes('sundae')) return 'amul_cups';
  if (text.includes('rajbhog') || text.includes('kesar') || text.includes('pista')) return 'amul_tub_kesar_pista';
  if (text.includes('mango') || text.includes('alphonso') || text.includes('strawberry')) return 'amul_tub_mango';
  if (text.includes('butterscotch') || text.includes('caramel') || text.includes('nut')) return 'amul_tub_butterscotch';
  if (text.includes('chocolate') || text.includes('choco') || text.includes('belgian') || text.includes('brownie')) {
    if (text.includes('syrup') || text.includes('sauce') || text.includes('fudge')) return 'syrups_sauces';
    if (text.includes('chip')) return 'dry_toppings';
    return 'amul_tub_chocolate';
  }
  if (text.includes('vanilla') || text.includes('ice cream') || text.includes('glace') || text.includes('frozen dessert')) {
    return 'amul_tub_vanilla';
  }
  if (text.includes('kool') || text.includes('lassi') || text.includes('buttermilk') || text.includes('chaas') || text.includes('flavoured milk')) {
    return 'amul_kool';
  }
  if (text.includes('cream')) return 'amul_cream';
  if (text.includes('milk') || text.includes('taaza') || text.includes('gold') || text.includes('lait')) {
    return 'amul_milk';
  }
  if (text.includes('butter') || text.includes('paneer') || text.includes('cheese') || text.includes('mithai')) {
    return 'amul_dairy_extras';
  }
  if (text.includes('syrup') || text.includes('sauce') || text.includes('topping') || text.includes('honey')) {
    return 'syrups_sauces';
  }
  if (text.includes('wafer') || text.includes('waffle') || text.includes('biscuit')) return 'waffle_cones';

  for (const cat of FOOD_CATEGORIES) {
    if (text.includes(cat.name.toLowerCase())) {
      return cat.id;
    }
  }

  return 'amul_tub_vanilla';
}

export interface FetchBarcodeResult {
  success: boolean;
  product?: OpenFoodFactsProduct;
  error?: string;
  isOffline?: boolean;
}

/**
 * Queries Open Food Facts v2 API for barcode metadata.
 */
export async function lookupBarcodeOpenFoodFacts(barcode: string): Promise<FetchBarcodeResult> {
  const cleanBarcode = barcode.trim().replace(/\s+/g, '');
  if (!cleanBarcode) {
    return { success: false, error: 'Barcode is empty' };
  }

  if (!navigator.onLine) {
    return {
      success: false,
      isOffline: true,
      error: 'Device is offline. You can enter parlour item details manually and the barcode will be saved.',
    };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanBarcode)}.json`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Scan2Save Amul Parlour - Progressive Web App',
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        success: false,
        error: `Product server returned ${response.status}`,
      };
    }

    const data = await response.json();

    if (data.status === 1 && data.product) {
      const p = data.product;
      const name = p.product_name || p.product_name_en || p.generic_name || '';
      const brand = p.brands || p.brand_owner || '';
      const imageUrl = p.image_front_url || p.image_url || p.image_small_url || '';
      const rawCategories = p.categories || '';
      const category = mapOffCategoryToPantryCategory(rawCategories, name);
      const quantity = p.quantity || '';

      return {
        success: true,
        product: {
          barcode: cleanBarcode,
          name: name || 'Scanned Parlour Item',
          brand,
          imageUrl,
          category,
          quantity,
        },
      };
    } else {
      return {
        success: false,
        error: 'Product not found in Open Food Facts database. Please fill details manually.',
      };
    }
  } catch (err: unknown) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Product lookup timed out. You can fill in details manually.'
        : 'Network lookup failed or connection was interrupted.';

    return {
      success: false,
      error: message,
    };
  }
}
