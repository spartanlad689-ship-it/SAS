import { AppSettings, ItemStatus, PantryItem, Zone } from '../types';
import { db, DEFAULT_SETTINGS } from '../db/database';

export interface Scan2SaveBackup {
  app: 'Scan2Save';
  version: number;
  exportedAt: string;
  itemCount: number;
  items: PantryItem[];
  settings?: Partial<AppSettings>;
}

export type RestoreMode = 'merge' | 'replace';

export interface ParsedBackupResult {
  success: boolean;
  items: PantryItem[];
  settings?: Partial<AppSettings>;
  skippedCount: number;
  exportedAt?: string;
  error?: string;
}

export interface ImportResult {
  success: boolean;
  count: number;
  skippedCount?: number;
  mode?: RestoreMode;
  settingsRestored?: boolean;
  error?: string;
}

const VALID_ZONES: Zone[] = [
  'Deep Freezer',
  'Scooping Cabinet',
  'Chiller',
  'Topping Bar',
  'Dry Store',
  'Fridge',
  'Freezer',
  'Pantry',
  'Spice Rack',
  'Countertop',
];
const VALID_STATUSES: ItemStatus[] = ['active', 'consumed', 'discarded', 'donated'];

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportItemsAsJson(items: PantryItem[], settings?: AppSettings): void {
  const backup: Scan2SaveBackup = {
    app: 'Scan2Save',
    version: 1,
    exportedAt: new Date().toISOString(),
    itemCount: items.length,
    items,
    ...(settings
      ? {
          settings: {
            currency: settings.currency,
            reminderDaysBefore: settings.reminderDaysBefore,
            dateFormat: settings.dateFormat,
            soundEnabled: settings.soundEnabled,
            notificationsEnabled: settings.notificationsEnabled,
            viewMode: settings.viewMode,
          },
        }
      : {}),
  };

  const jsonStr = JSON.stringify(backup, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
  triggerFileDownload(blob, `amul-parlour-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export function exportItemsAsCsv(items: PantryItem[]): void {
  const headers = [
    'id',
    'name',
    'brand',
    'barcode',
    'category',
    'zone',
    'quantity',
    'unit',
    'price',
    'addedAt',
    'expiryDate',
    'opened',
    'status',
  ];

  const escapeCsv = (val: unknown) => {
    if (val === undefined || val === null) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = items.map((item) => [
    escapeCsv(item.id),
    escapeCsv(item.name),
    escapeCsv(item.brand || ''),
    escapeCsv(item.barcode || ''),
    escapeCsv(item.category),
    escapeCsv(item.zone),
    escapeCsv(item.quantity),
    escapeCsv(item.unit),
    escapeCsv(item.price ?? ''),
    escapeCsv(item.addedAt),
    escapeCsv(item.expiryDate),
    escapeCsv(item.opened),
    escapeCsv(item.status),
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `amul-parlour-inventory-${new Date().toISOString().slice(0, 10)}.csv`);
}

function normalizeZone(raw: unknown): Zone {
  if (typeof raw === 'string' && VALID_ZONES.includes(raw as Zone)) {
    return raw as Zone;
  }
  return 'Deep Freezer';
}

function normalizeStatus(raw: unknown): ItemStatus {
  if (typeof raw === 'string' && VALID_STATUSES.includes(raw as ItemStatus)) {
    return raw as ItemStatus;
  }
  return 'active';
}

export function parseJsonBackup(jsonString: string): ParsedBackupResult {
  try {
    const parsed = JSON.parse(jsonString);

    let rawItems: unknown[] | null = null;
    let rawSettings: Partial<AppSettings> | undefined;
    let exportedAt: string | undefined;

    if (Array.isArray(parsed)) {
      rawItems = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.items)) {
        rawItems = obj.items;
        if (typeof obj.exportedAt === 'string') {
          exportedAt = obj.exportedAt;
        }
        if (obj.settings && typeof obj.settings === 'object' && !Array.isArray(obj.settings)) {
          rawSettings = obj.settings as Partial<AppSettings>;
        }
      }
    }

    if (!rawItems) {
      return {
        success: false,
        items: [],
        skippedCount: 0,
        error: 'Expected a Scan2Save backup object or a JSON array of ice cream records.',
      };
    }

    const validItems: PantryItem[] = [];
    let skippedCount = 0;

    for (const entry of rawItems) {
      if (!entry || typeof entry !== 'object') {
        skippedCount++;
        continue;
      }

      const item = entry as Record<string, unknown>;
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      const category = typeof item.category === 'string' ? item.category.trim() : '';
      const expiryDate = typeof item.expiryDate === 'string' ? item.expiryDate.trim() : '';

      if (!name || !category || !expiryDate) {
        skippedCount++;
        continue;
      }

      const parsedQty = Number(item.quantity);
      const parsedPrice =
        item.price !== undefined && item.price !== null && item.price !== ''
          ? Number(item.price)
          : undefined;

      validItems.push({
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim()
            : `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name,
        brand: typeof item.brand === 'string' && item.brand.trim() ? item.brand.trim() : undefined,
        barcode:
          typeof item.barcode === 'string' && item.barcode.trim() ? item.barcode.trim() : undefined,
        imageUrl:
          typeof item.imageUrl === 'string' && item.imageUrl.trim() ? item.imageUrl.trim() : undefined,
        category,
        zone: normalizeZone(item.zone),
        quantity: Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1,
        unit: typeof item.unit === 'string' && item.unit.trim() ? item.unit.trim() : 'pcs',
        price: parsedPrice !== undefined && Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : undefined,
        addedAt:
          typeof item.addedAt === 'string' && item.addedAt.trim()
            ? item.addedAt.trim()
            : new Date().toISOString(),
        expiryDate,
        originalExpiryDate:
          typeof item.originalExpiryDate === 'string' && item.originalExpiryDate.trim()
            ? item.originalExpiryDate.trim()
            : undefined,
        opened: Boolean(item.opened),
        openedAt: typeof item.openedAt === 'string' ? item.openedAt : undefined,
        status: normalizeStatus(item.status),
        statusAt: typeof item.statusAt === 'string' ? item.statusAt : undefined,
        restockFlag:
          item.restockFlag === 'need_more' || item.restockFlag === 'need_to_add'
            ? item.restockFlag
            : 'ok',
        lastAuditedAt: typeof item.lastAuditedAt === 'string' ? item.lastAuditedAt : undefined,
        lastAuditShift:
          item.lastAuditShift === 'morning' || item.lastAuditShift === 'evening'
            ? item.lastAuditShift
            : undefined,
        notes: typeof item.notes === 'string' && item.notes.trim() ? item.notes.trim() : undefined,
      });
    }

    if (validItems.length === 0 && rawItems.length > 0) {
      return {
        success: false,
        items: [],
        skippedCount,
        error: 'No valid ice cream records found in the selected JSON file.',
      };
    }

    return {
      success: true,
      items: validItems,
      settings: rawSettings,
      skippedCount,
      exportedAt,
    };
  } catch (err: unknown) {
    return {
      success: false,
      items: [],
      skippedCount: 0,
      error: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON file format.',
    };
  }
}

export async function applyBackupRestore(
  parsed: ParsedBackupResult,
  options: { mode?: RestoreMode; restoreSettings?: boolean } = {}
): Promise<ImportResult> {
  const mode: RestoreMode = options.mode ?? 'merge';
  const restoreSettings = options.restoreSettings ?? true;

  if (!parsed.success) {
    return { success: false, count: 0, error: parsed.error || 'Invalid backup.' };
  }

  try {
    let settingsRestored = false;

    await db.transaction('rw', db.items, db.settings, async () => {
      if (mode === 'replace') {
        await db.items.clear();
      }
      if (parsed.items.length > 0) {
        await db.items.bulkPut(parsed.items);
      }

      if (restoreSettings && parsed.settings) {
        const existing = (await db.settings.get('current')) || DEFAULT_SETTINGS;
        const incoming = parsed.settings;
        const nextSettings: AppSettings = {
          ...existing,
          currency: typeof incoming.currency === 'string' ? incoming.currency : existing.currency,
          reminderDaysBefore:
            typeof incoming.reminderDaysBefore === 'number' && Number.isFinite(incoming.reminderDaysBefore)
              ? incoming.reminderDaysBefore
              : existing.reminderDaysBefore,
          dateFormat:
            incoming.dateFormat === 'DD/MM/YYYY' ||
            incoming.dateFormat === 'MM/DD/YYYY' ||
            incoming.dateFormat === 'YYYY-MM-DD'
              ? incoming.dateFormat
              : existing.dateFormat,
          soundEnabled:
            typeof incoming.soundEnabled === 'boolean' ? incoming.soundEnabled : existing.soundEnabled,
          notificationsEnabled:
            typeof incoming.notificationsEnabled === 'boolean'
              ? incoming.notificationsEnabled
              : existing.notificationsEnabled,
          viewMode:
            incoming.viewMode === 'mobile' || incoming.viewMode === 'desktop'
              ? incoming.viewMode
              : existing.viewMode,
          sampleDataSeeded: mode === 'replace' ? false : existing.sampleDataSeeded,
        };
        await db.settings.put(nextSettings);
        settingsRestored = true;
      } else if (mode === 'replace') {
        const existing = (await db.settings.get('current')) || DEFAULT_SETTINGS;
        await db.settings.put({ ...existing, sampleDataSeeded: false });
      }
    });

    return {
      success: true,
      count: parsed.items.length,
      skippedCount: parsed.skippedCount,
      mode,
      settingsRestored,
    };
  } catch (err: unknown) {
    return {
      success: false,
      count: 0,
      error: err instanceof Error ? err.message : 'Failed to write backup to database.',
    };
  }
}

export async function importItemsFromJson(
  jsonString: string,
  options?: { mode?: RestoreMode; restoreSettings?: boolean }
): Promise<ImportResult> {
  const parsed = parseJsonBackup(jsonString);
  if (!parsed.success) {
    return { success: false, count: 0, error: parsed.error };
  }
  return applyBackupRestore(parsed, options);
}
