import React, { useState } from 'react';
import { X, Calendar, Check } from 'lucide-react';
import { PantryItem } from '../../types';
import { addDaysToDate, formatDateDisplay, getTodayIso } from '../../utils/dateUtils';
import { useSettings } from '../../hooks/useSettings';

interface ExtendExpiryModalProps {
  item: PantryItem | null;
  onClose: () => void;
  onExtend: (id: string, newDate: string) => void;
}

export const ExtendExpiryModal: React.FC<ExtendExpiryModalProps> = ({
  item,
  onClose,
  onExtend,
}) => {
  const { settings } = useSettings();
  const [selectedDate, setSelectedDate] = useState<string>(
    item ? addDaysToDate(item.expiryDate, 3) : getTodayIso()
  );

  if (!item) return null;

  const quickAdds = [
    { label: '+2 Days', days: 2 },
    { label: '+5 Days', days: 5 },
    { label: '+1 Week', days: 7 },
    { label: '+2 Weeks', days: 14 },
    { label: '+1 Month', days: 30 },
  ];

  const handleApplyQuickAdd = (days: number) => {
    const base = item.expiryDate < getTodayIso() ? getTodayIso() : item.expiryDate;
    setSelectedDate(addDaysToDate(base, days));
  };

  const handleConfirm = () => {
    if (!selectedDate) return;
    onExtend(item.id, selectedDate);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 border border-[#E2E8F0] shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-base font-bold text-[#0F172A]">Extend Expiry Date</h3>
            <p className="text-xs text-[#64748B] truncate max-w-[240px]">{item.name}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#64748B] hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 space-y-4">
          <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-xl border border-[#E2E8F0] tabular-nums">
            <div>
              <span className="text-[#64748B] block">Current Expiry</span>
              <span className="font-semibold text-[#0F172A]">
                {formatDateDisplay(item.expiryDate, settings.dateFormat)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[#64748B] block">New Expiry</span>
              <span className="font-bold text-[#0F172A] text-sm">
                {formatDateDisplay(selectedDate, settings.dateFormat)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-2">
              Quick Extension
            </label>
            <div className="grid grid-cols-3 gap-2">
              {quickAdds.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => handleApplyQuickAdd(q.days)}
                  className="min-h-[40px] py-2 px-2 rounded-xl text-xs font-medium bg-slate-50 text-[#334155] hover:bg-slate-100 border border-[#E2E8F0] active:scale-95 transition"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="custom-expiry-date" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Or pick custom date:
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="custom-expiry-date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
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
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#1E293B] text-white font-semibold text-xs hover:bg-[#0F172A] transition flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>Save Date</span>
          </button>
        </div>
      </div>
    </div>
  );
};
