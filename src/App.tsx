/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Header } from './components/common/Header';
import { BottomNav, NavTab } from './components/common/BottomNav';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { Toast } from './components/common/Toast';
import { InAppExpiryBanner } from './components/common/InAppExpiryBanner';
import { PantryDashboard } from './components/pantry/PantryDashboard';
import { AddItemView } from './components/add/AddItemView';
import { RecipesView } from './components/recipes/RecipesView';
import { ImpactView } from './components/impact/ImpactView';
import { SettingsModal } from './components/settings/SettingsModal';
import { useItems } from './hooks/useItems';
import { useSettings } from './hooks/useSettings';
import { checkAndSeedInitialData } from './db/sampleData';
import { checkAndSendExpiryNotifications } from './utils/notifications';
import { ItemFormData } from './components/add/ItemForm';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('pantry');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const {
    activeItems,
    allItems,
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
  } = useItems();

  const { settings } = useSettings();

  // Initial first launch check: seed 8 sample items if first time
  useEffect(() => {
    checkAndSeedInitialData().catch((err) => {
      console.warn('Initial sample data check skipped:', err);
    });
  }, []);

  // Check and dispatch notifications when active items or reminder window updates
  useEffect(() => {
    if (settings.notificationsEnabled && activeItems.length > 0) {
      checkAndSendExpiryNotifications(activeItems, settings.reminderDaysBefore);
    }
  }, [settings.notificationsEnabled, settings.reminderDaysBefore, activeItems]);

  const handleAddNewItem = async (data: ItemFormData): Promise<string> => {
    return await addItem({
      name: data.name,
      brand: data.brand,
      barcode: data.barcode,
      imageUrl: data.imageUrl,
      category: data.category,
      zone: data.zone,
      quantity: data.quantity,
      unit: data.unit,
      price: data.price,
      expiryDate: data.expiryDate,
      notes: data.notes,
      opened: false,
    });
  };

  const handleUpdateQuantity = async (id: string, newQty: number) => {
    await updateItem(id, { quantity: newQty });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans">
      {/* Offline connectivity indicator */}
      <OfflineIndicator />

      {/* Header bar */}
      <Header
        onOpenSettings={() => setIsSettingsOpen(true)}
        urgentCount={urgentCount}
      />

      {/* In-app Expiry Banner (local reminder fallback on launch) */}
      {activeTab === 'pantry' && (
        <InAppExpiryBanner
          items={activeItems}
          reminderDays={settings.reminderDaysBefore}
          onFilterUrgent={() => {
            // Stay on pantry tab where urgent items are highlighted in Use First spotlight
            setActiveTab('pantry');
          }}
        />
      )}

      {/* Main Screen Views */}
      <main className="flex-1 max-w-md mx-auto w-full">
        {activeTab === 'pantry' && (
          <PantryDashboard
            items={activeItems}
            urgentCount={urgentCount}
            soonCount={soonCount}
            freshCount={freshCount}
            onMarkConsumed={markConsumed}
            onMarkDiscarded={markDiscarded}
            onMarkDonated={markDonated}
            onExtendExpiryDate={extendExpiryDate}
            onUpdateItem={updateItem}
            onDeleteItem={deleteItem}
            onToggleOpened={toggleOpened}
            onNavigateAdd={() => setActiveTab('add')}
          />
        )}

        {activeTab === 'add' && (
          <AddItemView
            existingItems={activeItems}
            onAddItem={handleAddNewItem}
            onUpdateQuantity={handleUpdateQuantity}
            onComplete={() => setActiveTab('pantry')}
          />
        )}

        {activeTab === 'recipes' && (
          <RecipesView
            items={activeItems}
            onMarkConsumed={markConsumed}
          />
        )}

        {activeTab === 'impact' && (
          <ImpactView
            allItems={allItems}
          />
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        urgentCount={urgentCount}
      />

      {/* Action Toast with Undo button */}
      <Toast
        action={lastUndoAction}
        onUndo={undoLastAction}
        onClose={clearUndo}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        items={allItems}
      />
    </div>
  );
}
