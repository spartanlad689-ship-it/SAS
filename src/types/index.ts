export type ParlourZone =
  | 'Deep Freezer'
  | 'Scooping Cabinet'
  | 'Chiller'
  | 'Topping Bar'
  | 'Dry Store';

export type LegacyZone = 'Fridge' | 'Freezer' | 'Pantry' | 'Spice Rack' | 'Countertop';

export type Zone = ParlourZone | LegacyZone;

export type ViewMode = 'mobile' | 'desktop';

export type ItemStatus = 'active' | 'consumed' | 'discarded' | 'donated';

export type RestockFlag = 'ok' | 'need_more' | 'need_to_add';

export type AuditShift = 'morning' | 'evening';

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
  restockFlag?: RestockFlag;
  lowStockThreshold?: number;
  lastAuditedAt?: string; // ISO date string
  lastAuditShift?: AuditShift;
  notes?: string;
}

export interface BatchAuditEntry {
  itemId: string;
  name: string;
  category: string;
  zone: Zone;
  unit: string;
  expectedQty: number;
  actualQty: number;
  soldQty: number;
  addedQty: number;
  restockFlag: RestockFlag;
  opened: boolean;
}

export interface BatchAuditLog {
  id: string;
  shift: AuditShift;
  date: string; // YYYY-MM-DD
  completedAt: string; // ISO timestamp
  scopeLabel: string;
  checkedCount: number;
  totalUnitsSold: number;
  needMoreCount: number;
  needToAddCount: number;
  entries: BatchAuditEntry[];
}

export interface CategoryDef {
  id: string;
  name: string;
  icon: string;
  defaultShelfLifeDays: number; // Unopened
  openedShelfLifeDays: number; // After opening
  recommendedZone: Zone;
  group:
    | 'Scooping Tubs'
    | 'Novelties & Cones'
    | 'Dairy & Shakes'
    | 'Toppings & Syrups'
    | 'Dry & Cones'
    | 'Other';
}

export type AlertRecipientRole = 'owner' | 'manager' | 'distributor';

export interface AlertRecipient {
  id: string;
  role: AlertRecipientRole;
  name: string;
  phone: string;
  enabled: boolean;
  webhookUrl?: string;
}

export interface AutoTextLogEntry {
  id: string;
  sentAt: string;
  recipients: string[];
  channel: string;
  status: 'sent' | 'prompted' | 'failed';
  itemCount: number;
  summary: string;
  error?: string;
}

export interface AppSettings {
  id: string; // Singleton key e.g. 'current'
  currency: string;
  reminderDaysBefore: number;
  dateFormat: DateFormat;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  sampleDataSeeded: boolean;
  viewMode?: ViewMode;
  lowStockAlertsEnabled?: boolean;
  autoTextOnLowStock?: boolean;
  lowStockThreshold?: number;
  alertPhoneNumber?: string;
  alertWebhookUrl?: string;
  autoTextSmsApiKey?: string;
  alertRecipients?: AlertRecipient[];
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
