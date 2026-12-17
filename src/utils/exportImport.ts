import { AppSettings, BatchAuditLog, ItemStatus, PantryItem, RestockFlag, Zone } from '../types';
import { db, DEFAULT_SETTINGS } from '../db/database';
import { getCategoryById } from '../db/categories';
import { calculateDaysRemaining } from './dateUtils';
import { buildXlsxBlob } from './xlsxBuilder';

export interface Scan2SaveBackup {
  app: 'Scan2Save';
  version: number;
  exportedAt: string;
  itemCount: number;
  items: PantryItem[];
  audits?: BatchAuditLog[];
  settings?: Partial<AppSettings>;
}

export type RestoreMode = 'merge' | 'replace';

export interface ParsedBackupResult {
  success: boolean;
  items: PantryItem[];
  audits?: BatchAuditLog[];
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

export function formatParlourStatusLabel(status: ItemStatus): string {
  switch (status) {
    case 'active':
      return 'In Stock';
    case 'consumed':
      return 'Sold';
    case 'discarded':
      return 'Spoiled';
    case 'donated':
      return 'Promo / Comp';
    default:
      return status;
  }
}

export function formatRestockLabel(flag?: RestockFlag): string {
  switch (flag) {
    case 'need_more':
      return 'Need More';
    case 'need_to_add':
      return 'Need to Add';
    default:
      return 'In Stock';
  }
}

export function exportItemsAsJson(
  items: PantryItem[],
  settings?: AppSettings,
  audits?: BatchAuditLog[]
): void {
  const backup: Scan2SaveBackup = {
    app: 'Scan2Save',
    version: 2,
    exportedAt: new Date().toISOString(),
    itemCount: items.length,
    items,
    ...(audits && audits.length > 0 ? { audits } : {}),
    ...(settings
      ? {
          settings: {
            currency: settings.currency,
            reminderDaysBefore: settings.reminderDaysBefore,
            dateFormat: settings.dateFormat,
            soundEnabled: settings.soundEnabled,
            notificationsEnabled: settings.notificationsEnabled,
            viewMode: settings.viewMode,
            lowStockAlertsEnabled: settings.lowStockAlertsEnabled,
            autoTextOnLowStock: settings.autoTextOnLowStock,
            lowStockThreshold: settings.lowStockThreshold,
            alertPhoneNumber: settings.alertPhoneNumber,
            alertWebhookUrl: settings.alertWebhookUrl,
            autoTextSmsApiKey: settings.autoTextSmsApiKey,
            alertRecipients: settings.alertRecipients,
          },
        }
      : {}),
  };

  const jsonStr = JSON.stringify(backup, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
  triggerFileDownload(blob, `amul-parlour-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

function buildIceCreamExportRows(items: PantryItem[]) {
  const headers = [
    'Name',
    'Brand',
    'Category',
    'Freezer / Zone',
    'Quantity',
    'Unit',
    'Value',
    'Status',
    'Restock Status',
    'Opened',
    'Expiry Date',
    'Days Left',
    'Barcode',
    'Last Shift Audit',
    'Notes',
    'Added At',
  ];

  const rows = items.map((item) => {
    const cat = getCategoryById(item.category);
    const daysLeft = calculateDaysRemaining(item.expiryDate);
    return [
      item.name,
      item.brand || 'Amul',
      cat.name,
      item.zone,
      item.quantity,
      item.unit,
      item.price ?? '',
      formatParlourStatusLabel(item.status),
      formatRestockLabel(item.restockFlag),
      item.opened ? 'Opened' : 'Sealed',
      item.expiryDate,
      daysLeft,
      item.barcode || '',
      item.lastAuditShift
        ? `${item.lastAuditShift.toUpperCase()} (${item.lastAuditedAt?.slice(0, 10) || ''})`
        : '',
      item.notes || '',
      item.addedAt.slice(0, 10),
    ];
  });

  return { headers, rows };
}

function toCsvString(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const escapeCsv = (val: unknown) => {
    if (val === undefined || val === null) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };
  return [headers.join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
}

export function exportItemsAsCsv(items: PantryItem[], filenamePrefix = 'amul-parlour-ice-creams'): void {
  const { headers, rows } = buildIceCreamExportRows(items);
  // Prepend UTF-8 BOM so Microsoft Excel properly renders currency symbols (₹)
  const csvContent = '\uFEFF' + toCsvString(headers, rows);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportRestockAsCsv(items: PantryItem[]): void {
  const restockItems = items.filter(
    (i) => i.restockFlag === 'need_more' || i.restockFlag === 'need_to_add' || i.quantity <= 0
  );
  const target = restockItems.length > 0 ? restockItems : items;
  const headers = [
    'Priority',
    'Ice Cream Name',
    'Brand',
    'Freezer / Zone',
    'Current Qty',
    'Unit',
    'Expiry Date',
    'Notes',
  ];
  const rows = target.map((item) => [
    formatRestockLabel(item.restockFlag),
    item.name,
    item.brand || 'Amul',
    item.zone,
    item.quantity,
    item.unit,
    item.expiryDate,
    item.notes || '',
  ]);
  const csvContent = '\uFEFF' + toCsvString(headers, rows);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `amul-restock-list-${new Date().toISOString().slice(0, 10)}.csv`);
}

export async function exportParlourAsExcel(
  items: PantryItem[],
  audits?: BatchAuditLog[]
): Promise<void> {
  const auditLogs = audits ?? (await db.audits.orderBy('completedAt').reverse().toArray());
  const { headers, rows } = buildIceCreamExportRows(items);

  const restockItems = items.filter(
    (i) => i.restockFlag === 'need_more' || i.restockFlag === 'need_to_add' || i.quantity <= 0
  );

  const restockHeaders = [
    'Action Needed',
    'Ice Cream Name',
    'Brand',
    'Freezer / Zone',
    'Current Qty',
    'Unit',
    'Status',
    'Expiry Date',
  ];
  const restockRows = restockItems.map((item) => [
    item.restockFlag === 'need_to_add' || item.quantity <= 0 ? 'Need to Add' : 'Need More',
    item.name,
    item.brand || 'Amul',
    item.zone,
    item.quantity,
    item.unit,
    formatParlourStatusLabel(item.status),
    item.expiryDate,
  ]);

  const auditHeaders = [
    'Date',
    'Shift',
    'Scope',
    'Checked Ice Creams',
    'Units Sold',
    'Need More',
    'Need to Add',
    'Completed At',
  ];
  const auditRows = auditLogs.map((a) => [
    a.date,
    a.shift === 'morning' ? 'Morning Check' : 'Evening Check',
    a.scopeLabel,
    a.checkedCount,
    a.totalUnitsSold,
    a.needMoreCount,
    a.needToAddCount,
    a.completedAt,
  ]);

  const blob = buildXlsxBlob([
    { name: 'Ice Creams', headers, rows },
    { name: 'Need More & Add', headers: restockHeaders, rows: restockRows },
    { name: 'Shift Audits', headers: auditHeaders, rows: auditRows },
  ]);

  triggerFileDownload(blob, `amul-parlour-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function copyItemsAsSpreadsheetTsv(items: PantryItem[]): Promise<boolean> {
  const { headers, rows } = buildIceCreamExportRows(items);
  const escapeTsv = (val: unknown) =>
    val === undefined || val === null ? '' : String(val).replace(/[\t\r\n]+/g, ' ');
  const tsv = [
    headers.join('\t'),
    ...rows.map((r) => r.map(escapeTsv).join('\t')),
  ].join('\n');

  try {
    await navigator.clipboard.writeText(tsv);
    return true;
  } catch {
    return false;
  }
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
    let rawAudits: unknown[] | undefined;
    let rawSettings: Partial<AppSettings> | undefined;
    let exportedAt: string | undefined;

    if (Array.isArray(parsed)) {
      rawItems = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.items)) {
        rawItems = obj.items;
        if (Array.isArray(obj.audits)) {
          rawAudits = obj.audits;
        }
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
        quantity: Number.isFinite(parsedQty) && parsedQty >= 0 ? parsedQty : 1,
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
        lowStockThreshold:
          typeof item.lowStockThreshold === 'number' &&
          Number.isFinite(item.lowStockThreshold) &&
          item.lowStockThreshold >= 0
            ? item.lowStockThreshold
            : undefined,
        lastAuditedAt: typeof item.lastAuditedAt === 'string' ? item.lastAuditedAt : undefined,
        lastAuditShift:
          item.lastAuditShift === 'morning' || item.lastAuditShift === 'evening'
            ? item.lastAuditShift
            : undefined,
        notes: typeof item.notes === 'string' && item.notes.trim() ? item.notes.trim() : undefined,
      });
    }

    const validAudits: BatchAuditLog[] = [];
    if (rawAudits) {
      for (const a of rawAudits) {
        if (!a || typeof a !== 'object') continue;
        const rec = a as Record<string, unknown>;
        if (typeof rec.id === 'string' && (rec.shift === 'morning' || rec.shift === 'evening')) {
          validAudits.push({
            id: rec.id,
            date: typeof rec.date === 'string' ? rec.date : new Date().toISOString().slice(0, 10),
            shift: rec.shift,
            completedAt:
              typeof rec.completedAt === 'string' ? rec.completedAt : new Date().toISOString(),
            scopeLabel: typeof rec.scopeLabel === 'string' ? rec.scopeLabel : 'All Parlour Ice Creams',
            checkedCount: Number(rec.checkedCount) || 0,
            totalUnitsSold: Number(rec.totalUnitsSold) || 0,
            needMoreCount: Number(rec.needMoreCount) || 0,
            needToAddCount: Number(rec.needToAddCount) || 0,
            entries: Array.isArray(rec.entries) ? (rec.entries as BatchAuditLog['entries']) : [],
          });
        }
      }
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
      ...(validAudits.length > 0 ? { audits: validAudits } : {}),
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

    await db.transaction('rw', db.items, db.audits, db.settings, async () => {
      if (mode === 'replace') {
        await db.items.clear();
        if (parsed.audits) {
          await db.audits.clear();
        }
      }
      if (parsed.items.length > 0) {
        await db.items.bulkPut(parsed.items);
      }
      if (parsed.audits && parsed.audits.length > 0) {
        await db.audits.bulkPut(parsed.audits);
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
          lowStockAlertsEnabled:
            typeof incoming.lowStockAlertsEnabled === 'boolean'
              ? incoming.lowStockAlertsEnabled
              : existing.lowStockAlertsEnabled,
          autoTextOnLowStock:
            typeof incoming.autoTextOnLowStock === 'boolean'
              ? incoming.autoTextOnLowStock
              : existing.autoTextOnLowStock,
          lowStockThreshold:
            typeof incoming.lowStockThreshold === 'number' && Number.isFinite(incoming.lowStockThreshold)
              ? incoming.lowStockThreshold
              : existing.lowStockThreshold,
          alertPhoneNumber:
            typeof incoming.alertPhoneNumber === 'string'
              ? incoming.alertPhoneNumber
              : existing.alertPhoneNumber,
          alertWebhookUrl:
            typeof incoming.alertWebhookUrl === 'string'
              ? incoming.alertWebhookUrl
              : existing.alertWebhookUrl,
          autoTextSmsApiKey:
            typeof incoming.autoTextSmsApiKey === 'string'
              ? incoming.autoTextSmsApiKey
              : existing.autoTextSmsApiKey,
          alertRecipients: Array.isArray(incoming.alertRecipients)
            ? incoming.alertRecipients
            : existing.alertRecipients,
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
