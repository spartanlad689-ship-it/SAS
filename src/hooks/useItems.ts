import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import {
  PantryItem,
  RestockFlag,
  AuditShift,
  BatchAuditEntry,
  BatchAuditLog,
} from '../types';
import { getCategoryById } from '../db/categories';
import { calculateOpenedExpiry, calculateDaysRemaining, getTodayIso } from '../utils/dateUtils';
import { playSuccessChime } from '../utils/sound';

export interface UndoableAction {
  id: string;
  type: 'consumed' | 'discarded' | 'donated' | 'deleted' | 'extended';
  message: string;
  previousItem: PantryItem;
}

export function useItems() {
  const [lastUndoAction, setLastUndoAction] = useState<UndoableAction | null>(null);

  // Live query for active ice creams
  const activeItems = useLiveQuery(
    async () => {
      try {
        const items = await db.items.where('status').equals('active').toArray();
        // Sort primarily by days remaining ascending (most urgent first)
        return items.sort((a, b) => {
          const daysA = calculateDaysRemaining(a.expiryDate);
          const daysB = calculateDaysRemaining(b.expiryDate);
          return daysA - daysB;
        });
      } catch (err) {
        console.warn('activeItems query error:', err);
        return [];
      }
    },
    [],
    []
  );

  // Live query for all ice creams (needed for savings/turnover analysis)
  const allItems = useLiveQuery(
    async () => {
      try {
        return await db.items.toArray();
      } catch (err) {
        console.warn('allItems query error:', err);
        return [];
      }
    },
    [],
    []
  );

  // Live query for recent Morning/Evening batch audits
  const recentAudits = useLiveQuery(
    async () => {
      try {
        return await db.audits.orderBy('completedAt').reverse().limit(15).toArray();
      } catch (err) {
        console.warn('recentAudits query error:', err);
        return [];
      }
    },
    [],
    []
  );

  // Helper counts: Urgent (<= 2 days), Soon (3-7 days), Fresh (> 7 days)
  const urgentCount = (activeItems || []).filter((i) => calculateDaysRemaining(i.expiryDate) <= 2).length;
  const soonCount = (activeItems || []).filter((i) => {
    const d = calculateDaysRemaining(i.expiryDate);
    return d > 2 && d <= 7;
  }).length;
  const freshCount = (activeItems || []).filter((i) => calculateDaysRemaining(i.expiryDate) > 7).length;

  // Add Ice Cream Batch
  const addItem = async (
    itemData: Omit<PantryItem, 'id' | 'addedAt' | 'status'> & { id?: string; addedAt?: string }
  ): Promise<string> => {
    const id = itemData.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newItem: PantryItem = {
      ...itemData,
      id,
      addedAt: itemData.addedAt || new Date().toISOString(),
      status: 'active',
      opened: itemData.opened || false,
      restockFlag: itemData.restockFlag || 'ok',
    };
    await db.items.put(newItem);
    return id;
  };

  // Update Ice Cream Batch
  const updateItem = async (id: string, updates: Partial<PantryItem>): Promise<void> => {
    await db.items.update(id, updates);
  };

  // Set Restock Flag ('ok' | 'need_more' | 'need_to_add')
  const setRestockFlag = async (id: string, restockFlag: RestockFlag): Promise<void> => {
    await db.items.update(id, { restockFlag });
  };

  // Action: Sold
  const markConsumed = async (id: string): Promise<void> => {
    const item = await db.items.get(id);
    if (!item) return;

    setLastUndoAction({
      id,
      type: 'consumed',
      message: `Marked "${item.name}" as sold`,
      previousItem: { ...item },
    });

    await db.items.update(id, {
      status: 'consumed',
      statusAt: new Date().toISOString(),
    });

    playSuccessChime();
  };

  // Action: Spoiled / Discarded (with optional price update)
  const markDiscarded = async (id: string, price?: number): Promise<void> => {
    const item = await db.items.get(id);
    if (!item) return;

    setLastUndoAction({
      id,
      type: 'discarded',
      message: `Marked "${item.name}" as spoiled`,
      previousItem: { ...item },
    });

    await db.items.update(id, {
      status: 'discarded',
      statusAt: new Date().toISOString(),
      price: price !== undefined ? price : item.price,
    });
  };

  // Action: Promo / Complimentary
  const markDonated = async (id: string): Promise<void> => {
    const item = await db.items.get(id);
    if (!item) return;

    setLastUndoAction({
      id,
      type: 'donated',
      message: `Marked "${item.name}" as promo / comp`,
      previousItem: { ...item },
    });

    await db.items.update(id, {
      status: 'donated',
      statusAt: new Date().toISOString(),
    });
  };

  // Action: Extend Date
  const extendExpiryDate = async (id: string, newDateStr: string): Promise<void> => {
    const item = await db.items.get(id);
    if (!item) return;

    setLastUndoAction({
      id,
      type: 'extended',
      message: `Extended expiry for "${item.name}"`,
      previousItem: { ...item },
    });

    await db.items.update(id, {
      expiryDate: newDateStr,
    });
  };

  // Action: Toggle Opened
  const toggleOpened = async (id: string): Promise<void> => {
    const item = await db.items.get(id);
    if (!item) return;

    const nextOpened = !item.opened;
    const cat = getCategoryById(item.category);

    if (nextOpened) {
      const original = item.originalExpiryDate || item.expiryDate;
      const { expiryDate } = calculateOpenedExpiry(original, cat.openedShelfLifeDays);

      await db.items.update(id, {
        opened: true,
        openedAt: new Date().toISOString(),
        originalExpiryDate: original,
        expiryDate,
      });
    } else {
      const original = item.originalExpiryDate || item.expiryDate;
      await db.items.update(id, {
        opened: false,
        openedAt: undefined,
        expiryDate: original,
      });
    }
  };

  // Action: Delete Ice Cream Batch
  const deleteItem = async (id: string): Promise<void> => {
    const item = await db.items.get(id);
    if (!item) return;

    setLastUndoAction({
      id,
      type: 'deleted',
      message: `Deleted "${item.name}"`,
      previousItem: { ...item },
    });

    await db.items.delete(id);
  };

  // Action: Commit Morning / Evening Batch Audit
  const commitBatchAudit = async (params: {
    shift: AuditShift;
    scopeLabel: string;
    entries: BatchAuditEntry[];
  }): Promise<BatchAuditLog> => {
    const nowIso = new Date().toISOString();
    const today = getTodayIso();

    const totalUnitsSold = params.entries.reduce((sum, e) => sum + e.soldQty, 0);
    const needMoreCount = params.entries.filter((e) => e.restockFlag === 'need_more').length;
    const needToAddCount = params.entries.filter((e) => e.restockFlag === 'need_to_add').length;

    const log: BatchAuditLog = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      shift: params.shift,
      date: today,
      completedAt: nowIso,
      scopeLabel: params.scopeLabel,
      checkedCount: params.entries.length,
      totalUnitsSold,
      needMoreCount,
      needToAddCount,
      entries: params.entries,
    };

    await db.transaction('rw', db.items, db.audits, async () => {
      for (const entry of params.entries) {
        const existing = await db.items.get(entry.itemId);
        if (!existing) continue;

        const cat = getCategoryById(existing.category);
        let nextExpiry = existing.expiryDate;
        let nextOriginalExpiry = existing.originalExpiryDate;
        let nextOpenedAt = existing.openedAt;

        if (entry.opened !== existing.opened) {
          if (entry.opened) {
            const original = existing.originalExpiryDate || existing.expiryDate;
            nextOriginalExpiry = original;
            nextExpiry = calculateOpenedExpiry(original, cat.openedShelfLifeDays).expiryDate;
            nextOpenedAt = nowIso;
          } else {
            nextExpiry = existing.originalExpiryDate || existing.expiryDate;
            nextOpenedAt = undefined;
          }
        }

        if (entry.actualQty <= 0) {
          // Completely sold out -> mark sold in history, preserve restockFlag for audit reorder list
          await db.items.update(entry.itemId, {
            quantity: 0,
            status: 'consumed',
            statusAt: nowIso,
            opened: entry.opened,
            openedAt: nextOpenedAt,
            originalExpiryDate: nextOriginalExpiry,
            expiryDate: nextExpiry,
            restockFlag: entry.restockFlag === 'ok' ? 'need_to_add' : entry.restockFlag,
            lastAuditedAt: nowIso,
            lastAuditShift: params.shift,
          });
        } else {
          await db.items.update(entry.itemId, {
            quantity: entry.actualQty,
            opened: entry.opened,
            openedAt: nextOpenedAt,
            originalExpiryDate: nextOriginalExpiry,
            expiryDate: nextExpiry,
            restockFlag: entry.restockFlag,
            lastAuditedAt: nowIso,
            lastAuditShift: params.shift,
          });
        }
      }

      await db.audits.put(log);
    });

    playSuccessChime();
    return log;
  };

  // Undo Last Action
  const undoLastAction = async (): Promise<boolean> => {
    if (!lastUndoAction) return false;
    const { previousItem } = lastUndoAction;
    await db.items.put(previousItem);
    setLastUndoAction(null);
    return true;
  };

  const clearUndo = () => {
    setLastUndoAction(null);
  };

  return {
    activeItems: activeItems || [],
    allItems: allItems || [],
    recentAudits: recentAudits || [],
    urgentCount,
    soonCount,
    freshCount,
    addItem,
    updateItem,
    setRestockFlag,
    markConsumed,
    markDiscarded,
    markDonated,
    extendExpiryDate,
    toggleOpened,
    deleteItem,
    commitBatchAudit,
    lastUndoAction,
    undoLastAction,
    clearUndo,
  };
}
