import Dexie, { Table } from 'dexie';
import { PantryItem, AppSettings } from '../types';

export class Scan2SaveDB extends Dexie {
  items!: Table<PantryItem, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('Scan2SaveDB');
    this.version(1).stores({
      items: 'id, category, zone, status, expiryDate, addedAt, barcode, opened, statusAt',
      settings: 'id',
    });
  }
}

export const db = new Scan2SaveDB();

// Initial default settings
export const DEFAULT_SETTINGS: AppSettings = {
  id: 'current',
  currency: '₹',
  reminderDaysBefore: 2,
  dateFormat: 'DD/MM/YYYY',
  soundEnabled: true,
  notificationsEnabled: false,
  sampleDataSeeded: false,
};

export async function getSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('current');
  if (existing) return existing;
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const updated: AppSettings = { ...current, ...partial };
  await db.settings.put(updated);
  return updated;
}
