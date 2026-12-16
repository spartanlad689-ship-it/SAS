import { PantryItem } from '../types';
import { db } from '../db/database';

export function exportItemsAsJson(items: PantryItem[]): void {
  const jsonStr = JSON.stringify(items, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `scan2save-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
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
    escapeCsv(item.price || ''),
    escapeCsv(item.addedAt),
    escapeCsv(item.expiryDate),
    escapeCsv(item.opened),
    escapeCsv(item.status),
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `scan2save-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importItemsFromJson(jsonString: string): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    const parsed = JSON.parse(jsonString);
    if (!Array.isArray(parsed)) {
      return { success: false, count: 0, error: 'File content must be a JSON array of items.' };
    }

    const validItems: PantryItem[] = [];
    for (const item of parsed) {
      if (item && typeof item === 'object' && item.name && item.category && item.expiryDate) {
        validItems.push({
          id: item.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          name: String(item.name).trim(),
          brand: item.brand ? String(item.brand).trim() : undefined,
          barcode: item.barcode ? String(item.barcode).trim() : undefined,
          imageUrl: item.imageUrl ? String(item.imageUrl) : undefined,
          category: String(item.category),
          zone: item.zone || 'Pantry',
          quantity: Number(item.quantity) || 1,
          unit: item.unit ? String(item.unit) : 'pcs',
          price: item.price !== undefined ? Number(item.price) : undefined,
          addedAt: item.addedAt || new Date().toISOString(),
          expiryDate: String(item.expiryDate),
          opened: Boolean(item.opened),
          openedAt: item.openedAt,
          status: item.status || 'active',
          statusAt: item.statusAt,
          notes: item.notes,
        });
      }
    }

    if (validItems.length === 0) {
      return { success: false, count: 0, error: 'No valid items found in JSON file.' };
    }

    await db.items.bulkPut(validItems);
    return { success: true, count: validItems.length };
  } catch (err: unknown) {
    return {
      success: false,
      count: 0,
      error: err instanceof Error ? err.message : 'Invalid JSON file format.',
    };
  }
}
