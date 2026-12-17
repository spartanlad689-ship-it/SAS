/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Header } from './components/common/Header';
import { BottomNav, NavTab } from './components/common/BottomNav';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { Toast } from './components/common/Toast';
import { AutoTextToast, AutoTextBannerState } from './components/common/AutoTextToast';
import { InAppExpiryBanner } from './components/common/InAppExpiryBanner';
import { LowStockAlertBanner } from './components/common/LowStockAlertBanner';
import { LowStockAlertModal } from './components/common/LowStockAlertModal';
import { PantryDashboard } from './components/pantry/PantryDashboard';
import { BatchAuditView } from './components/audit/BatchAuditView';
import { AddItemView } from './components/add/AddItemView';
import { RecipesView } from './components/recipes/RecipesView';
import { ImpactView } from './components/impact/ImpactView';
import { ParlourAssistantView } from './components/assistant/ParlourAssistantView';
import { SettingsModal } from './components/settings/SettingsModal';
import { useItems } from './hooks/useItems';
import { useSettings } from './hooks/useSettings';
import { checkAndSeedInitialData } from './db/sampleData';
import { checkAndSendExpiryNotifications } from './utils/notifications';
import {
  detectNewlyLowStock,
  dispatchAutoTextAlerts,
  getLowStockItems,
  getNormalizedRecipients,
} from './utils/lowStockAlerts';
import { ItemFormData } from './components/add/ItemForm';
import { ViewMode } from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('pantry');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLowStockModalOpen, setIsLowStockModalOpen] = useState(false);
  const [autoTextToast, setAutoTextToast] = useState<AutoTextBannerState | null>(null);
  const [addPrefill, setAddPrefill] = useState<Partial<ItemFormData> | null>(null);

  const {
    activeItems,
    allItems,
    recentAudits,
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
  } = useItems();

  const { settings, updateSetting } = useSettings();
  const viewMode: ViewMode =
    settings.viewMode ||
    (typeof window !== 'undefined' && window.innerWidth >= 768 ? 'desktop' : 'mobile');
  const isDesktop = viewMode === 'desktop';

  // Initial first launch check: seed 8 Amul Parlour sample ice creams if first time
  useEffect(() => {
    checkAndSeedInitialData().catch((err) => {
      console.warn('Initial sample data check skipped:', err);
    });
  }, []);

  // Check and dispatch expiry & low-stock notifications automatically
  const lowStockThreshold = settings.lowStockThreshold ?? 1;
  const lowStockAlertsEnabled = settings.lowStockAlertsEnabled ?? true;
  const autoTextOnLowStock = settings.autoTextOnLowStock ?? true;

  const lowStockMatches = useMemo(
    () => getLowStockItems(allItems, lowStockThreshold),
    [allItems, lowStockThreshold]
  );

  useEffect(() => {
    if (settings.notificationsEnabled && activeItems.length > 0) {
      checkAndSendExpiryNotifications(activeItems, settings.reminderDaysBefore);
    }
  }, [settings.notificationsEnabled, settings.reminderDaysBefore, activeItems]);

  useEffect(() => {
    if (!lowStockAlertsEnabled || !autoTextOnLowStock) return;
    if (allItems.length === 0) return;

    const { shouldTrigger, newlyLow } = detectNewlyLowStock(lowStockMatches);
    if (!shouldTrigger) return;

    let cancelled = false;
    dispatchAutoTextAlerts(lowStockMatches, settings).then((res) => {
      if (cancelled) return;
      const recipients = getNormalizedRecipients(settings);
      const itemPreview = newlyLow
        .slice(0, 2)
        .map((m) => `${m.item.name} (${m.item.quantity} ${m.item.unit})`)
        .join(', ');

      setAutoTextToast({
        id: `autotext_${Date.now()}`,
        mode: res.dispatchedCount > 0 ? 'dispatched' : 'prompt',
        title:
          res.dispatchedCount > 0
            ? `Auto-text sent (${res.channelsUsed.join(' + ')})`
            : `Low stock: Text Owner & Manager`,
        subtitle:
          res.dispatchedCount > 0
            ? `Notified ${res.recipientLabels.join(' & ') || 'Owner & Manager'}: ${itemPreview}`
            : `${itemPreview}${newlyLow.length > 2 ? ` +${newlyLow.length - 2} more` : ''}`,
        message: res.message,
        recipients,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [lowStockAlertsEnabled, autoTextOnLowStock, allItems.length, lowStockMatches, settings]);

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

  const handleChangeViewMode = async (mode: ViewMode) => {
    await updateSetting({ viewMode: mode });
  };

  const handleTabChange = (tab: NavTab) => {
    if (tab !== 'add') {
      setAddPrefill(null);
    }
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans">
      {/* Offline connectivity indicator */}
      <OfflineIndicator />

      {/* Header bar with Mobile/Desktop mode switch & Desktop navigation */}
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onOpenSettings={() => setIsSettingsOpen(true)}
        urgentCount={urgentCount}
        viewMode={viewMode}
        onChangeViewMode={handleChangeViewMode}
      />

      {/* Desktop quick-subbar when on narrow viewports with Desktop mode selected */}
      {isDesktop && (
        <div className="md:hidden bg-white border-b border-[#E2E8F0] px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'pantry', label: 'Ice Creams' },
              { id: 'audit', label: 'Batch Audit' },
              { id: 'add', label: 'Add' },
              { id: 'recipes', label: 'Sundaes' },
              { id: 'assistant', label: 'Parlour AI' },
              { id: 'impact', label: 'Savings' },
            ] as { id: NavTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleTabChange(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-slate-100 text-[#64748B]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Screen Container — switches cleanly between Mobile and Desktop widths */}
      <main
        className={`flex-1 w-full mx-auto transition-all ${
          isDesktop
            ? 'max-w-6xl pb-10'
            : 'max-w-md sm:my-4 sm:border sm:border-[#E2E8F0] sm:rounded-3xl sm:bg-[#F8FAFC] sm:shadow-sm overflow-x-hidden'
        }`}
      >
        {/* In-app Expiry & Low Stock Banners */}
        {activeTab === 'pantry' && (
          <div className={isDesktop ? 'px-6 pt-4' : ''}>
            {lowStockAlertsEnabled && lowStockMatches.length > 0 && (
              <LowStockAlertBanner
                matches={lowStockMatches}
                threshold={lowStockThreshold}
                onOpenTextModal={() => setIsLowStockModalOpen(true)}
              />
            )}
            <InAppExpiryBanner
              items={activeItems}
              reminderDays={settings.reminderDaysBefore}
              onFilterUrgent={() => handleTabChange('pantry')}
            />
          </div>
        )}

        {activeTab === 'pantry' && (
          <PantryDashboard
            items={activeItems}
            urgentCount={urgentCount}
            soonCount={soonCount}
            freshCount={freshCount}
            lowStockCount={lowStockMatches.length}
            viewMode={viewMode}
            onMarkConsumed={markConsumed}
            onMarkDiscarded={markDiscarded}
            onMarkDonated={markDonated}
            onSetRestockFlag={setRestockFlag}
            onExtendExpiryDate={extendExpiryDate}
            onUpdateItem={updateItem}
            onDeleteItem={deleteItem}
            onToggleOpened={toggleOpened}
            onNavigateAdd={() => handleTabChange('add')}
            onOpenAudit={() => handleTabChange('audit')}
            onOpenAssistant={() => handleTabChange('assistant')}
            onOpenLowStockAlert={() => setIsLowStockModalOpen(true)}
          />
        )}

        {activeTab === 'audit' && (
          <BatchAuditView
            items={activeItems}
            recentAudits={recentAudits}
            viewMode={viewMode}
            onCommitAudit={commitBatchAudit}
            onQuickAddFromAudit={(prefill) => {
              setAddPrefill({
                name: prefill.name,
                brand: 'Amul',
                category: prefill.category,
                zone: prefill.zone,
                unit: prefill.unit,
                quantity: 1,
              });
              setActiveTab('add');
            }}
            onBackToStock={() => handleTabChange('pantry')}
            onOpenLowStockAlert={() => setIsLowStockModalOpen(true)}
          />
        )}

        {activeTab === 'add' && (
          <AddItemView
            existingItems={activeItems}
            viewMode={viewMode}
            initialPrefill={addPrefill}
            onAddItem={handleAddNewItem}
            onUpdateQuantity={handleUpdateQuantity}
            onComplete={() => {
              setAddPrefill(null);
              setActiveTab('pantry');
            }}
          />
        )}

        {activeTab === 'recipes' && (
          <RecipesView
            items={activeItems}
            viewMode={viewMode}
            onMarkConsumed={markConsumed}
          />
        )}

        {activeTab === 'assistant' && (
          <ParlourAssistantView
            items={activeItems}
            viewMode={viewMode}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
        )}

        {activeTab === 'impact' && (
          <ImpactView
            allItems={allItems}
            viewMode={viewMode}
          />
        )}
      </main>

      {/* Bottom Navigation shown in Mobile mode */}
      {!isDesktop && (
        <BottomNav
          activeTab={activeTab}
          onTabChange={handleTabChange}
          urgentCount={urgentCount}
        />
      )}

      {/* Auto-Text Owner & Manager Toast */}
      <AutoTextToast
        alert={autoTextToast}
        onOpenComposer={() => setIsLowStockModalOpen(true)}
        onDismiss={() => setAutoTextToast(null)}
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
        lowStockCount={lowStockMatches.length}
        onOpenLowStockAlert={() => setIsLowStockModalOpen(true)}
      />

      {/* Low-Stock Text Alert Modal */}
      <LowStockAlertModal
        isOpen={isLowStockModalOpen}
        onClose={() => setIsLowStockModalOpen(false)}
        items={allItems}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />
    </div>
  );
}
