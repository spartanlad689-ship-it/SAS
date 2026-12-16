import React, { useState } from 'react';
import {
  Check,
  Trash2,
  HeartHandshake,
  Clock,
  Edit2,
  MoreVertical,
  Calendar,
  AlertTriangle,
  Lock,
  Unlock,
} from 'lucide-react';
import { PantryItem } from '../../types';
import { getExpiryStatus, formatDateDisplay } from '../../utils/dateUtils';
import { getCategoryById } from '../../db/categories';
import { useSettings } from '../../hooks/useSettings';

interface ItemCardProps {
  item: PantryItem;
  onMarkConsumed: (id: string) => void;
  onRequestDiscard: (item: PantryItem) => void;
  onMarkDonated: (id: string) => void;
  onRequestExtend: (item: PantryItem) => void;
  onRequestEdit: (item: PantryItem) => void;
  onDeleteItem: (id: string) => void;
  onToggleOpened: (id: string) => void;
}

export const ItemCard: React.FC<ItemCardProps> = ({
  item,
  onMarkConsumed,
  onRequestDiscard,
  onMarkDonated,
  onRequestExtend,
  onRequestEdit,
  onDeleteItem,
  onToggleOpened,
}) => {
  const { settings } = useSettings();
  const [menuOpen, setMenuOpen] = useState(false);
  const status = getExpiryStatus(item.expiryDate);
  const cat = getCategoryById(item.category);

  return (
    <div className="relative rounded-2xl bg-white border border-[#E2E8F0] transition-colors">
      <div className="p-4">
        {/* Header row: thumbnail/emoji + name/metadata + more menu */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-3 min-w-0">
            {/* Visual thumbnail */}
            <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 text-xl overflow-hidden border border-[#E2E8F0]">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <span>{cat.icon}</span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[#0F172A] truncate leading-snug">
                  {item.name}
                </h3>
                {item.opened && (
                  <span className="text-[11px] font-medium text-amber-700">
                    &middot; Opened
                  </span>
                )}
              </div>

              {item.brand && (
                <p className="text-xs text-[#64748B] truncate leading-snug mt-0.5">
                  {item.brand}
                </p>
              )}

              {/* Unboxed clean metadata with typographic separators */}
              <div className="flex items-center gap-1.5 mt-1 text-xs text-[#64748B] flex-wrap tabular-nums">
                <span className="font-medium text-[#0F172A]">
                  {item.quantity} {item.unit}
                </span>
                <span aria-hidden="true">&middot;</span>
                <span>{item.zone}</span>
                {item.price !== undefined && item.price > 0 && (
                  <>
                    <span aria-hidden="true">&middot;</span>
                    <span>
                      {settings.currency}{item.price.toFixed(2)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* More menu button */}
          <div className="relative shrink-0">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition"
              aria-label="Options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-10 z-30 w-44 rounded-xl bg-white shadow-lg border border-[#E2E8F0] p-1 text-xs text-[#0F172A]">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestEdit(item);
                    }}
                    className="w-full min-h-[40px] flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 font-medium transition text-left"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-[#64748B]" />
                    <span>Edit details</span>
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestExtend(item);
                    }}
                    className="w-full min-h-[40px] flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 font-medium transition text-left"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#334155]" />
                    <span>Extend date</span>
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onMarkDonated(item.id);
                    }}
                    className="w-full min-h-[40px] flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 font-medium transition text-left text-[#334155]"
                  >
                    <HeartHandshake className="w-3.5 h-3.5 text-[#334155]" />
                    <span>Mark as Donated</span>
                  </button>
                  <div className="h-px bg-slate-100 my-1" />
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onDeleteItem(item.id);
                    }}
                    className="w-full min-h-[40px] flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-rose-50 text-rose-700 font-medium transition text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Delete item</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Expiry status bar & Opened toggle */}
        <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border tabular-nums ${status.colorClass.badge}`}
            >
              {status.daysRemaining <= 2 && (
                <AlertTriangle className="w-3 h-3 stroke-[2]" />
              )}
              <span>{status.label}</span>
            </span>

            <span className="text-xs text-[#64748B] flex items-center gap-1 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {formatDateDisplay(item.expiryDate, settings.dateFormat)}
            </span>
          </div>

          {/* "Opened" toggle button */}
          <button
            onClick={() => onToggleOpened(item.id)}
            title={
              item.opened
                ? `Opened: shelf life adjusted to ${cat.openedShelfLifeDays} days`
                : `Click to mark opened (${cat.openedShelfLifeDays} days opened life)`
            }
            className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition active:scale-95 ${
              item.opened
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-slate-50 text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
            }`}
          >
            {item.opened ? (
              <Unlock className="w-3.5 h-3.5 text-amber-700" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>{item.opened ? 'Opened' : 'Sealed'}</span>
          </button>
        </div>

        {/* Primary Action Row: Consumed | Discard | Extend */}
        <div className="mt-3 flex items-center gap-2">
          <button
            onClick={() => onMarkConsumed(item.id)}
            className="flex-1 min-h-[42px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-medium text-xs active:scale-95 transition"
            title="Mark as Consumed"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>Consumed</span>
          </button>

          <button
            onClick={() => onRequestDiscard(item)}
            className="min-h-[42px] flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl bg-slate-50 hover:bg-rose-50 text-[#334155] hover:text-rose-700 border border-[#E2E8F0] hover:border-rose-200 font-medium text-xs active:scale-95 transition"
            title="Mark as Discarded"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Discard</span>
          </button>

          <button
            onClick={() => onRequestExtend(item)}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-slate-50 hover:bg-slate-100 text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0] active:scale-95 transition"
            title="Extend expiry date"
            aria-label="Extend expiry"
          >
            <Clock className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
