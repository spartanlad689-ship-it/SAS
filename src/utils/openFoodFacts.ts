import { OpenFoodFactsProduct } from '../types';
import { FOOD_CATEGORIES } from '../db/categories';

/**
 * Maps OpenFoodFacts categories or keywords to the best Scan2Save pantry category.
 */
export function mapOffCategoryToPantryCategory(categoriesStr = '', productName = ''): string {
  const text = `${categoriesStr} ${productName}`.toLowerCase();

  if (text.includes('milk') || text.includes('lait') || text.includes('leche')) {
    if (text.includes('oat') || text.includes('almond') || text.includes('soy') || text.includes('plant')) {
      return 'plant_milk';
    }
    return 'milk';
  }
  if (text.includes('yogurt') || text.includes('yaourt') || text.includes('curd') || text.includes('dahi')) return 'yogurt';
  if (text.includes('egg') || text.includes('oeuf')) return 'eggs';
  if (text.includes('cheese') || text.includes('fromage') || text.includes('paneer')) {
    if (text.includes('mozzarella') || text.includes('paneer') || text.includes('brie') || text.includes('cream cheese')) {
      return 'cheese_soft';
    }
    return 'cheese_hard';
  }
  if (text.includes('bread') || text.includes('pain') || text.includes('toast') || text.includes('loaf')) return 'bread';
  if (text.includes('chicken') || text.includes('poultry') || text.includes('turkey')) return 'chicken_fresh';
  if (text.includes('beef') || text.includes('steak') || text.includes('pork') || text.includes('meat')) return 'beef_meat_fresh';
  if (text.includes('fish') || text.includes('salmon') || text.includes('tuna') || text.includes('shrimp') || text.includes('seafood')) return 'fish_seafood';
  if (text.includes('pasta') || text.includes('spaghetti') || text.includes('noodle') || text.includes('macaroni') || text.includes('rice')) return 'rice_pasta';
  if (text.includes('cereal') || text.includes('oat') || text.includes('granola') || text.includes('muesli')) return 'cereals_oats';
  if (text.includes('canned') || text.includes('beans') || text.includes('conserve')) return 'canned_goods';
  if (text.includes('lentil') || text.includes('dal') || text.includes('pulse')) return 'pulses_lentils';
  if (text.includes('tomato') || text.includes('tomate')) return 'tomatoes';
  if (text.includes('banana') || text.includes('banane')) return 'bananas';
  if (text.includes('apple') || text.includes('pomme')) return 'apples';
  if (text.includes('berry') || text.includes('strawberry') || text.includes('blueberry')) return 'berries';
  if (text.includes('spinach') || text.includes('salad') || text.includes('lettuce')) return 'leafy_greens';
  if (text.includes('juice') || text.includes('jus')) return 'fruit_juice';
  if (text.includes('sauce') || text.includes('ketchup') || text.includes('mayo') || text.includes('mustard')) return 'sauces_condiments';
  if (text.includes('oil') || text.includes('huile') || text.includes('ghee')) return 'cooking_oil';
  if (text.includes('jam') || text.includes('honey') || text.includes('confiture') || text.includes('miel')) return 'jam_honey';
  if (text.includes('spice') || text.includes('pepper') || text.includes('salt') || text.includes('curry')) return 'spices_herbs';
  if (text.includes('coffee') || text.includes('tea') || text.includes('cafe')) return 'coffee_tea';
  if (text.includes('biscuit') || text.includes('cookie') || text.includes('chip') || text.includes('cracker') || text.includes('snack')) return 'snacks_crackers';
  if (text.includes('ice cream') || text.includes('glace')) return 'ice_cream';
  if (text.includes('frozen') || text.includes('surgele')) return 'frozen_veggies';

  // Fallback to searching category names
  for (const cat of FOOD_CATEGORIES) {
    if (text.includes(cat.name.toLowerCase())) {
      return cat.id;
    }
  }

  return 'canned_goods';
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
      error: 'Device is offline. You can enter item details manually and the barcode will be saved.',
    };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000); // 6s timeout

    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanBarcode)}.json`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Scan2Save - Progressive Web App - Food Waste Tracker',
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
          name: name || 'Scanned Food Item',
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
    const message = err instanceof Error && err.name === 'AbortError'
      ? 'Product lookup timed out. You can fill in details manually.'
      : 'Network lookup failed or connection was interrupted.';

    return {
      success: false,
      error: message,
    };
  }
}
