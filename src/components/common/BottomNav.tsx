import React from 'react';
import { Refrigerator, Plus, ChefHat, BarChart3 } from 'lucide-react';

export type NavTab = 'pantry' | 'add' | 'recipes' | 'impact';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  urgentCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onTabChange,
  urgentCount,
}) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] pb-safe">
      <div className="max-w-md mx-auto px-4 h-16 flex items-center justify-around relative">
        {/* Pantry Tab */}
        <button
          onClick={() => onTabChange('pantry')}
          className={`flex flex-col items-center justify-center w-16 h-full min-h-[44px] transition-colors relative ${
            activeTab === 'pantry'
              ? 'text-[#0F172A] font-semibold'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
          aria-label="Pantry Dashboard"
        >
          <div className="relative">
            <Refrigerator className="w-5 h-5" />
            {urgentCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-semibold tabular-nums leading-tight">
                {urgentCount}
              </span>
            )}
          </div>
          <span className="text-[11px] mt-1 whitespace-nowrap">Pantry</span>
          {activeTab === 'pantry' && (
            <span className="absolute bottom-1 w-6 h-0.5 rounded-full bg-[#1E293B]" />
          )}
        </button>

        {/* Center Floating Action Button (FAB) for Add */}
        <button
          onClick={() => onTabChange('add')}
          className="-translate-y-3 flex flex-col items-center group active:scale-95 transition-transform"
          aria-label="Add Food Item"
        >
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center border border-[#E2E8F0] shadow-sm transition-colors ${
              activeTab === 'add'
                ? 'bg-[#0F172A] text-white'
                : 'bg-[#1E293B] text-white hover:bg-[#0F172A]'
            }`}
          >
            <Plus className="w-5 h-5 stroke-[2.25]" />
          </div>
          <span
            className={`text-[11px] font-medium mt-0.5 whitespace-nowrap ${
              activeTab === 'add' ? 'text-[#0F172A] font-semibold' : 'text-[#64748B]'
            }`}
          >
            Add
          </span>
        </button>

        {/* Recipes Tab */}
        <button
          onClick={() => onTabChange('recipes')}
          className={`flex flex-col items-center justify-center w-16 h-full min-h-[44px] transition-colors relative ${
            activeTab === 'recipes'
              ? 'text-[#0F172A] font-semibold'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
          aria-label="Zero-Waste Recipes"
        >
          <ChefHat className="w-5 h-5" />
          <span className="text-[11px] mt-1 whitespace-nowrap">Recipes</span>
          {activeTab === 'recipes' && (
            <span className="absolute bottom-1 w-6 h-0.5 rounded-full bg-[#1E293B]" />
          )}
        </button>

        {/* Impact Tab */}
        <button
          onClick={() => onTabChange('impact')}
          className={`flex flex-col items-center justify-center w-16 h-full min-h-[44px] transition-colors relative ${
            activeTab === 'impact'
              ? 'text-[#0F172A] font-semibold'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
          aria-label="Waste Impact & Savings"
        >
          <BarChart3 className="w-5 h-5" />
          <span className="text-[11px] mt-1 whitespace-nowrap">Impact</span>
          {activeTab === 'impact' && (
            <span className="absolute bottom-1 w-6 h-0.5 rounded-full bg-[#1E293B]" />
          )}
        </button>
      </div>
    </nav>
  );
};
