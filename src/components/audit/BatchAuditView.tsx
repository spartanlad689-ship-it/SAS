import React, { useEffect, useMemo, useState } from 'react';
import {
  Sun,
  Moon,
  Check,
  CheckCheck,
  Minus,
  Plus,
  ClipboardCheck,
  Copy,
  AlertTriangle,
  PackagePlus,
  ArrowLeft,
  History,
  Unlock,
  Lock,
  FileSpreadsheet,
  FileText,
  MessageSquare,
} from 'lucide-react';
import {
  AuditShift,
  BatchAuditEntry,
  BatchAuditLog,
  PantryItem,
  RestockFlag,
  ViewMode,
  Zone,
} from '../../types';
import { getCategoryById } from '../../db/categories';
import { calculateDaysRemaining } from '../../utils/dateUtils';
import { exportParlourAsExcel, exportRestockAsCsv } from '../../utils/exportImport';

interface BatchAuditViewProps {
  items: PantryItem[];
  recentAudits: BatchAuditLog[];
  viewMode: ViewMode;
  onCommitAudit: (params: {
    shift: AuditShift;
    scopeLabel: string;
    entries: BatchAuditEntry[];
  }) => Promise<BatchAuditLog>;
  onQuickAddFromAudit: (prefill: {
    name: string;
    category: string;
    zone: Zone;
    unit: string;
  }) => void;
  onBackToStock: () => void;
  onOpenLowStockAlert?: () => void;
}

type AuditScope = 'tubs_bars' | 'tubs' | 'bars_cones' | 'all';
type AuditRowFilter = 'all' | 'unchecked' | 'restock';

interface DraftAuditRow {
  actualQty: number;
  restockFlag: RestockFlag;
  opened: boolean;
  checked: boolean;
}

const TUB_CATEGORIES = new Set([
  'amul_tub_vanilla',
  'amul_tub_chocolate',
  'amul_tub_kesar_pista',
  'amul_tub_mango',
  'amul_tub_butterscotch',
  'amul_family_packs',
  'ice_cream',
]);

const BAR_CONE_CATEGORIES = new Set([
  'amul_sticks',
  'amul_kulfi',
  'amul_cones',
  'amul_cups',
]);

const SCOPE_LABELS: Record<AuditScope, string> = {
  tubs_bars: 'Freezer Tubs & Bars',
  tubs: 'Scooping Tubs & Bricks',
  bars_cones: 'Ice Cream Bars & Cones',
  all: 'All Parlour Ice Creams',
};

function getDefaultShift(): AuditShift {
  const hour = new Date().getHours();
  return hour < 15 ? 'morning' : 'evening';
}

export const BatchAuditView: React.FC<BatchAuditViewProps> = ({
  items,
  recentAudits,
  viewMode,
  onCommitAudit,
  onQuickAddFromAudit,
  onBackToStock,
  onOpenLowStockAlert,
}) => {
  const isDesktop = viewMode === 'desktop';

  const [shift, setShift] = useState<AuditShift>(getDefaultShift);
  const [scope, setScope] = useState<AuditScope>('tubs_bars');
  const [zoneFilter, setZoneFilter] = useState<Zone | 'All'>('All');
  const [rowFilter, setRowFilter] = useState<AuditRowFilter>('all');
  const [drafts, setDrafts] = useState<Record<string, DraftAuditRow>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [completedLog, setCompletedLog] = useState<BatchAuditLog | null>(null);
  const [copiedOrder, setCopiedOrder] = useState(false);

  // Sync incoming active ice creams into draft state without wiping edited counts
  useEffect(() => {
    setDrafts((prev) => {
      const next: Record<string, DraftAuditRow> = {};
      for (const item of items) {
        if (prev[item.id]) {
          next[item.id] = prev[item.id];
        } else {
          next[item.id] = {
            actualQty: item.quantity,
            restockFlag: item.restockFlag || 'ok',
            opened: item.opened,
            checked: false,
          };
        }
      }
      return next;
    });
  }, [items]);

  // Filter active stock into selected audit scope (default: all freezer tubs & ice cream bars)
  const scopedItems = useMemo(() => {
    return items.filter((item) => {
      const cat = getCategoryById(item.category);
      const isTub = TUB_CATEGORIES.has(item.category) || cat.group === 'Scooping Tubs';
      const isBarOrCone =
        BAR_CONE_CATEGORIES.has(item.category) || cat.group === 'Novelties & Cones';
      const inFreezerZone =
        item.zone === 'Deep Freezer' ||
        item.zone === 'Scooping Cabinet' ||
        item.zone === 'Freezer';

      if (scope === 'tubs_bars' && !(isTub || isBarOrCone || inFreezerZone)) {
        return false;
      }
      if (scope === 'tubs' && !isTub) {
        return false;
      }
      if (scope === 'bars_cones' && !isBarOrCone) {
        return false;
      }
      if (zoneFilter !== 'All' && item.zone !== zoneFilter) {
        return false;
      }
      return true;
    });
  }, [items, scope, zoneFilter]);

  const visibleItems = useMemo(() => {
    return scopedItems.filter((item) => {
      const d = drafts[item.id];
      if (!d) return true;
      if (rowFilter === 'unchecked') return !d.checked;
      if (rowFilter === 'restock') {
        return d.restockFlag === 'need_more' || d.restockFlag === 'need_to_add';
      }
      return true;
    });
  }, [scopedItems, drafts, rowFilter]);

  const auditStats = useMemo(() => {
    let checkedCount = 0;
    let totalUnitsSold = 0;
    let needMoreCount = 0;
    let needToAddCount = 0;

    for (const item of scopedItems) {
      const d = drafts[item.id];
      if (!d) continue;
      if (d.checked) checkedCount++;
      if (d.actualQty < item.quantity) {
        totalUnitsSold += Number((item.quantity - d.actualQty).toFixed(2));
      }
      if (d.restockFlag === 'need_more') needMoreCount++;
      if (d.restockFlag === 'need_to_add') needToAddCount++;
    }

    return {
      total: scopedItems.length,
      checkedCount,
      totalUnitsSold,
      needMoreCount,
      needToAddCount,
    };
  }, [scopedItems, drafts]);

  const updateRow = (id: string, patch: Partial<DraftAuditRow>) => {
    setCompletedLog(null);
    setDrafts((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: {
          ...current,
          ...patch,
          checked: patch.checked !== undefined ? patch.checked : true,
        },
      };
    });
  };

  const handleStepQty = (item: PantryItem, delta: number) => {
    const current = drafts[item.id];
    if (!current) return;
    const nextQty = Math.max(0, Number((current.actualQty + delta).toFixed(2)));
    let nextFlag = current.restockFlag;
    if (nextQty === 0) {
      nextFlag = 'need_to_add';
    } else if (nextQty <= 1 && current.restockFlag === 'ok') {
      nextFlag = 'need_more';
    }
    updateRow(item.id, {
      actualQty: nextQty,
      restockFlag: nextFlag,
      checked: true,
    });
  };

  const handleSetQtyInput = (item: PantryItem, raw: string) => {
    const parsed = raw === '' ? 0 : Math.max(0, parseFloat(raw));
    const safeQty = Number.isFinite(parsed) ? parsed : 0;
    const current = drafts[item.id];
    let nextFlag = current?.restockFlag || 'ok';
    if (safeQty === 0) {
      nextFlag = 'need_to_add';
    } else if (safeQty <= 1 && nextFlag === 'ok') {
      nextFlag = 'need_more';
    }
    updateRow(item.id, {
      actualQty: safeQty,
      restockFlag: nextFlag,
      checked: true,
    });
  };

  const handleMarkAllVerified = () => {
    setCompletedLog(null);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const item of scopedItems) {
        const cur = next[item.id];
        if (cur) {
          next[item.id] = { ...cur, checked: true };
        }
      }
      return next;
    });
  };

  const handleCommit = async () => {
    if (scopedItems.length === 0 || isSaving) return;

    const targetItems = scopedItems.filter((item) => drafts[item.id]?.checked);
    const itemsToCommit = targetItems.length > 0 ? targetItems : scopedItems;

    const entries: BatchAuditEntry[] = itemsToCommit.map((item) => {
      const d = drafts[item.id] || {
        actualQty: item.quantity,
        restockFlag: item.restockFlag || 'ok',
        opened: item.opened,
        checked: true,
      };
      const diff = Number((item.quantity - d.actualQty).toFixed(2));
      return {
        itemId: item.id,
        name: item.name,
        category: item.category,
        zone: item.zone,
        unit: item.unit,
        expectedQty: item.quantity,
        actualQty: d.actualQty,
        soldQty: diff > 0 ? diff : 0,
        addedQty: diff < 0 ? Math.abs(diff) : 0,
        restockFlag: d.actualQty <= 0 && d.restockFlag === 'ok' ? 'need_to_add' : d.restockFlag,
        opened: d.opened,
      };
    });

    setIsSaving(true);
    try {
      const log = await onCommitAudit({
        shift,
        scopeLabel: SCOPE_LABELS[scope],
        entries,
      });
      setCompletedLog(log);
      setDrafts((prev) => {
        const next = { ...prev };
        for (const entry of entries) {
          if (next[entry.itemId]) {
            next[entry.itemId] = {
              ...next[entry.itemId],
              checked: false,
            };
          }
        }
        return next;
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Active & just-audited ice creams needing stock
  const restockList = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        category: string;
        zone: Zone;
        unit: string;
        qty: number;
        flag: RestockFlag;
      }
    >();

    for (const item of items) {
      const d = drafts[item.id];
      const flag = d ? d.restockFlag : item.restockFlag || 'ok';
      const qty = d ? d.actualQty : item.quantity;
      if (flag === 'need_more' || flag === 'need_to_add' || qty <= 0) {
        map.set(item.id, {
          id: item.id,
          name: item.name,
          category: item.category,
          zone: item.zone,
          unit: item.unit,
          qty,
          flag: qty <= 0 && flag === 'ok' ? 'need_to_add' : flag,
        });
      }
    }

    if (completedLog) {
      for (const entry of completedLog.entries) {
        if (entry.restockFlag === 'need_more' || entry.restockFlag === 'need_to_add') {
          map.set(entry.itemId, {
            id: entry.itemId,
            name: entry.name,
            category: entry.category,
            zone: entry.zone,
            unit: entry.unit,
            qty: entry.actualQty,
            flag: entry.restockFlag,
          });
        }
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.flag === b.flag ? a.name.localeCompare(b.name) : a.flag === 'need_to_add' ? -1 : 1
    );
  }, [items, drafts, completedLog]);

  const handleCopyRestockOrder = async () => {
    if (restockList.length === 0) return;
    const shiftTitle = shift === 'morning' ? 'Morning Opening' : 'Evening Closing';
    const lines = [
      `Amul Parlour Restock List (${shiftTitle} Audit - ${new Date().toLocaleDateString()})`,
      ...restockList.map((r) => {
        const tag = r.flag === 'need_to_add' ? 'NEED TO ADD' : 'NEED MORE';
        return `- [${tag}] ${r.name} (${r.zone}, currently ${r.qty} ${r.unit})`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedOrder(true);
      window.setTimeout(() => setCopiedOrder(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const shiftAndScopeCard = (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {!isDesktop && (
              <button
                type="button"
                onClick={onBackToStock}
                className="min-w-[36px] min-h-[36px] -ml-1 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100"
                aria-label="Back to Ice Creams"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-base font-bold text-[#0F172A] tracking-tight">
              Batch Stock Audit
            </h2>
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            {shift === 'morning'
              ? 'Morning check: verify freezer tubs and ice cream bars before counter opens.'
              : 'Evening check: count closing tubs & bars, record sold stock, and flag restocks.'}
          </p>
        </div>
      </div>

      {/* Shift Switch: Morning vs Evening */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => setShift('morning')}
          className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
            shift === 'morning'
              ? 'bg-white text-[#0F172A] shadow-2xs border border-[#E2E8F0]'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <Sun className="w-4 h-4 text-amber-600" />
          <span>Morning Check</span>
        </button>
        <button
          type="button"
          onClick={() => setShift('evening')}
          className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
            shift === 'evening'
              ? 'bg-white text-[#0F172A] shadow-2xs border border-[#E2E8F0]'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <Moon className="w-4 h-4 text-[#334155]" />
          <span>Evening Check</span>
        </button>
      </div>

      {/* Category Scope */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-[#64748B] block">Audit Scope</span>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'tubs_bars', label: 'Tubs & Bars' },
              { id: 'tubs', label: 'Tubs Only' },
              { id: 'bars_cones', label: 'Bars & Cones' },
              { id: 'all', label: 'All Ice Creams' },
            ] as { id: AuditScope; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setScope(opt.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition ${
                scope === opt.id
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-slate-50 text-[#64748B] border border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Audit Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
        <div className="p-2.5 rounded-xl bg-slate-50 border border-[#E2E8F0]">
          <span className="text-[11px] text-[#64748B] block">Checked</span>
          <span className="text-base font-bold text-[#0F172A] tabular-nums">
            {auditStats.checkedCount}/{auditStats.total}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-50 border border-[#E2E8F0]">
          <span className="text-[11px] text-[#64748B] block">Sold</span>
          <span className="text-base font-bold text-[#0F172A] tabular-nums">
            {auditStats.totalUnitsSold}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200">
          <span className="text-[11px] text-amber-800 block">Need More</span>
          <span className="text-base font-bold text-amber-900 tabular-nums">
            {auditStats.needMoreCount}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200">
          <span className="text-[11px] text-rose-800 block">Need to Add</span>
          <span className="text-base font-bold text-rose-900 tabular-nums">
            {auditStats.needToAddCount}
          </span>
        </div>
      </div>

      {/* Commit Action */}
      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <button
          type="button"
          onClick={handleMarkAllVerified}
          disabled={scopedItems.length === 0}
          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-slate-50 hover:bg-slate-100 text-[#0F172A] text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-40 whitespace-nowrap"
        >
          <CheckCheck className="w-4 h-4 text-[#334155]" />
          <span>Mark All Checked</span>
        </button>

        <button
          type="button"
          onClick={handleCommit}
          disabled={scopedItems.length === 0 || isSaving}
          className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-95 disabled:opacity-40 whitespace-nowrap"
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>
            {isSaving
              ? 'Saving Audit...'
              : auditStats.checkedCount > 0
                ? `Save ${shift === 'morning' ? 'Morning' : 'Evening'} Audit (${auditStats.checkedCount})`
                : `Save ${shift === 'morning' ? 'Morning' : 'Evening'} Audit (${scopedItems.length})`}
          </span>
        </button>
      </div>
    </div>
  );

  const restockAndHistoryPanel = (
    <div className="space-y-4">
      {completedLog && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
              <Check className="w-4 h-4" />
              <span>
                {completedLog.shift === 'morning' ? 'Morning' : 'Evening'} Audit Saved
              </span>
            </div>
            {onOpenLowStockAlert &&
              completedLog.needMoreCount + completedLog.needToAddCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenLowStockAlert}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Text Low Stock</span>
                </button>
              )}
          </div>
          <p className="text-xs text-emerald-800 tabular-nums">
            Checked {completedLog.checkedCount} ice creams &middot; {completedLog.totalUnitsSold}{' '}
            units marked sold &middot; {completedLog.needMoreCount} need more &middot;{' '}
            {completedLog.needToAddCount} need to add.
          </p>
        </div>
      )}

      {/* Need More & Need to Add Reorder List */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Need to Add &amp; Need More
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Amul distributor restock queue from freezer checks
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {onOpenLowStockAlert && (
              <button
                type="button"
                onClick={onOpenLowStockAlert}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Text</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => exportParlourAsExcel(items, recentAudits)}
              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[11px] font-semibold text-[#0F172A] flex items-center gap-1 transition whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#334155]" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => exportRestockAsCsv(items)}
              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[11px] font-semibold text-[#0F172A] flex items-center gap-1 transition whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-[#334155]" />
              <span>CSV</span>
            </button>
            {restockList.length > 0 && (
              <button
                type="button"
                onClick={handleCopyRestockOrder}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[11px] font-semibold text-[#0F172A] flex items-center gap-1 transition whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5 text-[#334155]" />
                <span>{copiedOrder ? 'Copied!' : 'Copy'}</span>
              </button>
            )}
          </div>
        </div>

        {restockList.length === 0 ? (
          <p className="text-xs text-[#64748B] py-3">
            No ice creams flagged as Need More or Need to Add yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {restockList.map((entry) => (
              <div
                key={entry.id}
                className="py-2.5 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#0F172A] truncate">
                      {entry.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                    <span
                      className={`font-semibold ${
                        entry.flag === 'need_to_add' ? 'text-rose-700' : 'text-amber-700'
                      }`}
                    >
                      {entry.flag === 'need_to_add' ? 'Need to Add' : 'Need More'}
                    </span>
                    <span aria-hidden="true">&middot;</span>
                    <span>{entry.zone}</span>
                    <span aria-hidden="true">&middot;</span>
                    <span>
                      {entry.qty} {entry.unit} left
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onQuickAddFromAudit({
                      name: entry.name,
                      category: entry.category,
                      zone: entry.zone,
                      unit: entry.unit,
                    })
                  }
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>Add Batch</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Morning & Evening Audits */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#475569]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">Recent Shift Audits</h3>
        </div>

        {recentAudits.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            No completed audits yet. Save your first morning or evening count above.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentAudits.slice(0, 6).map((audit) => (
              <div
                key={audit.id}
                className="py-2 flex items-center justify-between gap-2 text-xs tabular-nums"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[#0F172A] capitalize">
                    {audit.shift} Audit
                  </span>
                  <span className="text-[#64748B] ml-1.5">
                    &middot; {audit.scopeLabel}
                  </span>
                  <p className="text-[11px] text-[#64748B]">
                    {new Date(audit.completedAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                <div className="text-right shrink-0 text-[11px] text-[#64748B]">
                  <span className="font-semibold text-[#0F172A] block">
                    {audit.totalUnitsSold} sold
                  </span>
                  <span>
                    {audit.needMoreCount + audit.needToAddCount} restock
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const auditChecklistRows = (
    <div className="space-y-3">
      {/* Row Filters: Zone & Status */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['All', 'Deep Freezer', 'Scooping Cabinet', 'Chiller'] as (Zone | 'All')[]).map(
            (z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition ${
                  zoneFilter === z
                    ? 'bg-[#1E293B] text-white'
                    : 'bg-white text-[#64748B] border border-[#E2E8F0] hover:text-[#0F172A]'
                }`}
              >
                {z === 'All' ? 'All Freezers' : z}
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 border border-[#E2E8F0]">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'unchecked', label: 'Unchecked' },
              { id: 'restock', label: 'Restock' },
            ] as { id: AuditRowFilter; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRowFilter(f.id)}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                rowFilter === f.id
                  ? 'bg-white text-[#0F172A] shadow-2xs border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ice Cream Audit List */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#0F172A]">
            No ice creams match this audit filter
          </p>
          <p className="text-xs text-[#64748B]">
            Switch audit scope to &ldquo;All Ice Creams&rdquo; or add freezer tubs &amp; ice cream bars first.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleItems.map((item) => {
            const cat = getCategoryById(item.category);
            const draft = drafts[item.id] || {
              actualQty: item.quantity,
              restockFlag: item.restockFlag || 'ok',
              opened: item.opened,
              checked: false,
            };
            const diff = Number((draft.actualQty - item.quantity).toFixed(2));
            const days = calculateDaysRemaining(item.expiryDate);

            return (
              <div
                key={item.id}
                className={`rounded-2xl bg-white border p-3.5 transition-colors ${
                  draft.checked ? 'border-slate-400' : 'border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  {/* Product info */}
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-lg shrink-0">
                      {cat.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-semibold text-[#0F172A] truncate">
                          {item.name}
                        </h4>
                        {draft.checked && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <Check className="w-3.5 h-3.5" />
                            <span>Checked</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-xs text-[#64748B] flex-wrap tabular-nums">
                        <span>{item.zone}</span>
                        <span aria-hidden="true">&middot;</span>
                        <span>
                          Expected {item.quantity} {item.unit}
                        </span>
                        <span aria-hidden="true">&middot;</span>
                        <span className={days <= 2 ? 'text-rose-700 font-semibold' : ''}>
                          {days < 0 ? 'Expired' : days === 0 ? 'Expires today' : `${days}d left`}
                        </span>
                        {days <= 2 && <AlertTriangle className="w-3 h-3 text-rose-600" />}
                      </div>
                    </div>
                  </div>

                  {/* Opened / Sealed toggle */}
                  <button
                    type="button"
                    onClick={() => updateRow(item.id, { opened: !draft.opened })}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 border transition whitespace-nowrap shrink-0 ${
                      draft.opened
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-slate-50 border-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    {draft.opened ? (
                      <Unlock className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    <span>{draft.opened ? 'Opened' : 'Sealed'}</span>
                  </button>
                </div>

                {/* Count Stepper + Delta + Quick Parlour Flags */}
                <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStepQty(item, -1)}
                      className="min-w-[42px] min-h-[42px] rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] active:scale-95 transition"
                      aria-label={`Decrease ${item.name} count`}
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={draft.actualQty}
                        onChange={(e) => handleSetQtyInput(item, e.target.value)}
                        aria-label={`Actual count for ${item.name}`}
                        className="w-16 min-h-[42px] px-2 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-center text-sm font-bold text-[#0F172A] tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                      />
                      <span className="text-xs text-[#64748B]">{item.unit}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStepQty(item, 1)}
                      className="min-w-[42px] min-h-[42px] rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] active:scale-95 transition"
                      aria-label={`Increase ${item.name} count`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>

                    {/* Delta badge text */}
                    <div className="ml-1 text-xs font-semibold tabular-nums whitespace-nowrap">
                      {diff < 0 ? (
                        <span className="text-emerald-700">
                          {Math.abs(diff)} {item.unit} sold
                        </span>
                      ) : diff > 0 ? (
                        <span className="text-[#334155]">
                          +{diff} {item.unit} added
                        </span>
                      ) : draft.checked ? (
                        <span className="text-[#64748B]">Matched</span>
                      ) : null}
                    </div>
                  </div>

                  {/* Quick 1-Tap Status Buttons: In Stock | Sold Out | Need More | Need to Add */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        updateRow(item.id, {
                          restockFlag: 'ok',
                          checked: true,
                        })
                      }
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap ${
                        draft.checked && draft.restockFlag === 'ok' && draft.actualQty > 0
                          ? 'bg-[#1E293B] text-white border-[#1E293B]'
                          : 'bg-slate-50 text-[#334155] border-[#E2E8F0] hover:bg-slate-100'
                      }`}
                    >
                      In Stock
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateRow(item.id, {
                          actualQty: 0,
                          restockFlag: 'need_to_add',
                          checked: true,
                        })
                      }
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap ${
                        draft.actualQty === 0
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-50 text-[#334155] border-[#E2E8F0] hover:bg-slate-100'
                      }`}
                    >
                      Sold Out (0)
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateRow(item.id, {
                          restockFlag: 'need_more',
                          checked: true,
                        })
                      }
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap ${
                        draft.restockFlag === 'need_more'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-amber-50/70 text-amber-800 border-amber-200 hover:bg-amber-100/70'
                      }`}
                    >
                      Need More
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateRow(item.id, {
                          restockFlag: 'need_to_add',
                          checked: true,
                        })
                      }
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap ${
                        draft.restockFlag === 'need_to_add'
                          ? 'bg-rose-700 text-white border-rose-700'
                          : 'bg-rose-50/70 text-rose-800 border-rose-200 hover:bg-rose-100/70'
                      }`}
                    >
                      Need to Add
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  if (isDesktop) {
    return (
      <div className="px-6 py-6 grid grid-cols-12 gap-5 items-start">
        <div className="col-span-12 lg:col-span-5 space-y-4">
          {shiftAndScopeCard}
          {restockAndHistoryPanel}
        </div>
        <div className="col-span-12 lg:col-span-7">{auditChecklistRows}</div>
      </div>
    );
  }

  return (
    <div className="px-4 py-4 pb-28 space-y-4">
      {shiftAndScopeCard}
      {auditChecklistRows}
      {restockAndHistoryPanel}
    </div>
  );
};
