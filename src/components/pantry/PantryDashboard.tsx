import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Sparkles,
  Inbox,
  X,
  MessageSquareText,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  FileText,
  Copy,
  Printer,
  ChevronDown,
  MessageSquare,
} from 'lucide-react';
import { PantryItem, Zone, UrgencyLevel, ViewMode, RestockFlag } from '../../types';
import { calculateDaysRemaining } from '../../utils/dateUtils';
import { PARLOUR_ZONES } from '../../db/categories';
import { ItemCard } from './ItemCard';
import { UseFirstCard } from './UseFirstCard';
import { ExtendExpiryModal } from './ExtendExpiryModal';
import { DiscardPriceModal } from './DiscardPriceModal';
import { EditItemModal } from './EditItemModal';
import { clearSampleData, reSeedSampleData } from '../../db/sampleData';
import { useSettings } from '../../hooks/useSettings';
import {
  exportItemsAsCsv,
  exportRestockAsCsv,
  exportParlourAsExcel,
  exportItemsAsJson,
  copyItemsAsSpreadsheetTsv,
} from '../../utils/exportImport';

interface PantryDashboardProps {
  items: PantryItem[];
  urgentCount: number;
  soonCount: number;
  freshCount: number;
  lowStockCount?: number;
  viewMode: ViewMode;
  onMarkConsumed: (id: string) => void;
  onMarkDiscarded: (id: string, price?: number) => void;
  onMarkDonated: (id: string) => void;
  onSetRestockFlag: (id: string, flag: RestockFlag) => void;
  onExtendExpiryDate: (id: string, newDate: string) => void;
  onUpdateItem: (id: string, updates: Partial<PantryItem>) => void;
  onDeleteItem: (id: string) => void;
  onToggleOpened: (id: string) => void;
  onNavigateAdd: () => void;
  onOpenAudit: () => void;
  onOpenAssistant?: () => void;
  onOpenLowStockAlert?: () => void;
}

const ZONES: (Zone | 'All')[] = ['All', ...PARLOUR_ZONES];

type SortOption = 'days_asc' | 'days_desc' | 'name_asc' | 'added_desc';
type RestockFilter = 'all' | 'need_more' | 'need_to_add';

export const PantryDashboard: React.FC<PantryDashboardProps> = ({
  items,
  urgentCount,
  soonCount,
  freshCount,
  lowStockCount = 0,
  viewMode,
  onMarkConsumed,
  onMarkDiscarded,
  onMarkDonated,
  onSetRestockFlag,
  onExtendExpiryDate,
  onUpdateItem,
  onDeleteItem,
  onToggleOpened,
  onNavigateAdd,
  onOpenAudit,
  onOpenAssistant,
  onOpenLowStockAlert,
}) => {
  const { settings } = useSettings();
  const isDesktop = viewMode === 'desktop';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState<Zone | 'All'>('All');
  const [selectedUrgency, setSelectedUrgency] = useState<UrgencyLevel | 'all'>('all');
  const [selectedRestock, setSelectedRestock] = useState<RestockFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('days_asc');

  // Modals & export menu state
  const [extendingItem, setExtendingItem] = useState<PantryItem | null>(null);
  const [discardingItem, setDiscardingItem] = useState<PantryItem | null>(null);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Urgent ice creams for "Scoop & Serve First" spotlight
  const urgentItems = useMemo(() => {
    return items.filter((i) => calculateDaysRemaining(i.expiryDate) <= 2);
  }, [items]);

  const needMoreCount = useMemo(
    () => items.filter((i) => i.restockFlag === 'need_more').length,
    [items]
  );
  const needToAddCount = useMemo(
    () => items.filter((i) => i.restockFlag === 'need_to_add').length,
    [items]
  );

  // Filter and sort ice creams
  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = item.name.toLowerCase().includes(q);
          const matchesBrand = item.brand?.toLowerCase().includes(q);
          const matchesCategory = item.category.toLowerCase().includes(q);
          const matchesZone = item.zone.toLowerCase().includes(q);
          if (!matchesName && !matchesBrand && !matchesCategory && !matchesZone) return false;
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

        if (selectedRestock !== 'all') {
          if ((item.restockFlag || 'ok') !== selectedRestock) return false;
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
  }, [items, searchQuery, selectedZone, selectedUrgency, selectedRestock, sortBy]);

  const totalInventoryValue = useMemo(
    () => items.reduce((sum, i) => sum + (i.price || 0), 0),
    [items]
  );

  const showExportFeedback = (msg: string) => {
    setExportFeedback(msg);
    window.setTimeout(() => setExportFeedback(null), 2600);
  };

  const exportTargetItems = filteredItems.length > 0 ? filteredItems : items;
  const isFilteredView =
    searchQuery.trim().length > 0 ||
    selectedZone !== 'All' ||
    selectedUrgency !== 'all' ||
    selectedRestock !== 'all';

  const summaryChips = (
    <div className="space-y-2.5">
      <div className="grid grid-cols-3 gap-2.5">
        <button
          onClick={() => setSelectedUrgency(selectedUrgency === 'urgent' ? 'all' : 'urgent')}
          className={`p-3 rounded-xl border text-left transition-all active:scale-95 ${
            selectedUrgency === 'urgent'
              ? 'bg-rose-50/70 border-rose-300 ring-2 ring-rose-200/60'
              : 'bg-white border-[#E2E8F0] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-rose-700">Urgent</span>
            <span className="text-[10px] text-[#64748B]">&le; 2d</span>
          </div>
          <div className="mt-1">
            <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{urgentCount}</span>
          </div>
        </button>

        <button
          onClick={() => setSelectedUrgency(selectedUrgency === 'soon' ? 'all' : 'soon')}
          className={`p-3 rounded-xl border text-left transition-all active:scale-95 ${
            selectedUrgency === 'soon'
              ? 'bg-amber-50/70 border-amber-300 ring-2 ring-amber-200/60'
              : 'bg-white border-[#E2E8F0] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-amber-700">Soon</span>
            <span className="text-[10px] text-[#64748B]">3–7d</span>
          </div>
          <div className="mt-1">
            <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{soonCount}</span>
          </div>
        </button>

        <button
          onClick={() => setSelectedUrgency(selectedUrgency === 'fresh' ? 'all' : 'fresh')}
          className={`p-3 rounded-xl border text-left transition-all active:scale-95 ${
            selectedUrgency === 'fresh'
              ? 'bg-emerald-50/70 border-emerald-300 ring-2 ring-emerald-200/60'
              : 'bg-white border-[#E2E8F0] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-700">Fresh</span>
            <span className="text-[10px] text-[#64748B]">&gt; 7d</span>
          </div>
          <div className="mt-1">
            <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{freshCount}</span>
          </div>
        </button>
      </div>

      {/* Batch Audit & Low-Stock Text Alert Launcher Card */}
      <div className="p-3 rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-between gap-2.5 flex-wrap">
        <div className="min-w-0 flex-1">
          <h3 className="text-xs font-semibold text-[#0F172A]">
            Morning &amp; Evening Batch Audit
          </h3>
          <p className="text-[11px] text-[#64748B] truncate tabular-nums">
            {needMoreCount} need more &middot; {needToAddCount} need to add &middot; {lowStockCount} low qty
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenLowStockAlert && (
            <button
              type="button"
              onClick={onOpenLowStockAlert}
              className="min-h-[38px] px-2.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition whitespace-nowrap tabular-nums"
              title="Send low-quantity SMS or WhatsApp text alert"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#334155]" />
              <span>Text{lowStockCount > 0 ? ` (${lowStockCount})` : ''}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAudit}
            className="min-h-[38px] px-3 py-2 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition whitespace-nowrap"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Start Audit</span>
          </button>
        </div>
      </div>

      {(selectedUrgency !== 'all' || selectedRestock !== 'all') && (
        <div className="flex items-center justify-between text-xs text-[#64748B] bg-white border border-[#E2E8F0] px-3 py-2 rounded-xl">
          <span>
            Showing{' '}
            <strong className="capitalize text-[#0F172A]">
              {selectedRestock !== 'all'
                ? selectedRestock === 'need_more'
                  ? 'Need More'
                  : 'Need to Add'
                : selectedUrgency}
            </strong>{' '}
            ice creams
          </span>
          <button
            onClick={() => {
              setSelectedUrgency('all');
              setSelectedRestock('all');
            }}
            className="text-[#1E293B] font-semibold hover:underline flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      )}
    </div>
  );

  const sampleBanner = settings.sampleDataSeeded && (
    <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 text-[#64748B] min-w-0">
        <Sparkles className="w-4 h-4 text-[#475569] shrink-0" />
        <span className="truncate">Sample Amul Parlour ice creams loaded</span>
      </div>
      <button
        onClick={() => clearSampleData()}
        className="shrink-0 min-h-[34px] px-3 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] font-medium text-xs active:scale-95 transition"
      >
        Clear sample data
      </button>
    </div>
  );

  const searchAndZoneControls = (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search ice creams, tubs, bars, kulfis..."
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
          aria-label="Sort ice creams"
        >
          <option value="days_asc">Urgent First</option>
          <option value="days_desc">Freshest First</option>
          <option value="name_asc">Name (A-Z)</option>
          <option value="added_desc">Recently Added</option>
        </select>

        <div className="relative">
          <button
            type="button"
            onClick={() => setIsExportOpen((prev) => !prev)}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition active:scale-95"
            aria-expanded={isExportOpen}
            aria-label="Export ice creams"
          >
            <Download className="w-3.5 h-3.5 text-[#334155]" />
            <span className="hidden sm:inline">Export</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          </button>

          {isExportOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setIsExportOpen(false)}
                aria-hidden="true"
              />
              <div className="absolute right-0 mt-1.5 w-56 rounded-2xl bg-white border border-[#E2E8F0] shadow-lg p-1.5 z-30 space-y-0.5">
                <div className="px-2.5 py-1.5 text-[10px] font-semibold text-[#64748B] uppercase tracking-wider">
                  {isFilteredView
                    ? `Exporting ${exportTargetItems.length} filtered`
                    : `Exporting ${exportTargetItems.length} ice creams`}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setIsExportOpen(false);
                    await exportParlourAsExcel(exportTargetItems);
                    showExportFeedback('Excel (.xlsx) workbook downloaded');
                  }}
                  className="w-full min-h-[38px] px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#0F172A] hover:bg-slate-100 flex items-center gap-2 transition"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#1E293B] shrink-0" />
                  <span>Excel Workbook (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsExportOpen(false);
                    exportItemsAsCsv(exportTargetItems);
                    showExportFeedback('CSV spreadsheet downloaded');
                  }}
                  className="w-full min-h-[38px] px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#0F172A] hover:bg-slate-100 flex items-center gap-2 transition"
                >
                  <FileText className="w-4 h-4 text-[#334155] shrink-0" />
                  <span>Inventory CSV (.csv)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsExportOpen(false);
                    exportRestockAsCsv(items);
                    showExportFeedback('Restock list CSV downloaded');
                  }}
                  className="w-full min-h-[38px] px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#0F172A] hover:bg-slate-100 flex items-center gap-2 transition"
                >
                  <FileText className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Need More / Add CSV</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setIsExportOpen(false);
                    const ok = await copyItemsAsSpreadsheetTsv(exportTargetItems);
                    showExportFeedback(
                      ok ? 'Copied table for Excel / Google Sheets' : 'Clipboard access blocked'
                    );
                  }}
                  className="w-full min-h-[38px] px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#0F172A] hover:bg-slate-100 flex items-center gap-2 transition"
                >
                  <Copy className="w-4 h-4 text-[#334155] shrink-0" />
                  <span>Copy for Sheets (TSV)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsExportOpen(false);
                    exportItemsAsJson(exportTargetItems, settings);
                    showExportFeedback('JSON backup downloaded');
                  }}
                  className="w-full min-h-[38px] px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#0F172A] hover:bg-slate-100 flex items-center gap-2 transition"
                >
                  <Download className="w-4 h-4 text-[#334155] shrink-0" />
                  <span>JSON Backup (.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsExportOpen(false);
                    window.print();
                  }}
                  className="w-full min-h-[38px] px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#0F172A] hover:bg-slate-100 flex items-center gap-2 transition"
                >
                  <Printer className="w-4 h-4 text-[#334155] shrink-0" />
                  <span>Print / Save PDF</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {exportFeedback && (
        <div className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium flex items-center justify-between">
          <span>{exportFeedback}</span>
          <button
            type="button"
            onClick={() => setExportFeedback(null)}
            className="text-slate-300 hover:text-white"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Parlour Storage Zone Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar flex-wrap sm:flex-nowrap">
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

      {/* Restock Filter Row: All | Need More | Need to Add */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSelectedRestock('all')}
          className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
            selectedRestock === 'all'
              ? 'bg-slate-200 text-[#0F172A]'
              : 'bg-white text-[#64748B] border border-[#E2E8F0]'
          }`}
        >
          All Ice Creams ({items.length})
        </button>
        <button
          type="button"
          onClick={() =>
            setSelectedRestock(selectedRestock === 'need_more' ? 'all' : 'need_more')
          }
          className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition tabular-nums ${
            selectedRestock === 'need_more'
              ? 'bg-amber-600 text-white'
              : 'bg-amber-50/70 text-amber-800 border border-amber-200'
          }`}
        >
          Need More ({needMoreCount})
        </button>
        <button
          type="button"
          onClick={() =>
            setSelectedRestock(selectedRestock === 'need_to_add' ? 'all' : 'need_to_add')
          }
          className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition tabular-nums ${
            selectedRestock === 'need_to_add'
              ? 'bg-rose-700 text-white'
              : 'bg-rose-50/70 text-rose-800 border border-rose-200'
          }`}
        >
          Need to Add ({needToAddCount})
        </button>
      </div>
    </div>
  );

  const itemsList =
    filteredItems.length > 0 ? (
      <div className={isDesktop ? 'grid grid-cols-1 md:grid-cols-2 gap-3' : 'space-y-2.5'}>
        {filteredItems.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            onMarkConsumed={onMarkConsumed}
            onRequestDiscard={(it) => setDiscardingItem(it)}
            onMarkDonated={onMarkDonated}
            onSetRestockFlag={onSetRestockFlag}
            onRequestExtend={(it) => setExtendingItem(it)}
            onRequestEdit={(it) => setEditingItem(it)}
            onDeleteItem={onDeleteItem}
            onToggleOpened={onToggleOpened}
          />
        ))}
      </div>
    ) : (
      <div className="py-12 px-6 rounded-2xl bg-white border border-dashed border-slate-300 text-center space-y-3">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-[#334155] mx-auto flex items-center justify-center border border-[#E2E8F0]">
          <Inbox className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-[#0F172A]">
            {items.length === 0 ? 'Parlour freezer is empty' : 'No matching ice creams'}
          </h3>
          <p className="text-xs text-[#64748B] max-w-xs mx-auto mt-1">
            {items.length === 0
              ? 'Scan Amul barcodes or quick-pick scooping tubs, bars, cones, kulfis, and milk.'
              : 'Try adjusting your search query, parlour zone, or restock filters.'}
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
                <span>Add Ice Cream</span>
              </button>
              <button
                onClick={() => reSeedSampleData()}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-[#E2E8F0] text-[#0F172A] font-medium text-xs active:scale-95 transition flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#334155]" />
                <span>Load 8 Amul Samples</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedZone('All');
                setSelectedUrgency('all');
                setSelectedRestock('all');
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>
    );

  return (
    <div className={isDesktop ? 'px-6 py-4 space-y-5' : 'pb-28'}>
      {isDesktop ? (
        <div className="grid grid-cols-12 gap-5 items-start">
          {/* Left Column: Summary, Audit, Stock Value, Use First & AI Shortcut */}
          <div className="col-span-12 lg:col-span-4 space-y-4">
            {summaryChips}

            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-[#64748B] block">
                  Active Ice Cream Value
                </span>
                <span className="text-xl font-bold text-[#0F172A] tabular-nums">
                  {settings.currency}
                  {totalInventoryValue.toLocaleString()}
                </span>
              </div>
              {onOpenAssistant && (
                <button
                  type="button"
                  onClick={onOpenAssistant}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-semibold flex items-center gap-1.5 transition active:scale-95 whitespace-nowrap"
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  <span>Ask Parlour AI</span>
                </button>
              )}
            </div>

            {sampleBanner}

            {urgentItems.length > 0 && selectedUrgency === 'all' && (
              <UseFirstCard
                urgentItems={urgentItems}
                onMarkConsumed={onMarkConsumed}
                onExtend={(item) => setExtendingItem(item)}
                noHorizontalMargin
              />
            )}
          </div>

          {/* Right Column: Search, Zone Filters & Ice Cream Grid */}
          <div className="col-span-12 lg:col-span-8 space-y-4">
            {searchAndZoneControls}
            {itemsList}
          </div>
        </div>
      ) : (
        <>
          <div className="px-4 pt-3 pb-2">{summaryChips}</div>

          {sampleBanner && <div className="mx-4 my-2">{sampleBanner}</div>}

          {urgentItems.length > 0 && selectedUrgency === 'all' && (
            <UseFirstCard
              urgentItems={urgentItems}
              onMarkConsumed={onMarkConsumed}
              onExtend={(item) => setExtendingItem(item)}
            />
          )}

          <div className="px-4 mb-3">{searchAndZoneControls}</div>
          <div className="px-4">{itemsList}</div>
        </>
      )}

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
