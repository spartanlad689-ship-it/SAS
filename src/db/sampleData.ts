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
  'sample-amul-milk',
  'sample-amul-rajbhog',
  'sample-amul-cream',
  'sample-amul-mango',
  'sample-amul-waffle-cones',
  'sample-amul-belgian',
  'sample-amul-tricone',
  'sample-amul-kulfi',
  // Include legacy IDs for cleanup when clearing samples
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
      id: 'sample-amul-milk',
      name: 'Amul Gold Full Cream Milk (Shake Base)',
      brand: 'Amul',
      barcode: '8901262010053',
      category: 'amul_milk',
      zone: 'Chiller',
      quantity: 6,
      unit: 'L',
      price: 396,
      addedAt: now,
      expiryDate: formatIsoDate(1), // Urgent: tomorrow
      opened: false,
      status: 'active',
      notes: 'Use first for thick shakes & cold coffee counter orders',
    },
    {
      id: 'sample-amul-rajbhog',
      name: 'Amul Rajbhog 4L Scooping Tub',
      brand: 'Amul',
      category: 'amul_tub_kesar_pista',
      zone: 'Scooping Cabinet',
      quantity: 1,
      unit: 'tub',
      price: 780,
      addedAt: now,
      expiryDate: formatIsoDate(2), // Urgent: opened scooping tub
      originalExpiryDate: formatIsoDate(90),
      opened: true,
      openedAt: now,
      status: 'active',
      restockFlag: 'need_more',
      notes: 'Cabinet #1 — about 18 scoops left, push Royal Falooda special',
    },
    {
      id: 'sample-amul-cream',
      name: 'Amul Fresh Cream (250ml Packs)',
      brand: 'Amul',
      category: 'amul_cream',
      zone: 'Chiller',
      quantity: 4,
      unit: 'packs',
      price: 272,
      addedAt: now,
      expiryDate: formatIsoDate(3), // Soon: 3 days
      opened: true,
      openedAt: now,
      status: 'active',
      notes: 'For hot fudge & whipped cream sundae garnish',
    },
    {
      id: 'sample-amul-mango',
      name: 'Amul Alphonso Mango 4L Tub',
      brand: 'Amul',
      category: 'amul_tub_mango',
      zone: 'Scooping Cabinet',
      quantity: 1,
      unit: 'tub',
      price: 740,
      addedAt: now,
      expiryDate: formatIsoDate(5), // Soon: 5 days
      opened: true,
      openedAt: now,
      status: 'active',
      notes: 'Cabinet #2 — ideal for Mango Mastani',
    },
    {
      id: 'sample-amul-waffle-cones',
      name: 'Crispy Rolled Waffle Cones',
      brand: 'Parlour Bake',
      category: 'waffle_cones',
      zone: 'Dry Store',
      quantity: 45,
      unit: 'pcs',
      price: 360,
      addedAt: now,
      expiryDate: formatIsoDate(7), // Soon: 7 days
      opened: true,
      openedAt: now,
      status: 'active',
      notes: 'Keep airtight sleeve sealed after evening shift',
    },
    {
      id: 'sample-amul-belgian',
      name: 'Amul Belgian Dark Chocolate 4L Tub',
      brand: 'Amul',
      category: 'amul_tub_chocolate',
      zone: 'Deep Freezer',
      quantity: 3,
      unit: 'tubs',
      price: 2550,
      addedAt: now,
      expiryDate: formatIsoDate(60), // Fresh
      opened: false,
      status: 'active',
    },
    {
      id: 'sample-amul-tricone',
      name: 'Amul Tricone Butterscotch & Choco Box',
      brand: 'Amul',
      category: 'amul_cones',
      zone: 'Deep Freezer',
      quantity: 24,
      unit: 'pcs',
      price: 960,
      addedAt: now,
      expiryDate: formatIsoDate(95), // Fresh
      opened: false,
      status: 'active',
    },
    {
      id: 'sample-amul-kulfi',
      name: 'Amul Punjabi Kulfi Sticks',
      brand: 'Amul',
      category: 'amul_kulfi',
      zone: 'Deep Freezer',
      quantity: 20,
      unit: 'pcs',
      price: 500,
      addedAt: now,
      expiryDate: formatIsoDate(110), // Fresh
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
