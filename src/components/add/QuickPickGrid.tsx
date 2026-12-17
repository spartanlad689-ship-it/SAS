import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { COMMON_QUICK_PICKS, getCategoryById } from '../../db/categories';
import { ViewMode, Zone } from '../../types';

export interface QuickPickSelection {
  name: string;
  category: string;
  zone: Zone;
  quantity: number;
  unit: string;
}

interface QuickPickGridProps {
  onSelect: (selection: QuickPickSelection) => void;
  viewMode?: ViewMode;
}

export const QuickPickGrid: React.FC<QuickPickGridProps> = ({
  onSelect,
  viewMode = 'mobile',
}) => {
  const [search, setSearch] = useState('');

  const filtered = COMMON_QUICK_PICKS.filter((item) =>
    item.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Filter Amul tubs, cones, kulfi, shakes..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full min-h-[44px] pl-9 pr-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
        />
      </div>

      <div
        className={
          viewMode === 'desktop'
            ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5'
            : 'grid grid-cols-2 gap-2.5'
        }
      >
        {filtered.map((item) => {
          const cat = getCategoryById(item.category);
          return (
            <button
              key={item.id}
              onClick={() =>
                onSelect({
                  name: item.name,
                  category: item.category,
                  zone: item.zone,
                  quantity: item.qty,
                  unit: item.unit,
                })
              }
              className="p-3 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] hover:border-slate-300 text-left transition-colors active:scale-95 group"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-2xl group-hover:scale-110 transition-transform">
                  {item.icon}
                </span>
                <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                  {cat.defaultShelfLifeDays}d
                </span>
              </div>
              <h4 className="text-xs font-semibold text-[#0F172A] truncate">
                {item.name}
              </h4>
              <p className="text-[11px] text-[#64748B] truncate mt-0.5 tabular-nums">
                {item.zone} &middot; {item.qty} {item.unit}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
