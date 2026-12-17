import React, { useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { LowStockMatch } from '../../utils/lowStockAlerts';

interface LowStockAlertBannerProps {
  matches: LowStockMatch[];
  threshold: number;
  onOpenTextModal: () => void;
}

export const LowStockAlertBanner: React.FC<LowStockAlertBannerProps> = ({
  matches,
  threshold,
  onOpenTextModal,
}) => {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || matches.length === 0) return null;

  const outOfStockCount = matches.filter((m) => m.reason === 'out_of_stock').length;
  const previewNames = matches
    .slice(0, 2)
    .map((m) => `${m.item.name} (${m.item.quantity} ${m.item.unit})`)
    .join(', ');

  return (
    <div className="mx-4 mt-3 mb-1 rounded-xl bg-white border border-[#E2E8F0] p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 shrink-0 mt-0.5">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-[#0F172A]">
              Low Stock &mdash; Text Owner &amp; Manager
            </h4>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed tabular-nums">
              <span className="font-semibold text-[#0F172A]">
                {matches.length} ice {matches.length === 1 ? 'cream' : 'creams'}
              </span>{' '}
              &le; {threshold} {threshold === 1 ? 'unit' : 'units'}
              {outOfStockCount > 0 && (
                <span className="text-rose-700 font-semibold">
                  {' '}
                  ({outOfStockCount} out of stock)
                </span>
              )}
              {' · '}
              {previewNames}
              {matches.length > 2 ? ` +${matches.length - 2} more` : ''}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenTextModal}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-95 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Text Owner / Manager</span>
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition shrink-0"
          aria-label="Dismiss low stock alert"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
