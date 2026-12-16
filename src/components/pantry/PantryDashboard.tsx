import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Sparkles,
  Inbox,
  X,
} from 'lucide-react';
import { PantryItem, Zone, UrgencyLevel } from '../../types';
import { calculateDaysRemaining } from '../../utils/dateUtils';
import { ItemCard } from './ItemCard';
import { UseFirstCard } from './UseFirstCard';
import { ExtendExpiryModal } from './ExtendExpiryModal';
import { DiscardPriceModal } from './DiscardPriceModal';
import { EditItemModal } from './EditItemModal';
import { clearSampleData, reSeedSampleData } from '../../db/sampleData';
import { useSettings } from '../../hooks/useSettings';

interface PantryDashboardProps {
  items: PantryItem[];
  urgentCount: number;
  soonCount: number;
  freshCount: number;
  onMarkConsumed: (id: string) => void;
  onMarkDiscarded: (id: string, price?: number) => void;
  onMarkDonated: (id: string) => void;
  onExtendExpiryDate: (id: string, newDate: string) => void;
  onUpdateItem: (id: string, updates: Partial<PantryItem>) => void;
  onDeleteItem: (id: string) => void;
  onToggleOpened: (id: string) => void;
  onNavigateAdd: () => void;
  onFilterUrgentRequest?: () => void;
}

const ZONES: (Zone | 'All')[] = [
  'All',
  'Fridge',
  'Freezer',
  'Pantry',
  'Spice Rack',
  'Countertop',
];

type SortOption = 'days_asc' | 'days_desc' | 'name_asc' | 'added_desc';

export const PantryDashboard: React.FC<PantryDashboardProps> = ({
  items,
  urgentCount,
  soonCount,
  freshCount,
  onMarkConsumed,
  onMarkDiscarded,
  onMarkDonated,
  onExtendExpiryDate,
  onUpdateItem,
  onDeleteItem,
  onToggleOpened,
  onNavigateAdd,
}) => {
  const { settings } = useSettings();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState<Zone | 'All'>('All');
  const [selectedUrgency, setSelectedUrgency] = useState<UrgencyLevel | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('days_asc');

  // Modals state
  const [extendingItem, setExtendingItem] = useState<PantryItem | null>(null);
  const [discardingItem, setDiscardingItem] = useState<PantryItem | null>(null);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);

  // Urgent items for "Use First" spotlight
  const urgentItems = useMemo(() => {
    return items.filter((i) => {
      const days = calculateDaysRemaining(i.expiryDate);
      return days <= 2;
    });
  }, [items]);

  // Filter and sort items
  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = item.name.toLowerCase().includes(q);
          const matchesBrand = item.brand?.toLowerCase().includes(q);
          const matchesCategory = item.category.toLowerCase().includes(q);
          if (!matchesName && !matchesBrand && !matchesCategory) return false;
        }

        if (selectedZone !== 'All' && item.zone !== selectedZone) {
          return false;
        }

        if (selectedUrgency !== 'all') {
          const days = calculateDaysRemaining(item.expiryDate);
          if (selectedUrgency === 'urgent' && days > 2) return false;
          if (selectedUrgency === 'soon' && (days <= 2 || days > 7)) return false;
          if (selectedUrgency === 'fresh' && days <= 7) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'days_asc') {
          return calculateDaysRemaining(a.expiryDate) - calculateDaysRemaining(b.expiryDate);
        }
        if (sortBy === 'days_desc') {
          return calculateDaysRemaining(b.expiryDate) - calculateDaysRemaining(a.expiryDate);
        }
        if (sortBy === 'name_asc') {
          return a.name.localeCompare(b.name);
        }
        if (sortBy === 'added_desc') {
          return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
        }
        return 0;
      });
  }, [items, searchQuery, selectedZone, selectedUrgency, sortBy]);

  const handleClearSampleData = async () => {
    await clearSampleData();
  };

  const handleLoadSampleData = async () => {
    await reSeedSampleData();
  };

  return (
    <div className="pb-28">
      {/* 1. Header Summary Chips: Urgent / Soon / Fresh */}
      <div className="px-4 pt-3 pb-2">
        <div className="grid grid-cols-3 gap-2.5">
          {/* Urgent Chip */}
          <button
            onClick={() =>
              setSelectedUrgency(selectedUrgency === 'urgent' ? 'all' : 'urgent')
            }
            className={`p-3 rounded-xl border text-left transition-all active:scale-95 ${
              selectedUrgency === 'urgent'
                ? 'bg-rose-50/70 border-rose-300 ring-2 ring-rose-200/60'
                : 'bg-white border-[#E2E8F0] hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-rose-700">
                Urgent
              </span>
              <span className="text-[10px] text-[#64748B]">&le; 2d</span>
            </div>
            <div className="mt-1">
              <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{urgentCount}</span>
            </div>
          </button>

          {/* Soon Chip */}
          <button
            onClick={() =>
              setSelectedUrgency(selectedUrgency === 'soon' ? 'all' : 'soon')
            }
            className={`p-3 rounded-xl border text-left transition-all active:scale-95 ${
              selectedUrgency === 'soon'
                ? 'bg-amber-50/70 border-amber-300 ring-2 ring-amber-200/60'
                : 'bg-white border-[#E2E8F0] hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-amber-700">
                Soon
              </span>
              <span className="text-[10px] text-[#64748B]">3–7d</span>
            </div>
            <div className="mt-1">
              <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{soonCount}</span>
            </div>
          </button>

          {/* Fresh Chip */}
          <button
            onClick={() =>
              setSelectedUrgency(selectedUrgency === 'fresh' ? 'all' : 'fresh')
            }
            className={`p-3 rounded-xl border text-left transition-all active:scale-95 ${
              selectedUrgency === 'fresh'
                ? 'bg-emerald-50/70 border-emerald-300 ring-2 ring-emerald-200/60'
                : 'bg-white border-[#E2E8F0] hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-700">
                Fresh
              </span>
              <span className="text-[10px] text-[#64748B]">&gt; 7d</span>
            </div>
            <div className="mt-1">
              <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{freshCount}</span>
            </div>
          </button>
        </div>

        {/* Active filter reminder */}
        {selectedUrgency !== 'all' && (
          <div className="mt-2 flex items-center justify-between text-xs text-[#64748B] bg-white border border-[#E2E8F0] px-3 py-2 rounded-xl">
            <span>
              Showing <strong className="capitalize text-[#0F172A]">{selectedUrgency}</strong> items
            </span>
            <button
              onClick={() => setSelectedUrgency('all')}
              className="text-[#1E293B] font-semibold hover:underline flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. Sample Data Banner */}
      {settings.sampleDataSeeded && (
        <div className="mx-4 my-2 p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#64748B] min-w-0">
            <Sparkles className="w-4 h-4 text-[#475569] shrink-0" />
            <span className="truncate">Sample pantry items loaded</span>
          </div>
          <button
            onClick={handleClearSampleData}
            className="shrink-0 min-h-[34px] px-3 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] font-medium text-xs active:scale-95 transition"
          >
            Clear sample data
          </button>
        </div>
      )}

      {/* 3. Use First Card */}
      {urgentItems.length > 0 && selectedUrgency === 'all' && (
        <UseFirstCard
          urgentItems={urgentItems}
          onMarkConsumed={onMarkConsumed}
          onExtend={(item) => setExtendingItem(item)}
        />
      )}

      {/* 4. Search & Controls */}
      <div className="px-4 mb-3 space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search items, brands, categories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] hover:text-[#0F172A]"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="min-h-[44px] py-2 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400"
            aria-label="Sort items"
          >
            <option value="days_asc">Urgent First</option>
            <option value="days_desc">Freshest First</option>
            <option value="name_asc">Name (A-Z)</option>
            <option value="added_desc">Recently Added</option>
          </select>
        </div>

        {/* Zone Horizontal Scroll Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {ZONES.map((zone) => {
            const isSelected = selectedZone === zone;
            return (
              <button
                key={zone}
                onClick={() => setSelectedZone(zone)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition active:scale-95 ${
                  isSelected
                    ? 'bg-[#1E293B] text-white'
                    : 'bg-white text-[#64748B] border border-[#E2E8F0] hover:text-[#0F172A] hover:bg-slate-50'
                }`}
              >
                {zone === 'All' ? 'All Zones' : zone}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Items List */}
      <div className="px-4 space-y-2.5">
        {filteredItems.length > 0 ? (
          filteredItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              onMarkConsumed={onMarkConsumed}
              onRequestDiscard={(it) => setDiscardingItem(it)}
              onMarkDonated={onMarkDonated}
              onRequestExtend={(it) => setExtendingItem(it)}
              onRequestEdit={(it) => setEditingItem(it)}
              onDeleteItem={onDeleteItem}
              onToggleOpened={onToggleOpened}
            />
          ))
        ) : (
          <div className="py-12 px-6 rounded-2xl bg-white border border-dashed border-slate-300 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-[#334155] mx-auto flex items-center justify-center border border-[#E2E8F0]">
              <Inbox className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                {items.length === 0 ? 'Your pantry is empty' : 'No matching items'}
              </h3>
              <p className="text-xs text-[#64748B] max-w-xs mx-auto mt-1">
                {items.length === 0
                  ? 'Start tracking groceries by scanning a barcode or picking everyday staples.'
                  : 'Try adjusting your search query, zone, or urgency filters.'}
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
              {items.length === 0 ? (
                <>
                  <button
                    onClick={onNavigateAdd}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E293B] text-white font-semibold text-xs hover:bg-[#0F172A] active:scale-95 transition flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Item</span>
                  </button>
                  <button
                    onClick={handleLoadSampleData}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-[#E2E8F0] text-[#0F172A] font-medium text-xs active:scale-95 transition flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#334155]" />
                    <span>Load 8 Sample Items</span>
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedZone('All');
                    setSelectedUrgency('all');
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition"
                >
                  Reset all filters
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {extendingItem && (
        <ExtendExpiryModal
          item={extendingItem}
          onClose={() => setExtendingItem(null)}
          onExtend={onExtendExpiryDate}
        />
      )}

      {discardingItem && (
        <DiscardPriceModal
          item={discardingItem}
          onClose={() => setDiscardingItem(null)}
          onConfirmDiscard={onMarkDiscarded}
        />
      )}

      {editingItem && (
        <EditItemModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={onUpdateItem}
        />
      )}
    </div>
  );
};
