export type Zone = 'Fridge' | 'Freezer' | 'Pantry' | 'Spice Rack' | 'Countertop';

export type ItemStatus = 'active' | 'consumed' | 'discarded' | 'donated';

export type DateFormat = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';

export interface PantryItem {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  imageUrl?: string;
  category: string;
  zone: Zone;
  quantity: number;
  unit: string;
  price?: number;
  addedAt: string; // ISO date string
  expiryDate: string; // YYYY-MM-DD
  originalExpiryDate?: string; // Stored if opened recalculates expiry
  opened: boolean;
  openedAt?: string; // ISO date string
  status: ItemStatus;
  statusAt?: string; // ISO date string
  notes?: string;
}

export interface CategoryDef {
  id: string;
  name: string;
  icon: string;
  defaultShelfLifeDays: number; // Unopened
  openedShelfLifeDays: number; // After opening
  recommendedZone: Zone;
  group: 'Dairy & Eggs' | 'Produce' | 'Meat & Seafood' | 'Bakery' | 'Pantry & Dry' | 'Frozen' | 'Beverages' | 'Condiments & Spices' | 'Prepared & Leftovers';
}

export interface AppSettings {
  id: string; // Singleton key e.g. 'current'
  currency: string;
  reminderDaysBefore: number;
  dateFormat: DateFormat;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  sampleDataSeeded: boolean;
}

export type UrgencyLevel = 'urgent' | 'soon' | 'fresh';

export interface ExpiryStatus {
  daysRemaining: number;
  urgency: UrgencyLevel;
  label: string;
  colorClass: {
    bg: string;
    text: string;
    border: string;
    badge: string;
    ring: string;
    progress: string;
  };
}

export interface OpenFoodFactsProduct {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string;
  category: string;
  quantity?: string;
}

export interface RecipeSuggestion {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium';
  timeMinutes: number;
  imageEmoji: string;
  description: string;
  tags: string[];
  matchedCategories: string[];
  ingredients: {
    name: string;
    category: string;
    amount: string;
    optional?: boolean;
  }[];
  instructions: string[];
}
