import { CategoryDef, ParlourZone } from '../types';

export const PARLOUR_ZONES: ParlourZone[] = [
  'Deep Freezer',
  'Scooping Cabinet',
  'Chiller',
  'Topping Bar',
  'Dry Store',
];

export const FOOD_CATEGORIES: CategoryDef[] = [
  // Scooping Tubs (Bulk 1L / 2L / 4L / 5L)
  {
    id: 'amul_tub_vanilla',
    name: 'Amul Vanilla / Classic Tubs',
    icon: '🍨',
    defaultShelfLifeDays: 180,
    openedShelfLifeDays: 14,
    recommendedZone: 'Deep Freezer',
    group: 'Scooping Tubs',
  },
  {
    id: 'amul_tub_chocolate',
    name: 'Amul Belgian / Choco Tubs',
    icon: '🍫',
    defaultShelfLifeDays: 180,
    openedShelfLifeDays: 14,
    recommendedZone: 'Scooping Cabinet',
    group: 'Scooping Tubs',
  },
  {
    id: 'amul_tub_kesar_pista',
    name: 'Rajbhog / Kesar Pista Tubs',
    icon: '🍧',
    defaultShelfLifeDays: 180,
    openedShelfLifeDays: 10,
    recommendedZone: 'Scooping Cabinet',
    group: 'Scooping Tubs',
  },
  {
    id: 'amul_tub_mango',
    name: 'Alphonso Mango / Fruit Tubs',
    icon: '🥭',
    defaultShelfLifeDays: 150,
    openedShelfLifeDays: 10,
    recommendedZone: 'Scooping Cabinet',
    group: 'Scooping Tubs',
  },
  {
    id: 'amul_tub_butterscotch',
    name: 'Butterscotch / Nutty Tubs',
    icon: '🍮',
    defaultShelfLifeDays: 180,
    openedShelfLifeDays: 12,
    recommendedZone: 'Scooping Cabinet',
    group: 'Scooping Tubs',
  },

  // Novelties & Impulse
  {
    id: 'amul_cones',
    name: 'Tricone & Waffle Cones (Frozen)',
    icon: '🍦',
    defaultShelfLifeDays: 180,
    openedShelfLifeDays: 30,
    recommendedZone: 'Deep Freezer',
    group: 'Novelties & Cones',
  },
  {
    id: 'amul_sticks',
    name: 'Chocobar / Epic / Frostik Bars',
    icon: '🍡',
    defaultShelfLifeDays: 180,
    openedShelfLifeDays: 30,
    recommendedZone: 'Deep Freezer',
    group: 'Novelties & Cones',
  },
  {
    id: 'amul_kulfi',
    name: 'Punjabi / Rajwadi Kulfi',
    icon: '🍢',
    defaultShelfLifeDays: 150,
    openedShelfLifeDays: 21,
    recommendedZone: 'Deep Freezer',
    group: 'Novelties & Cones',
  },
  {
    id: 'amul_cups',
    name: 'Amul Sundae & Mini Cups',
    icon: '🧁',
    defaultShelfLifeDays: 180,
    openedShelfLifeDays: 30,
    recommendedZone: 'Deep Freezer',
    group: 'Novelties & Cones',
  },
  {
    id: 'amul_family_packs',
    name: 'Take-Home Bricks & Combo Packs',
    icon: '🧊',
    defaultShelfLifeDays: 180,
    openedShelfLifeDays: 14,
    recommendedZone: 'Deep Freezer',
    group: 'Novelties & Cones',
  },

  // Dairy & Shakes
  {
    id: 'amul_milk',
    name: 'Amul Gold / Taaza Milk',
    icon: '🥛',
    defaultShelfLifeDays: 4,
    openedShelfLifeDays: 2,
    recommendedZone: 'Chiller',
    group: 'Dairy & Shakes',
  },
  {
    id: 'amul_cream',
    name: 'Amul Fresh Cream',
    icon: '🍶',
    defaultShelfLifeDays: 90,
    openedShelfLifeDays: 4,
    recommendedZone: 'Chiller',
    group: 'Dairy & Shakes',
  },
  {
    id: 'amul_kool',
    name: 'Amul Kool / Lassi / Buttermilk',
    icon: '🥤',
    defaultShelfLifeDays: 120,
    openedShelfLifeDays: 2,
    recommendedZone: 'Chiller',
    group: 'Dairy & Shakes',
  },
  {
    id: 'amul_dairy_extras',
    name: 'Amul Butter / Mithai Mate / Paneer',
    icon: '🧈',
    defaultShelfLifeDays: 60,
    openedShelfLifeDays: 7,
    recommendedZone: 'Chiller',
    group: 'Dairy & Shakes',
  },

  // Toppings & Syrups
  {
    id: 'syrups_sauces',
    name: 'Chocolate / Caramel / Berry Syrups',
    icon: '🍯',
    defaultShelfLifeDays: 240,
    openedShelfLifeDays: 45,
    recommendedZone: 'Topping Bar',
    group: 'Toppings & Syrups',
  },
  {
    id: 'dry_toppings',
    name: 'Choco Chips, Nuts & Sprinkles',
    icon: '🥜',
    defaultShelfLifeDays: 120,
    openedShelfLifeDays: 30,
    recommendedZone: 'Topping Bar',
    group: 'Toppings & Syrups',
  },
  {
    id: 'fresh_fruits',
    name: 'Fresh Sundae Fruits (Mango / Berry)',
    icon: '🍓',
    defaultShelfLifeDays: 4,
    openedShelfLifeDays: 2,
    recommendedZone: 'Chiller',
    group: 'Toppings & Syrups',
  },

  // Dry & Cones
  {
    id: 'waffle_cones',
    name: 'Crispy Waffle Cones & Bowls',
    icon: '🥐',
    defaultShelfLifeDays: 60,
    openedShelfLifeDays: 10,
    recommendedZone: 'Dry Store',
    group: 'Dry & Cones',
  },
  {
    id: 'brownies_cakes',
    name: 'Sizzling Brownies & Dessert Bases',
    icon: '🍰',
    defaultShelfLifeDays: 14,
    openedShelfLifeDays: 4,
    recommendedZone: 'Chiller',
    group: 'Dry & Cones',
  },
];

// Legacy household categories mapped so existing stored items continue resolving cleanly
const LEGACY_CATEGORIES: CategoryDef[] = [
  { id: 'milk', name: 'Fresh Milk', icon: '🥛', defaultShelfLifeDays: 4, openedShelfLifeDays: 2, recommendedZone: 'Chiller', group: 'Dairy & Shakes' },
  { id: 'cream', name: 'Fresh Cream', icon: '🍶', defaultShelfLifeDays: 10, openedShelfLifeDays: 4, recommendedZone: 'Chiller', group: 'Dairy & Shakes' },
  { id: 'yogurt', name: 'Curd & Lassi', icon: '🥣', defaultShelfLifeDays: 14, openedShelfLifeDays: 5, recommendedZone: 'Chiller', group: 'Dairy & Shakes' },
  { id: 'butter', name: 'Butter & Ghee', icon: '🧈', defaultShelfLifeDays: 60, openedShelfLifeDays: 30, recommendedZone: 'Chiller', group: 'Dairy & Shakes' },
  { id: 'cheese_hard', name: 'Cheese Block', icon: '🧀', defaultShelfLifeDays: 45, openedShelfLifeDays: 21, recommendedZone: 'Chiller', group: 'Dairy & Shakes' },
  { id: 'cheese_soft', name: 'Paneer / Soft Cheese', icon: '🧀', defaultShelfLifeDays: 10, openedShelfLifeDays: 4, recommendedZone: 'Chiller', group: 'Dairy & Shakes' },
  { id: 'ice_cream', name: 'Ice Cream & Frozen Desserts', icon: '🍨', defaultShelfLifeDays: 90, openedShelfLifeDays: 14, recommendedZone: 'Deep Freezer', group: 'Scooping Tubs' },
  { id: 'berries', name: 'Berries', icon: '🍓', defaultShelfLifeDays: 4, openedShelfLifeDays: 2, recommendedZone: 'Chiller', group: 'Toppings & Syrups' },
  { id: 'bananas', name: 'Bananas', icon: '🍌', defaultShelfLifeDays: 5, openedShelfLifeDays: 2, recommendedZone: 'Topping Bar', group: 'Toppings & Syrups' },
  { id: 'nuts_seeds', name: 'Nuts & Toppings', icon: '🥜', defaultShelfLifeDays: 90, openedShelfLifeDays: 30, recommendedZone: 'Topping Bar', group: 'Toppings & Syrups' },
  { id: 'jam_honey', name: 'Syrups, Jam & Honey', icon: '🍯', defaultShelfLifeDays: 240, openedShelfLifeDays: 45, recommendedZone: 'Topping Bar', group: 'Toppings & Syrups' },
];

export const CATEGORY_MAP = new Map<string, CategoryDef>(
  [...LEGACY_CATEGORIES, ...FOOD_CATEGORIES].map((c) => [c.id, c])
);

export function getCategoryById(id: string): CategoryDef {
  return (
    CATEGORY_MAP.get(id) || {
      id: 'other',
      name: 'Parlour Stock Item',
      icon: '🍨',
      defaultShelfLifeDays: 30,
      openedShelfLifeDays: 7,
      recommendedZone: 'Deep Freezer',
      group: 'Other',
    }
  );
}

export const COMMON_QUICK_PICKS = [
  { id: 'amul_tub_vanilla', name: 'Amul Vanilla Royale 4L', icon: '🍨', category: 'amul_tub_vanilla', zone: 'Scooping Cabinet' as const, qty: 1, unit: 'tub' },
  { id: 'amul_tub_chocolate', name: 'Amul Belgian Choco 4L', icon: '🍫', category: 'amul_tub_chocolate', zone: 'Scooping Cabinet' as const, qty: 1, unit: 'tub' },
  { id: 'amul_tub_kesar_pista', name: 'Amul Rajbhog 4L Tub', icon: '🍧', category: 'amul_tub_kesar_pista', zone: 'Scooping Cabinet' as const, qty: 1, unit: 'tub' },
  { id: 'amul_tub_mango', name: 'Amul Alphonso Mango 4L', icon: '🥭', category: 'amul_tub_mango', zone: 'Scooping Cabinet' as const, qty: 1, unit: 'tub' },
  { id: 'amul_tub_butterscotch', name: 'Amul Butterscotch Gold', icon: '🍮', category: 'amul_tub_butterscotch', zone: 'Deep Freezer' as const, qty: 2, unit: 'tub' },
  { id: 'amul_cones', name: 'Amul Tricone Choco Box', icon: '🍦', category: 'amul_cones', zone: 'Deep Freezer' as const, qty: 20, unit: 'pcs' },
  { id: 'amul_sticks', name: 'Amul Epic / Chocobar Box', icon: '🍡', category: 'amul_sticks', zone: 'Deep Freezer' as const, qty: 24, unit: 'pcs' },
  { id: 'amul_kulfi', name: 'Amul Punjabi Kulfi Pack', icon: '🍢', category: 'amul_kulfi', zone: 'Deep Freezer' as const, qty: 15, unit: 'pcs' },
  { id: 'amul_cups', name: 'Amul 100ml Sundae Cups', icon: '🧁', category: 'amul_cups', zone: 'Deep Freezer' as const, qty: 24, unit: 'cups' },
  { id: 'amul_family_packs', name: 'Amul Gold 750ml Bricks', icon: '🧊', category: 'amul_family_packs', zone: 'Deep Freezer' as const, qty: 8, unit: 'packs' },
  { id: 'amul_milk', name: 'Amul Gold Milk 1L', icon: '🥛', category: 'amul_milk', zone: 'Chiller' as const, qty: 6, unit: 'L' },
  { id: 'amul_cream', name: 'Amul Fresh Cream 250ml', icon: '🍶', category: 'amul_cream', zone: 'Chiller' as const, qty: 4, unit: 'packs' },
  { id: 'amul_kool', name: 'Amul Kool Badam / Rose', icon: '🥤', category: 'amul_kool', zone: 'Chiller' as const, qty: 12, unit: 'bottles' },
  { id: 'waffle_cones', name: 'Crispy Waffle Cones', icon: '🥐', category: 'waffle_cones', zone: 'Dry Store' as const, qty: 50, unit: 'pcs' },
  { id: 'syrups_sauces', name: 'Hot Fudge Choco Sauce', icon: '🍯', category: 'syrups_sauces', zone: 'Topping Bar' as const, qty: 2, unit: 'bottles' },
  { id: 'dry_toppings', name: 'Choco Chips & Roasted Nuts', icon: '🥜', category: 'dry_toppings', zone: 'Topping Bar' as const, qty: 500, unit: 'g' },
];
