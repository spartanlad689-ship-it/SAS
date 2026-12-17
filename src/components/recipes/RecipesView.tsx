import React, { useState } from 'react';
import { IceCreamCone, Clock, Flame, ArrowRight, X } from 'lucide-react';
import { PantryItem, RecipeSuggestion, ViewMode } from '../../types';
import { calculateDaysRemaining } from '../../utils/dateUtils';
import confetti from 'canvas-confetti';
import { playSuccessChime } from '../../utils/sound';

interface RecipesViewProps {
  items: PantryItem[];
  viewMode: ViewMode;
  onMarkConsumed: (id: string) => void;
}

const RECIPE_TEMPLATES: RecipeSuggestion[] = [
  {
    id: 'royal_rajbhog_falooda',
    title: 'Royal Amul Rajbhog Falooda',
    difficulty: 'Easy',
    timeMinutes: 6,
    imageEmoji: '🍧',
    description:
      'High-margin signature sundae to move opened Amul Rajbhog / Kesar Pista scoops, chilled milk, and dry fruits.',
    tags: ['Signature', 'Zero Waste', 'High Margin'],
    matchedCategories: [
      'amul_tub_kesar_pista',
      'amul_milk',
      'amul_cream',
      'dry_toppings',
      'syrups_sauces',
    ],
    ingredients: [
      { name: 'Amul Rajbhog / Kesar Pista (2 scoops)', category: 'amul_tub_kesar_pista', amount: '120g' },
      { name: 'Chilled Amul Gold Milk', category: 'amul_milk', amount: '150ml' },
      { name: 'Amul Fresh Cream drizzle', category: 'amul_cream', amount: '2 tbsp', optional: true },
      { name: 'Rose syrup, vermicelli & chia seeds', category: 'syrups_sauces', amount: '2 tbsp' },
      { name: 'Roasted almonds & pistachios', category: 'dry_toppings', amount: '1 tbsp' },
    ],
    instructions: [
      'Layer soaked chia seeds, cooked falooda sev, and rose syrup in a tall parlour glass.',
      'Pour chilled Amul Gold milk up to two-thirds height.',
      'Top generously with 2 scoops of Amul Rajbhog ice cream.',
      'Finish with Amul Fresh Cream drizzle and crushed nuts.',
    ],
  },
  {
    id: 'belgian_hot_fudge_sundae',
    title: 'Belgian Choco Waffle Crunch Bowl',
    difficulty: 'Easy',
    timeMinutes: 5,
    imageEmoji: '🍫',
    description:
      'Turn open Amul Belgian Chocolate tubs, crispy waffle cones, and warm fudge sauce into a quick evening bestseller.',
    tags: ['Bestseller', 'Quick Serve'],
    matchedCategories: [
      'amul_tub_chocolate',
      'amul_tub_vanilla',
      'waffle_cones',
      'syrups_sauces',
      'dry_toppings',
      'amul_cream',
    ],
    ingredients: [
      { name: 'Amul Belgian Chocolate & Vanilla scoops', category: 'amul_tub_chocolate', amount: '2 scoops' },
      { name: 'Crispy Waffle Bowl or broken cone shards', category: 'waffle_cones', amount: '1 bowl' },
      { name: 'Warm Chocolate Fudge Sauce', category: 'syrups_sauces', amount: '30ml' },
      { name: 'Choco chips & roasted nuts', category: 'dry_toppings', amount: '15g' },
    ],
    instructions: [
      'Place a crisp waffle bowl on a serving tray (or line a cup with broken waffle shards).',
      'Scoop 1 Amul Belgian Chocolate and 1 Amul Vanilla Royale firmly into the bowl.',
      'Ladle warm fudge sauce over the scoops and garnish with choco chips.',
    ],
  },
  {
    id: 'alphonso_mango_mastani',
    title: 'Pune-Style Mango Mastani Shake',
    difficulty: 'Easy',
    timeMinutes: 4,
    imageEmoji: '🥭',
    description:
      'Thick, creamy mango shake topped with extra Alphonso scoop & fresh cream to rotate fruit tubs and chilled milk.',
    tags: ['Summer Hit', 'Thick Shake'],
    matchedCategories: [
      'amul_tub_mango',
      'amul_tub_vanilla',
      'amul_milk',
      'amul_cream',
      'fresh_fruits',
      'dry_toppings',
    ],
    ingredients: [
      { name: 'Amul Alphonso Mango (blend + topper scoop)', category: 'amul_tub_mango', amount: '3 scoops' },
      { name: 'Chilled Amul Gold Milk', category: 'amul_milk', amount: '180ml' },
      { name: 'Amul Fresh Cream', category: 'amul_cream', amount: '2 tbsp' },
      { name: 'Chopped nuts / tutti frutti', category: 'dry_toppings', amount: '1 tbsp', optional: true },
    ],
    instructions: [
      'Blend 2 scoops Amul Alphonso Mango, chilled Amul Gold milk, and Amul Fresh Cream until velvety.',
      'Pour into a chilled glass leaving room at the top.',
      'Float 1 solid scoop of Alphonso Mango on top and garnish with nuts.',
    ],
  },
  {
    id: 'butterscotch_caramel_shake',
    title: 'Butterscotch Gold Praline Shake',
    difficulty: 'Easy',
    timeMinutes: 4,
    imageEmoji: '🍮',
    description:
      'Creamy caramel-nut thick shake ideal for using nearing-expiry Amul Gold milk and Butterscotch Gold tubs.',
    tags: ['Thick Shake', 'Customer Favorite'],
    matchedCategories: [
      'amul_tub_butterscotch',
      'amul_tub_vanilla',
      'amul_milk',
      'syrups_sauces',
      'dry_toppings',
    ],
    ingredients: [
      { name: 'Amul Butterscotch Gold', category: 'amul_tub_butterscotch', amount: '2 scoops' },
      { name: 'Chilled Amul Gold Milk', category: 'amul_milk', amount: '200ml' },
      { name: 'Caramel Syrup', category: 'syrups_sauces', amount: '15ml' },
      { name: 'Crushed praline / nuts', category: 'dry_toppings', amount: '1 tbsp' },
    ],
    instructions: [
      'Swirl caramel syrup inside the serving glass.',
      'Blend Amul Butterscotch scoops and chilled milk for 15 seconds until thick.',
      'Pour and top with crunchy praline bits.',
    ],
  },
  {
    id: 'kulfi_rabri_shake',
    title: 'Shahi Kulfi Badam Cooler',
    difficulty: 'Medium',
    timeMinutes: 6,
    imageEmoji: '🍢',
    description:
      'Creative way to repurpose leftover Punjabi Kulfi sticks and Amul Kool Badam bottles into a premium cooler.',
    tags: ['Zero Waste', 'Parlour Special'],
    matchedCategories: [
      'amul_kulfi',
      'amul_kool',
      'amul_milk',
      'amul_tub_kesar_pista',
      'dry_toppings',
    ],
    ingredients: [
      { name: 'Amul Punjabi Kulfi (unsticked)', category: 'amul_kulfi', amount: '2 sticks' },
      { name: 'Amul Kool Badam / Gold Milk', category: 'amul_kool', amount: '1 bottle (180ml)' },
      { name: 'Crushed pistachios & almonds', category: 'dry_toppings', amount: '1 tbsp' },
    ],
    instructions: [
      'Slide 2 Amul Punjabi Kulfis off the wooden sticks into a blender jar.',
      'Add chilled Amul Kool Badam and pulse briefly until rich and frothy.',
      'Serve immediately in a kulhad or tall glass topped with pistachio slivers.',
    ],
  },
];

export const RecipesView: React.FC<RecipesViewProps> = ({
  items,
  viewMode,
  onMarkConsumed,
}) => {
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeSuggestion | null>(null);
  const [usedItemIds, setUsedItemIds] = useState<Record<string, boolean>>({});
  const isDesktop = viewMode === 'desktop';

  const activeItems = items.filter((i) => i.status === 'active');

  const getPantryMatchesForRecipe = (recipe: RecipeSuggestion) => {
    return activeItems.filter((item) => recipe.matchedCategories.includes(item.category));
  };

  const handleCookRecipe = (recipe: RecipeSuggestion) => {
    const matches = getPantryMatchesForRecipe(recipe);
    matches.forEach((item) => {
      if (usedItemIds[item.id] !== false) {
        onMarkConsumed(item.id);
      }
    });

    playSuccessChime();
    confetti({
      particleCount: 70,
      spread: 65,
      origin: { y: 0.6 },
      colors: ['#334155', '#64748B', '#D32F2F', '#94A3B8'],
    });

    setSelectedRecipe(null);
    setUsedItemIds({});
  };

  return (
    <div
      className={
        isDesktop ? 'px-6 py-6 space-y-5' : 'px-4 py-4 max-w-md mx-auto pb-28 space-y-4'
      }
    >
      {/* Header */}
      <div className="flex items-center gap-3 bg-white rounded-2xl p-4 border border-[#E2E8F0]">
        <div className="w-11 h-11 rounded-xl bg-slate-100 border border-[#E2E8F0] flex items-center justify-center shrink-0">
          <IceCreamCone className="w-5 h-5 text-[#334155]" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#0F172A] leading-tight">
            Amul Parlour Sundaes &amp; Shakes
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Counter specials matched to your live freezer &amp; chiller stock
          </p>
        </div>
      </div>

      {/* Recipe list */}
      <div className={isDesktop ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-3'}>
        {RECIPE_TEMPLATES.map((recipe) => {
          const matchedPantryItems = getPantryMatchesForRecipe(recipe);
          const hasMatches = matchedPantryItems.length > 0;

          return (
            <div
              key={recipe.id}
              className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex flex-col justify-between space-y-3"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 text-xl flex items-center justify-center shrink-0 border border-[#E2E8F0]">
                      {recipe.imageEmoji}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F172A] leading-snug">
                        {recipe.title}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-1 text-xs text-[#64748B] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {recipe.timeMinutes} mins
                        </span>
                        <span aria-hidden="true">&middot;</span>
                        <span>{recipe.difficulty}</span>
                      </div>
                    </div>
                  </div>

                  {hasMatches && (
                    <span className="text-[11px] font-semibold text-emerald-700 shrink-0 tabular-nums">
                      {matchedPantryItems.length} in stock
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#64748B] leading-relaxed">
                  {recipe.description}
                </p>

                {hasMatches && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs">
                    <span className="text-[11px] font-semibold text-[#0F172A] block mb-1.5">
                      Matched ice creams in freezer
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {matchedPantryItems.map((item) => {
                        const days = calculateDaysRemaining(item.expiryDate);
                        return (
                          <span
                            key={item.id}
                            className="px-2 py-0.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] font-medium text-[11px] inline-flex items-center gap-1.5 tabular-nums"
                          >
                            <span>{item.name}</span>
                            <span
                              className={`text-[10px] font-semibold ${
                                days <= 2 ? 'text-rose-700' : 'text-[#64748B]'
                              }`}
                            >
                              {days}d
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={() => setSelectedRecipe(recipe)}
                className="w-full min-h-[42px] py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-medium text-xs active:scale-95 transition flex items-center justify-center gap-1.5"
              >
                <span>View Prep &amp; Serve</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Recipe Detail Modal */}
      {selectedRecipe && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 border border-[#E2E8F0] shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{selectedRecipe.imageEmoji}</span>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    {selectedRecipe.title}
                  </h3>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    {selectedRecipe.timeMinutes} mins &middot; {selectedRecipe.difficulty}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedRecipe(null)}
                className="p-2 rounded-lg text-[#64748B] hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-[#0F172A] mb-2">
                  Parlour Ingredients
                </h4>
                <div className="space-y-1.5">
                  {selectedRecipe.ingredients.map((ing, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs"
                    >
                      <span className="text-[#0F172A] font-medium">{ing.name}</span>
                      <span className="text-[#64748B] font-medium tabular-nums">{ing.amount}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-[#0F172A] mb-2">
                  Counter Prep Steps
                </h4>
                <div className="space-y-2.5">
                  {selectedRecipe.instructions.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs text-[#0F172A]">
                      <span className="w-5 h-5 rounded-full bg-slate-100 text-[#1E293B] border border-[#E2E8F0] flex items-center justify-center font-semibold shrink-0 mt-0.5 tabular-nums">
                        {idx + 1}
                      </span>
                      <p className="leading-relaxed text-[#64748B]">{step}</p>
                    </div>
                  ))}
                </div>
              </div>

              {getPantryMatchesForRecipe(selectedRecipe).length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0]">
                  <h4 className="text-xs font-semibold text-[#0F172A] mb-1">
                    Mark matched ice creams as sold
                  </h4>
                  <p className="text-[11px] text-[#64748B] mb-2">
                    Checked batches will be logged as sold in your parlour turnover report.
                  </p>
                  <div className="space-y-1.5">
                    {getPantryMatchesForRecipe(selectedRecipe).map((item) => {
                      const isChecked = usedItemIds[item.id] !== false;
                      return (
                        <label
                          key={item.id}
                          className="flex items-center gap-2.5 text-xs font-medium text-[#0F172A] bg-white p-2.5 rounded-xl border border-[#E2E8F0] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) =>
                              setUsedItemIds((prev) => ({
                                ...prev,
                                [item.id]: e.target.checked,
                              }))
                            }
                            className="rounded text-[#1E293B] focus:ring-slate-400"
                          />
                          <span className="tabular-nums">
                            {item.name} ({item.quantity} {item.unit})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedRecipe(null)}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl border border-[#E2E8F0] bg-slate-50 text-[#334155] font-semibold text-xs hover:bg-slate-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleCookRecipe(selectedRecipe)}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#1E293B] text-white font-semibold text-xs hover:bg-[#0F172A] flex items-center justify-center gap-1.5"
              >
                <Flame className="w-4 h-4 text-slate-300" />
                <span>Serve &amp; Mark Sold</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
