import React, { useState } from 'react';
import {
  ScanBarcode,
  LayoutGrid,
  PenLine,
  Loader2,
  Plus,
  PackageCheck,
} from 'lucide-react';
import { PantryItem, ViewMode } from '../../types';
import { BarcodeScanner } from './BarcodeScanner';
import { QuickPickGrid, QuickPickSelection } from './QuickPickGrid';
import { ItemForm, ItemFormData } from './ItemForm';
import { lookupBarcodeOpenFoodFacts } from '../../utils/openFoodFacts';
import { getCategoryById } from '../../db/categories';
import { addDaysToDate, getTodayIso } from '../../utils/dateUtils';

type AddTab = 'scan' | 'quick' | 'manual';

interface AddItemViewProps {
  existingItems: PantryItem[];
  viewMode: ViewMode;
  initialPrefill?: Partial<ItemFormData> | null;
  onAddItem: (data: ItemFormData) => Promise<string>;
  onUpdateQuantity: (id: string, currentQty: number) => Promise<void>;
  onComplete: () => void;
}

export const AddItemView: React.FC<AddItemViewProps> = ({
  existingItems,
  viewMode,
  initialPrefill,
  onAddItem,
  onUpdateQuantity,
  onComplete,
}) => {
  const isDesktop = viewMode === 'desktop';
  const [activeTab, setActiveTab] = useState<AddTab>(initialPrefill ? 'manual' : 'quick');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [prefilledData, setPrefilledData] = useState<Partial<ItemFormData> | null>(
    initialPrefill || null
  );
  const [duplicateItem, setDuplicateItem] = useState<{
    existing: PantryItem;
    scannedBarcode: string;
  } | null>(null);

  const handleBarcodeDetected = async (barcode: string) => {
    const existing = existingItems.find(
      (item) => item.barcode === barcode && item.status === 'active'
    );

    if (existing) {
      setDuplicateItem({
        existing,
        scannedBarcode: barcode,
      });
      return;
    }

    proceedWithBarcodeLookup(barcode);
  };

  const proceedWithBarcodeLookup = async (barcode: string) => {
    setIsLookingUp(true);
    setLookupMessage('Looking up Amul / parlour ice cream details...');

    try {
      const result = await lookupBarcodeOpenFoodFacts(barcode);

      if (result.success && result.product) {
        const cat = getCategoryById(result.product.category);
        setPrefilledData({
          name: result.product.name,
          brand: result.product.brand || 'Amul',
          barcode: result.product.barcode,
          imageUrl: result.product.imageUrl,
          category: result.product.category,
          zone: cat.recommendedZone,
          quantity: 1,
          unit: 'tub',
          expiryDate: addDaysToDate(getTodayIso(), cat.defaultShelfLifeDays),
        });
        setLookupMessage(null);
        setActiveTab('manual');
      } else {
        setPrefilledData({
          name: '',
          brand: 'Amul',
          barcode: barcode,
          category: 'amul_tub_vanilla',
          zone: 'Deep Freezer',
          quantity: 1,
          unit: 'tub',
          expiryDate: addDaysToDate(getTodayIso(), 180),
        });
        setLookupMessage(
          result.error || 'Product not found in database. Please enter ice cream details.'
        );
        setActiveTab('manual');
      }
    } catch {
      setPrefilledData({
        brand: 'Amul',
        barcode: barcode,
        category: 'amul_tub_vanilla',
        zone: 'Deep Freezer',
        quantity: 1,
        unit: 'tub',
        expiryDate: addDaysToDate(getTodayIso(), 180),
      });
      setActiveTab('manual');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleQuickPickSelect = (selection: QuickPickSelection) => {
    const cat = getCategoryById(selection.category);
    setPrefilledData({
      name: selection.name,
      brand: 'Amul',
      category: selection.category,
      zone: selection.zone,
      quantity: selection.quantity,
      unit: selection.unit,
      expiryDate: addDaysToDate(getTodayIso(), cat.defaultShelfLifeDays),
    });
    setActiveTab('manual');
  };

  const handleSaveItem = async (data: ItemFormData) => {
    await onAddItem(data);
    onComplete();
  };

  return (
    <div
      className={
        isDesktop ? 'px-6 py-6 max-w-3xl mx-auto' : 'px-4 py-4 max-w-md mx-auto pb-28'
      }
    >
      {/* Tab Switcher */}
      <div className="flex rounded-xl bg-slate-100 border border-[#E2E8F0] p-1 mb-4">
        <button
          onClick={() => {
            setActiveTab('quick');
            setLookupMessage(null);
          }}
          className={`flex-1 min-h-[40px] py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
            activeTab === 'quick'
              ? 'bg-white text-[#0F172A] shadow-2xs border border-[#E2E8F0]'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Amul Quick Pick</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('scan');
            setLookupMessage(null);
          }}
          className={`flex-1 min-h-[40px] py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
            activeTab === 'scan'
              ? 'bg-white text-[#0F172A] shadow-2xs border border-[#E2E8F0]'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <ScanBarcode className="w-4 h-4" />
          <span>Barcode</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('manual');
          }}
          className={`flex-1 min-h-[40px] py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
            activeTab === 'manual'
              ? 'bg-white text-[#0F172A] shadow-2xs border border-[#E2E8F0]'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <PenLine className="w-4 h-4" />
          <span>Manual</span>
        </button>
      </div>

      {/* Lookup Loading Banner */}
      {isLookingUp && (
        <div className="p-4 mb-4 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] flex items-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-[#334155] shrink-0" />
          <p className="text-xs font-medium">{lookupMessage}</p>
        </div>
      )}

      {/* Info/Warning Banner after lookup if product wasn't found */}
      {lookupMessage && !isLookingUp && (
        <div className="p-3 mb-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between gap-2">
          <span>{lookupMessage}</span>
          <button
            onClick={() => setLookupMessage(null)}
            className="text-[#0F172A] font-semibold shrink-0 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB CONTENT */}
      {activeTab === 'scan' && (
        <div className="space-y-4">
          <BarcodeScanner
            onBarcodeDetected={handleBarcodeDetected}
            onManualEntryClick={() => setActiveTab('manual')}
          />
        </div>
      )}

      {activeTab === 'quick' && (
        <div className="space-y-3">
          <p className="text-xs text-[#64748B]">
            Tap an Amul Parlour ice cream to pre-fill shelf life and freezer cabinet:
          </p>
          <QuickPickGrid onSelect={handleQuickPickSelect} viewMode={viewMode} />
        </div>
      )}

      {activeTab === 'manual' && (
        <div className="bg-white rounded-2xl p-5 border border-[#E2E8F0]">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
            <h3 className="text-base font-semibold text-[#0F172A]">
              {prefilledData?.name ? 'Confirm Ice Cream Batch' : 'Add Ice Cream Batch'}
            </h3>
            {prefilledData && (
              <button
                type="button"
                onClick={() => setPrefilledData(null)}
                className="text-xs text-[#64748B] hover:text-[#0F172A] underline"
              >
                Clear
              </button>
            )}
          </div>
          <ItemForm
            initialData={prefilledData || undefined}
            onSave={handleSaveItem}
            onCancel={onComplete}
          />
        </div>
      )}

      {/* Duplicate Barcode Dialog Modal */}
      {duplicateItem && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 border border-[#E2E8F0] shadow-xl">
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center mb-3">
              <PackageCheck className="w-5 h-5" />
            </div>

            <h3 className="text-base font-bold text-[#0F172A] text-center">
              Ice Cream Already Recorded
            </h3>
            <p className="text-xs text-[#64748B] text-center mt-1 leading-relaxed">
              You already have{' '}
              <strong className="text-[#0F172A]">{duplicateItem.existing.name}</strong> (
              {duplicateItem.existing.quantity} {duplicateItem.existing.unit}) in{' '}
              {duplicateItem.existing.zone}.
            </p>

            <div className="mt-4 space-y-2">
              <button
                onClick={async () => {
                  const currentQty = duplicateItem.existing.quantity;
                  await onUpdateQuantity(duplicateItem.existing.id, currentQty + 1);
                  setDuplicateItem(null);
                  onComplete();
                }}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#1E293B] text-white font-semibold text-xs hover:bg-[#0F172A] active:scale-95 transition flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4 stroke-[2.25]" />
                <span>Increase Quantity (+1)</span>
              </button>

              <button
                onClick={() => {
                  const barcode = duplicateItem.scannedBarcode;
                  setDuplicateItem(null);
                  proceedWithBarcodeLookup(barcode);
                }}
                className="w-full min-h-[44px] py-2.5 rounded-xl border border-[#E2E8F0] bg-slate-50 text-[#0F172A] font-semibold text-xs hover:bg-slate-100 transition"
              >
                Add as New Batch
              </button>

              <button
                onClick={() => setDuplicateItem(null)}
                className="w-full py-2 text-[#64748B] font-medium text-xs hover:text-[#0F172A]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
