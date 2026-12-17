import React, { useState } from 'react';
import { AlertTriangle, ChevronRight, X } from 'lucide-react';
import { PantryItem } from '../../types';
import { calculateDaysRemaining } from '../../utils/dateUtils';

interface InAppExpiryBannerProps {
  items: PantryItem[];
  reminderDays: number;
  onFilterUrgent: () => void;
}

export const InAppExpiryBanner: React.FC<InAppExpiryBannerProps> = ({
  items,
  reminderDays,
  onFilterUrgent,
}) => {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const urgentItems = items.filter((item) => {
    if (item.status !== 'active') return false;
    const days = calculateDaysRemaining(item.expiryDate);
    return days <= reminderDays;
  });

  if (urgentItems.length === 0) return null;

  const expiredCount = urgentItems.filter((i) => calculateDaysRemaining(i.expiryDate) < 0).length;
  const expiringSoonCount = urgentItems.length - expiredCount;

  return (
    <div className="mx-4 mt-3 mb-1 rounded-xl bg-white border border-[#E2E8F0] p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-[#0F172A]">
              Parlour Ice Cream Expiry Reminder
            </h4>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
              {expiredCount > 0 ? (
                <>
                  <span className="font-semibold text-rose-700 tabular-nums">{expiredCount} expired</span>
                  {expiringSoonCount > 0 && (
                    <span>
                      {' '}and <span className="font-semibold text-amber-700 tabular-nums">{expiringSoonCount}</span> expiring within {reminderDays}d.
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="font-semibold text-amber-700 tabular-nums">{urgentItems.length} ice creams</span> expiring within {reminderDays} days.
                </>
              )}
            </p>
            <button
              onClick={onFilterUrgent}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#1E293B] hover:text-[#0F172A] underline decoration-slate-300 underline-offset-2"
            >
              <span>Review urgent ice creams</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <button
          onClick={() => setDismissed(true)}
          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition"
          aria-label="Dismiss banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
