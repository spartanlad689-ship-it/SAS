import React from 'react';
import { Check, Clock, AlertCircle } from 'lucide-react';
import { PantryItem } from '../../types';
import { getExpiryStatus } from '../../utils/dateUtils';
import { getCategoryById } from '../../db/categories';

interface UseFirstCardProps {
  urgentItems: PantryItem[];
  onMarkConsumed: (id: string) => void;
  onExtend: (item: PantryItem) => void;
  noHorizontalMargin?: boolean;
}

export const UseFirstCard: React.FC<UseFirstCardProps> = ({
  urgentItems,
  onMarkConsumed,
  onExtend,
  noHorizontalMargin = false,
}) => {
  const topThree = urgentItems.slice(0, 3);

  if (topThree.length === 0) return null;

  return (
    <div
      className={`${
        noHorizontalMargin ? '' : 'mx-4 mb-4'
      } rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden`}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A] leading-tight">
              Scoop &amp; Serve First
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Priority ice creams expiring soonest
            </p>
          </div>
        </div>
        <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
          Top {topThree.length}
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {topThree.map((item) => {
          const status = getExpiryStatus(item.expiryDate);
          const cat = getCategoryById(item.category);

          return (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2.5 px-4 py-2.5 bg-white hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 text-lg overflow-hidden border border-[#E2E8F0]">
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
                  <h4 className="text-xs font-semibold text-[#0F172A] truncate leading-tight">
                    {item.name}
                  </h4>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[#64748B]">
                    <span>{item.zone}</span>
                    <span aria-hidden="true">&middot;</span>
                    <span className="font-medium text-rose-700 tabular-nums">
                      {status.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick actions */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => onExtend(item)}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition"
                  title="Extend expiry"
                  aria-label="Extend expiry"
                >
                  <Clock className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onMarkConsumed(item.id)}
                  className="min-h-[36px] flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-[#E2E8F0] text-[#0F172A] font-semibold text-xs transition active:scale-95"
                  title="Mark Sold"
                  aria-label="Mark Sold"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.25]" />
                  <span>Sold</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
