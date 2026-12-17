import Dexie, { Table } from 'dexie';
import {
  PantryItem,
  AppSettings,
  ViewMode,
  BatchAuditLog,
  AlertRecipient,
  AutoTextLogEntry,
} from '../types';

export class Scan2SaveDB extends Dexie {
  items!: Table<PantryItem, string>;
  settings!: Table<AppSettings, string>;
  audits!: Table<BatchAuditLog, string>;
  alertLogs!: Table<AutoTextLogEntry, string>;

  constructor() {
    super('Scan2SaveDB');
    this.version(1).stores({
      items: 'id, category, zone, status, expiryDate, addedAt, barcode, opened, statusAt',
      settings: 'id',
    });
    this.version(2).stores({
      items: 'id, category, zone, status, expiryDate, addedAt, barcode, opened, statusAt, restockFlag',
      settings: 'id',
      audits: 'id, shift, date, completedAt',
    });
    this.version(3).stores({
      items: 'id, category, zone, status, expiryDate, addedAt, barcode, opened, statusAt, restockFlag',
      settings: 'id',
      audits: 'id, shift, date, completedAt',
      alertLogs: 'id, sentAt, status',
    });
  }
}

export const db = new Scan2SaveDB();

export function getDefaultViewMode(): ViewMode {
  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
    return 'desktop';
  }
  return 'mobile';
}

export const DEFAULT_ALERT_RECIPIENTS: AlertRecipient[] = [
  { id: 'owner', role: 'owner', name: 'Owner', phone: '', enabled: true },
  { id: 'manager', role: 'manager', name: 'Manager', phone: '', enabled: true },
];

// Initial default settings
export const DEFAULT_SETTINGS: AppSettings = {
  id: 'current',
  currency: '₹',
  reminderDaysBefore: 3,
  dateFormat: 'DD/MM/YYYY',
  soundEnabled: true,
  notificationsEnabled: false,
  sampleDataSeeded: false,
  viewMode: getDefaultViewMode(),
  lowStockAlertsEnabled: true,
  autoTextOnLowStock: true,
  lowStockThreshold: 1,
  alertPhoneNumber: '',
  alertWebhookUrl: '',
  autoTextSmsApiKey: '',
  alertRecipients: DEFAULT_ALERT_RECIPIENTS,
};

export async function getSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('current');
  if (existing) {
    const existingRecipients =
      Array.isArray(existing.alertRecipients) && existing.alertRecipients.length > 0
        ? existing.alertRecipients
        : [
            {
              id: 'owner',
              role: 'owner' as const,
              name: 'Owner',
              phone: existing.alertPhoneNumber || '',
              enabled: true,
            },
            {
              id: 'manager',
              role: 'manager' as const,
              name: 'Manager',
              phone: '',
              enabled: true,
            },
          ];

    return {
      ...DEFAULT_SETTINGS,
      ...existing,
      viewMode: existing.viewMode || getDefaultViewMode(),
      lowStockAlertsEnabled: existing.lowStockAlertsEnabled ?? true,
      autoTextOnLowStock: existing.autoTextOnLowStock ?? true,
      lowStockThreshold:
        typeof existing.lowStockThreshold === 'number' ? existing.lowStockThreshold : 1,
      alertPhoneNumber: existing.alertPhoneNumber ?? '',
      alertWebhookUrl: existing.alertWebhookUrl ?? '',
      autoTextSmsApiKey: existing.autoTextSmsApiKey ?? '',
      alertRecipients: existingRecipients,
    };
  }
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const updated: AppSettings = { ...current, ...partial };
  await db.settings.put(updated);
  return updated;
}
