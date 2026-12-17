import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  TrendingUp,
  Award,
  Trash2,
  Flame,
  Leaf,
  Droplets,
} from 'lucide-react';
import { PantryItem, ViewMode } from '../../types';
import { useSettings } from '../../hooks/useSettings';

interface ImpactViewProps {
  allItems: PantryItem[];
  viewMode: ViewMode;
}

export const ImpactView: React.FC<ImpactViewProps> = ({ allItems, viewMode }) => {
  const { settings } = useSettings();
  const [timeframe, setTimeframe] = useState<'month' | 'all'>('month');
  const isDesktop = viewMode === 'desktop';

  const currentMonthStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const relevantItems = useMemo(() => {
    if (timeframe === 'month') {
      return allItems.filter((i) => {
        const dateStr = i.statusAt || i.addedAt;
        return dateStr && dateStr.startsWith(currentMonthStr);
      });
    }
    return allItems;
  }, [allItems, timeframe, currentMonthStr]);

  const consumedItems = useMemo(
    () => relevantItems.filter((i) => i.status === 'consumed'),
    [relevantItems]
  );
  const discardedItems = useMemo(
    () => relevantItems.filter((i) => i.status === 'discarded'),
    [relevantItems]
  );
  const donatedItems = useMemo(
    () => relevantItems.filter((i) => i.status === 'donated'),
    [relevantItems]
  );

  const totalActioned = consumedItems.length + discardedItems.length + donatedItems.length;
  const saveRate =
    totalActioned > 0
      ? Math.round(((consumedItems.length + donatedItems.length) / totalActioned) * 100)
      : 100;

  const moneyWasted = useMemo(() => {
    return discardedItems.reduce((acc, curr) => acc + (curr.price || 0), 0);
  }, [discardedItems]);

  const moneySaved = useMemo(() => {
    return (
      consumedItems.reduce((acc, curr) => acc + (curr.price || 0), 0) +
      donatedItems.reduce((acc, curr) => acc + (curr.price || 0), 0)
    );
  }, [consumedItems, donatedItems]);

  const streakDays = useMemo(() => {
    const discardedDates = new Set(
      allItems
        .filter((i) => i.status === 'discarded' && i.statusAt)
        .map((i) => i.statusAt!.slice(0, 10))
    );

    let streak = 0;
    const now = new Date();
    for (let i = 0; i < 30; i++) {
      const checkDate = new Date(now);
      checkDate.setDate(now.getDate() - i);
      const iso = checkDate.toISOString().slice(0, 10);
      if (discardedDates.has(iso)) {
        break;
      }
      streak++;
    }
    return streak;
  }, [allItems]);

  const chartData = useMemo(() => {
    const weeks: Record<string, { name: string; consumed: number; wasted: number }> = {};
    const now = new Date();

    for (let w = 3; w >= 0; w--) {
      const label = `Week ${4 - w}`;
      weeks[w] = { name: label, consumed: 0, wasted: 0 };
    }

    allItems.forEach((item) => {
      if (!item.statusAt) return;
      const itemDate = new Date(item.statusAt);
      const diffDays = Math.floor((now.getTime() - itemDate.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays >= 0 && diffDays < 28) {
        const bucket = Math.floor(diffDays / 7);
        const targetKey = 3 - bucket;
        if (weeks[targetKey]) {
          if (item.status === 'consumed' || item.status === 'donated') {
            weeks[targetKey].consumed += 1;
          } else if (item.status === 'discarded') {
            weeks[targetKey].wasted += 1;
          }
        }
      }
    });

    return Object.values(weeks);
  }, [allItems]);

  const co2SavedKg = Math.round(consumedItems.length * 2.1);
  const waterSavedLiters = Math.round(consumedItems.length * 520);

  return (
    <div
      className={
        isDesktop ? 'px-6 py-6 space-y-5' : 'px-4 py-4 max-w-md mx-auto pb-28 space-y-4'
      }
    >
      {/* Header & Timeframe switch */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#0F172A] tracking-tight">
            Parlour Savings &amp; Shrinkage
          </h2>
            <p className="text-xs text-[#64748B]">
              Ice creams sold on time vs freezer spoilage
            </p>
          </div>

          <div className="flex bg-slate-100 border border-[#E2E8F0] p-0.5 rounded-xl text-xs font-medium">
            <button
              onClick={() => setTimeframe('month')}
              className={`min-h-[34px] px-3 py-1 rounded-lg transition ${
                timeframe === 'month'
                  ? 'bg-white text-[#0F172A] font-semibold shadow-2xs border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              This Month
            </button>
            <button
              onClick={() => setTimeframe('all')}
              className={`min-h-[34px] px-3 py-1 rounded-lg transition ${
                timeframe === 'all'
                  ? 'bg-white text-[#0F172A] font-semibold shadow-2xs border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              All Time
            </button>
          </div>
        </div>

        <div className={isDesktop ? 'grid grid-cols-12 gap-5 items-start' : 'space-y-4'}>
          <div className={isDesktop ? 'col-span-5 space-y-4' : 'space-y-4'}>
            {/* Streak & Save-Rate Summary Card */}
            <div className="rounded-2xl bg-white text-[#0F172A] p-4.5 border border-[#E2E8F0]">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-slate-100 border border-[#E2E8F0]">
                    <Flame className="w-5 h-5 text-[#334155]" />
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[#64748B] block">
                      Zero-Shrinkage Streak
                    </span>
                    <h3 className="text-xl font-bold text-[#0F172A] leading-tight tabular-nums">
                      {streakDays} {streakDays === 1 ? 'Day' : 'Days'}
                    </h3>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[11px] font-medium text-[#64748B] block">
                    Sell-Through Rate
                  </span>
                  <span className="text-xl font-bold text-[#0F172A] leading-tight tabular-nums">
                    {saveRate}%
                  </span>
                </div>
              </div>

              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-[#334155] h-full rounded-full transition-all duration-500"
                  style={{ width: `${saveRate}%` }}
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between text-xs text-[#64748B] tabular-nums">
                <span>{consumedItems.length + donatedItems.length} ice creams sold</span>
                <span>{discardedItems.length} spoiled</span>
              </div>
            </div>

            {/* Money Metrics */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[#64748B]">Freezer Spoilage</span>
                  <div className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                    <Trash2 className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div className="text-xl font-bold text-[#0F172A] tabular-nums">
                  {settings.currency}
                  {moneyWasted.toFixed(2)}
                </div>
                <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                  {discardedItems.length} spoiled batches
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[#64748B]">Value Sold</span>
                  <div className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                    <TrendingUp className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div className="text-xl font-bold text-[#0F172A] tabular-nums">
                  {settings.currency}
                  {moneySaved.toFixed(2)}
                </div>
                <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                  {consumedItems.length} sold on time
                </p>
              </div>
            </div>

            {/* Eco-Impact Savings Card */}
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-3">
              <div className="flex items-center gap-2 text-[#0F172A] font-semibold text-xs">
                <Award className="w-4 h-4 text-[#475569]" />
                <span>Dairy Sustainability Impact</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-[#E2E8F0]">
                  <div className="p-2 rounded-lg bg-white border border-[#E2E8F0] text-emerald-700">
                    <Leaf className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[#64748B] text-[11px] block">CO₂ Prevented</span>
                    <strong className="text-[#0F172A] text-sm font-bold tabular-nums">
                      ~{co2SavedKg} kg
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-[#E2E8F0]">
                  <div className="p-2 rounded-lg bg-white border border-[#E2E8F0] text-[#334155]">
                    <Droplets className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[#64748B] text-[11px] block">Water Saved</span>
                    <strong className="text-[#0F172A] text-sm font-bold tabular-nums">
                      ~{waterSavedLiters} L
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recharts Bar Chart */}
          <div className={isDesktop ? 'col-span-7' : ''}>
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#0F172A]">
                  Weekly Ice Cream Turnover (Last 4 Weeks)
                </h3>
                <span className="text-xs text-[#64748B]">Batches</span>
              </div>

              <div className={isDesktop ? 'w-full h-80' : 'w-full h-52'}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderRadius: '10px',
                        color: '#0F172A',
                        fontSize: '12px',
                        border: '1px solid #E2E8F0',
                        boxShadow: '0 4px 6px -1px rgba(15, 23, 42, 0.08)',
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px', paddingTop: '8px', color: '#64748B' }}
                      iconType="circle"
                    />
                    <Bar
                      dataKey="consumed"
                      name="Sold on time"
                      fill="#334155"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar dataKey="wasted" name="Spoiled" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
