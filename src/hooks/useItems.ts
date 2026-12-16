import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { PantryItem, ItemStatus } from '../types';
import { getCategoryById } from '../db/categories';
import { calculateOpenedExpiry, calculateDaysRemaining } from '../utils/dateUtils';
import { playSuccessChime } from '../utils/sound';

export interface UndoableAction {
  id: string;
  type: 'consumed' | 'discarded' | 'donated' | 'deleted' | 'extended';
  message: string;
  previousItem: PantryItem;
}

export function useItems() {
  const [lastUndoAction, setLastUndoAction] = useState<UndoableAction | null>(null);

  // Live query for active items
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

  // Live query for all items (needed for impact analysis)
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

  // Helper counts: Urgent (<= 2 days), Soon (3-7 days), Fresh (> 7 days)
  const urgentCount = (activeItems || []).filter((i) => calculateDaysRemaining(i.expiryDate) <= 2).length;
  const soonCount = (activeItems || []).filter((i) => {
    const d = calculateDaysRemaining(i.expiryDate);
    return d > 2 && d <= 7;
  }).length;
  const freshCount = (activeItems || []).filter((i) => calculateDaysRemaining(i.expiryDate) > 7).length;

  // Add Item
  const addItem = async (itemData: Omit<PantryItem, 'id' | 'addedAt' | 'status'> & { id?: string; addedAt?: string }): Promise<string> => {
    const id = itemData.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newItem: PantryItem = {
      ...itemData,
      id,
      addedAt: itemData.addedAt || new Date().toISOString(),
      status: 'active',
      opened: itemData.opened || false,
    };
    await db.items.put(newItem);
    return id;
  };

  // Update Item
  const updateItem = async (id: string, updates: Partial<PantryItem>): Promise<void> => {
    await db.items.update(id, updates);
  };

  // Action: Consumed
  const markConsumed = async (id: string): Promise<void> => {
    const item = await db.items.get(id);
    if (!item) return;

    setLastUndoAction({
      id,
      type: 'consumed',
      message: `Marked "${item.name}" as consumed 🎉`,
      previousItem: { ...item },
    });

    await db.items.update(id, {
      status: 'consumed',
      statusAt: new Date().toISOString(),
    });

    playSuccessChime();
  };

  // Action: Discarded (with optional price update)
  const markDiscarded = async (id: string, price?: number): Promise<void> => {
    const item = await db.items.get(id);
    if (!item) return;

    setLastUndoAction({
      id,
      type: 'discarded',
      message: `Marked "${item.name}" as discarded`,
      previousItem: { ...item },
    });

    await db.items.update(id, {
      status: 'discarded',
      statusAt: new Date().toISOString(),
      price: price !== undefined ? price : item.price,
    });
  };

  // Action: Donated
  const markDonated = async (id: string): Promise<void> => {
    const item = await db.items.get(id);
    if (!item) return;

    setLastUndoAction({
      id,
      type: 'donated',
      message: `Marked "${item.name}" as donated ❤️`,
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
      // Opening item: save original expiry, calculate opened expiry
      const original = item.originalExpiryDate || item.expiryDate;
      const { expiryDate } = calculateOpenedExpiry(original, cat.openedShelfLifeDays);

      await db.items.update(id, {
        opened: true,
        openedAt: new Date().toISOString(),
        originalExpiryDate: original,
        expiryDate,
      });
    } else {
      // Re-sealing item: restore original printed expiry date
      const original = item.originalExpiryDate || item.expiryDate;
      await db.items.update(id, {
        opened: false,
        openedAt: undefined,
        expiryDate: original,
      });
    }
  };

  // Action: Delete Item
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
    urgentCount,
    soonCount,
    freshCount,
    addItem,
    updateItem,
    markConsumed,
    markDiscarded,
    markDonated,
    extendExpiryDate,
    toggleOpened,
    deleteItem,
    lastUndoAction,
    undoLastAction,
    clearUndo,
  };
}
