import { PantryItem } from '../types';
import { db, getSettings, updateSettings } from './database';

function formatIsoDate(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const SAMPLE_ITEM_IDS = [
  'sample-milk',
  'sample-chicken',
  'sample-yogurt',
  'sample-bread',
  'sample-eggs',
  'sample-apples',
  'sample-cheese',
  'sample-rice',
];

export function getSampleItems(): PantryItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'sample-milk',
      name: 'Organic Whole Milk',
      brand: 'Amul / Farm Fresh',
      barcode: '8901262010053',
      imageUrl: 'https://images.openfoodfacts.org/images/products/890/126/201/0053/front_en.11.400.jpg',
      category: 'milk',
      zone: 'Fridge',
      quantity: 1,
      unit: 'L',
      price: 68,
      addedAt: now,
      expiryDate: formatIsoDate(1), // Urgent: tomorrow
      opened: false,
      status: 'active',
    },
    {
      id: 'sample-chicken',
      name: 'Fresh Chicken Breast',
      brand: 'Butcher Select',
      category: 'chicken_fresh',
      zone: 'Fridge',
      quantity: 500,
      unit: 'g',
      price: 180,
      addedAt: now,
      expiryDate: formatIsoDate(2), // Urgent: 2 days (under 48h)
      opened: false,
      status: 'active',
    },
    {
      id: 'sample-yogurt',
      name: 'Greek Yogurt (Plain)',
      brand: 'Epigamia',
      barcode: '8906070430018',
      category: 'yogurt',
      zone: 'Fridge',
      quantity: 400,
      unit: 'g',
      price: 90,
      addedAt: now,
      expiryDate: formatIsoDate(4), // Soon: 4 days
      opened: false,
      status: 'active',
    },
    {
      id: 'sample-bread',
      name: 'Whole Wheat Sliced Bread',
      brand: 'Harvest Gold',
      category: 'bread',
      zone: 'Countertop',
      quantity: 1,
      unit: 'loaf',
      price: 45,
      addedAt: now,
      expiryDate: formatIsoDate(5), // Soon: 5 days
      opened: false,
      status: 'active',
    },
    {
      id: 'sample-eggs',
      name: 'Free-Range Brown Eggs',
      brand: 'Eggoz',
      category: 'eggs',
      zone: 'Fridge',
      quantity: 6,
      unit: 'pcs',
      price: 75,
      addedAt: now,
      expiryDate: formatIsoDate(14), // Fresh: 14 days
      opened: false,
      status: 'active',
    },
    {
      id: 'sample-apples',
      name: 'Crisp Royal Gala Apples',
      brand: 'Kinnaur Orchards',
      category: 'apples',
      zone: 'Fridge',
      quantity: 4,
      unit: 'pcs',
      price: 120,
      addedAt: now,
      expiryDate: formatIsoDate(18), // Fresh: 18 days
      opened: false,
      status: 'active',
    },
    {
      id: 'sample-cheese',
      name: 'Cheddar Cheese Block',
      brand: 'Britannia',
      category: 'cheese_hard',
      zone: 'Fridge',
      quantity: 200,
      unit: 'g',
      price: 140,
      addedAt: now,
      expiryDate: formatIsoDate(35), // Fresh: 35 days
      opened: false,
      status: 'active',
    },
    {
      id: 'sample-rice',
      name: 'Royal Basmati Rice',
      brand: 'India Gate',
      category: 'rice_pasta',
      zone: 'Pantry',
      quantity: 2,
      unit: 'kg',
      price: 250,
      addedAt: now,
      expiryDate: formatIsoDate(180), // Fresh: 180 days
      opened: false,
      status: 'active',
    },
  ];
}

export async function checkAndSeedInitialData(): Promise<boolean> {
  const count = await db.items.count();
  const settings = await getSettings();

  if (count === 0 && !settings.sampleDataSeeded) {
    const samples = getSampleItems();
    await db.items.bulkPut(samples);
    await updateSettings({ sampleDataSeeded: true });
    return true;
  }
  return false;
}

export async function clearSampleData(): Promise<void> {
  await db.items.bulkDelete(SAMPLE_ITEM_IDS);
  await updateSettings({ sampleDataSeeded: false });
}

export async function reSeedSampleData(): Promise<void> {
  const samples = getSampleItems();
  await db.items.bulkPut(samples);
  await updateSettings({ sampleDataSeeded: true });
}
