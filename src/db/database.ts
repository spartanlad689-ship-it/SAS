import Dexie, { Table } from 'dexie';
import { PantryItem, AppSettings, ViewMode, BatchAuditLog } from '../types';

export class Scan2SaveDB extends Dexie {
  items!: Table<PantryItem, string>;
  settings!: Table<AppSettings, string>;
  audits!: Table<BatchAuditLog, string>;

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
  }
}

export const db = new Scan2SaveDB();

export function getDefaultViewMode(): ViewMode {
  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
    return 'desktop';
  }
  return 'mobile';
}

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
};

export async function getSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('current');
  if (existing) {
    return {
      ...DEFAULT_SETTINGS,
      ...existing,
      viewMode: existing.viewMode || getDefaultViewMode(),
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
