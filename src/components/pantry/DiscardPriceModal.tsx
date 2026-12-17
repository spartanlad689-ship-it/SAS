import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { PantryItem } from '../../types';
import { useSettings } from '../../hooks/useSettings';

interface DiscardPriceModalProps {
  item: PantryItem | null;
  onClose: () => void;
  onConfirmDiscard: (id: string, price?: number) => void;
}

export const DiscardPriceModal: React.FC<DiscardPriceModalProps> = ({
  item,
  onClose,
  onConfirmDiscard,
}) => {
  const { settings } = useSettings();
  const [priceInput, setPriceInput] = useState<string>(
    item?.price !== undefined ? String(item.price) : ''
  );

  if (!item) return null;

  const handleConfirm = () => {
    const parsed = priceInput.trim() !== '' ? parseFloat(priceInput) : undefined;
    onConfirmDiscard(item.id, !isNaN(parsed || NaN) ? parsed : undefined);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 border border-[#E2E8F0] shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2 text-rose-700">
            <Trash2 className="w-4 h-4" />
            <h3 className="text-base font-bold text-[#0F172A]">Mark as Spoiled</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#64748B] hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 space-y-3.5">
          <p className="text-xs text-[#64748B] leading-relaxed">
            Logging spoilage for <strong className="text-[#0F172A]">{item.name}</strong>. What was its estimated cost so we can record it on your Savings page?
          </p>

          <div>
            <label htmlFor="discard-item-cost" className="block text-xs font-semibold text-[#0F172A] mb-1">
              Estimated Cost ({settings.currency})
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] font-semibold text-sm">
                {settings.currency}
              </span>
              <input
                id="discard-item-cost"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                autoFocus
                className="w-full min-h-[44px] pl-8 pr-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl border border-[#E2E8F0] bg-slate-50 text-[#334155] font-semibold text-xs hover:bg-slate-100 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-rose-700 text-white font-semibold text-xs hover:bg-rose-800 transition flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            <span>Confirm Spoiled</span>
          </button>
        </div>
      </div>
    </div>
  );
};
