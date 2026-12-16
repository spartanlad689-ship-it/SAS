import React, { useState } from 'react';
import { ChefHat, Clock, Flame, ArrowRight, X } from 'lucide-react';
import { PantryItem, RecipeSuggestion } from '../../types';
import { calculateDaysRemaining } from '../../utils/dateUtils';
import confetti from 'canvas-confetti';
import { playSuccessChime } from '../../utils/sound';

interface RecipesViewProps {
  items: PantryItem[];
  onMarkConsumed: (id: string) => void;
}

const RECIPE_TEMPLATES: RecipeSuggestion[] = [
  {
    id: 'fridge_stir_fry',
    title: 'Fridgemate Veggie Stir-Fry',
    difficulty: 'Easy',
    timeMinutes: 15,
    imageEmoji: '🍳',
    description: 'The ultimate zero-waste dish for using up any crisp or softening veggies with rice or noodles.',
    tags: ['Quick', 'High Fiber', 'Vegan-friendly'],
    matchedCategories: ['bell_peppers', 'carrots', 'mushrooms', 'cucumbers', 'leafy_greens', 'onions_garlic', 'tofu_tempeh', 'rice_pasta', 'cooking_oil'],
    ingredients: [
      { name: 'Mixed fresh veggies (chopped)', category: 'bell_peppers', amount: '2 cups' },
      { name: 'Garlic or Onion', category: 'onions_garlic', amount: '2 cloves / 1/2 onion' },
      { name: 'Cooked rice or dry noodles', category: 'rice_pasta', amount: '1 cup' },
      { name: 'Soy sauce or seasoning', category: 'sauces_condiments', amount: '2 tbsp', optional: true },
      { name: 'Cooking oil', category: 'cooking_oil', amount: '1 tbsp' },
    ],
    instructions: [
      'Heat oil in a skillet or wok over medium-high heat.',
      'Sauté minced onion and garlic until fragrant (1-2 mins).',
      'Toss in firmer vegetables first (carrots, peppers), then softer greens.',
      'Add cooked rice or noodles with a dash of sauce and stir-fry for 3 minutes.',
      'Serve hot and enjoy a clean fridge!',
    ],
  },
  {
    id: 'zero_waste_omelette',
    title: 'Savory Clear-Out Frittata / Scramble',
    difficulty: 'Easy',
    timeMinutes: 10,
    imageEmoji: '🥚',
    description: 'Use eggs, cheese, milk and expiring veggies or meats to make a fluffy, protein-packed breakfast.',
    tags: ['High Protein', 'Gluten-Free', 'Comfort Food'],
    matchedCategories: ['eggs', 'milk', 'cheese_hard', 'cheese_soft', 'tomatoes', 'leafy_greens', 'deli_meats', 'butter'],
    ingredients: [
      { name: 'Fresh Eggs', category: 'eggs', amount: '2-3 eggs' },
      { name: 'Splash of Milk', category: 'milk', amount: '2 tbsp', optional: true },
      { name: 'Cheese (shredded or crumbled)', category: 'cheese_hard', amount: '1/4 cup' },
      { name: 'Spinach, Tomatoes, or Greens', category: 'leafy_greens', amount: '1/2 cup' },
      { name: 'Butter or Oil', category: 'butter', amount: '1 tsp' },
    ],
    instructions: [
      'Whisk eggs together with a splash of milk, salt, and pepper.',
      'Melt butter in a pan over medium heat; lightly sauté veggies.',
      'Pour egg mixture over veggies and gently fold until soft curds form.',
      'Top with cheese just before taking off heat so it melts thoroughly.',
    ],
  },
  {
    id: 'hearty_pantry_pasta',
    title: 'One-Pot Rustic Pantry Pasta',
    difficulty: 'Easy',
    timeMinutes: 18,
    imageEmoji: '🍝',
    description: 'A comforting Italian-style dinner utilizing pantry pasta, canned tomatoes, garlic and olive oil.',
    tags: ['Pantry Staples', 'Comfort Food', 'Family Friendly'],
    matchedCategories: ['rice_pasta', 'canned_goods', 'tomatoes', 'onions_garlic', 'cheese_hard', 'cooking_oil', 'spices_herbs'],
    ingredients: [
      { name: 'Dry Pasta', category: 'rice_pasta', amount: '200g' },
      { name: 'Canned or fresh tomatoes', category: 'tomatoes', amount: '1 cup / 1 can' },
      { name: 'Garlic and Herbs', category: 'onions_garlic', amount: 'To taste' },
      { name: 'Olive Oil', category: 'cooking_oil', amount: '2 tbsp' },
      { name: 'Parmesan or Cheddar cheese', category: 'cheese_hard', amount: 'For garnish', optional: true },
    ],
    instructions: [
      'Boil pasta in salted water according to package instructions.',
      'In a wide pan, sizzle garlic and chili flakes in olive oil.',
      'Add crushed tomatoes and simmer on low for 8-10 minutes.',
      'Combine drained pasta directly into the sauce; toss with cheese.',
    ],
  },
  {
    id: 'recovery_soup',
    title: 'Leftover Rescue Soup',
    difficulty: 'Medium',
    timeMinutes: 25,
    imageEmoji: '🍲',
    description: 'Transform cooked leftovers, beans, and softening vegetables into a deeply nourishing broth.',
    tags: ['Zero Waste', 'Warm & Cozy', 'Batch Cook'],
    matchedCategories: ['cooked_leftovers', 'canned_goods', 'pulses_lentils', 'carrots', 'potatoes', 'onions_garlic', 'chicken_fresh', 'soups_broths'],
    ingredients: [
      { name: 'Cooked leftovers or broth', category: 'cooked_leftovers', amount: '2 cups' },
      { name: 'Canned beans or lentils', category: 'pulses_lentils', amount: '1 can / cup' },
      { name: 'Diced potatoes or carrots', category: 'potatoes', amount: '1 cup' },
      { name: 'Spices & Herbs', category: 'spices_herbs', amount: '1 tsp' },
    ],
    instructions: [
      'In a soup pot, sauté onions, garlic, and diced root vegetables.',
      'Add beans/lentils, cooked leftovers, and water or stock.',
      'Bring to a boil, then reduce heat and simmer until vegetables are tender.',
      'Season with black pepper and fresh herbs.',
    ],
  },
  {
    id: 'fresh_smoothie_bowl',
    title: 'Ripe Fruit & Yogurt Smoothie Bowl',
    difficulty: 'Easy',
    timeMinutes: 5,
    imageEmoji: '🥣',
    description: 'Perfect for ripe bananas, soft berries, yogurt and plant milk before they turn.',
    tags: ['Fresh', 'No Cooking', 'Nutritious'],
    matchedCategories: ['bananas', 'berries', 'apples', 'yogurt', 'milk', 'plant_milk', 'cereals_oats', 'jam_honey'],
    ingredients: [
      { name: 'Ripe Bananas', category: 'bananas', amount: '1-2 bananas' },
      { name: 'Berries or sliced fruit', category: 'berries', amount: '1/2 cup' },
      { name: 'Yogurt or Milk', category: 'yogurt', amount: '1/2 cup' },
      { name: 'Oats or seeds for crunch', category: 'cereals_oats', amount: '2 tbsp', optional: true },
    ],
    instructions: [
      'Place ripe bananas, berries, and yogurt in a blender.',
      'Blend until thick and silky smooth.',
      'Pour into a bowl and top with oats, nuts, or a drizzle of honey.',
    ],
  },
];

export const RecipesView: React.FC<RecipesViewProps> = ({ items, onMarkConsumed }) => {
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeSuggestion | null>(null);
  const [usedItemIds, setUsedItemIds] = useState<Record<string, boolean>>({});

  const activeItems = items.filter((i) => i.status === 'active');

  const getPantryMatchesForRecipe = (recipe: RecipeSuggestion) => {
    return activeItems.filter((item) =>
      recipe.matchedCategories.includes(item.category)
    );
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
      colors: ['#334155', '#64748B', '#10B981', '#94A3B8'],
    });

    setSelectedRecipe(null);
    setUsedItemIds({});
  };

  return (
    <div className="px-4 py-4 max-w-md mx-auto pb-28 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3 bg-white rounded-2xl p-4 border border-[#E2E8F0]">
        <div className="w-11 h-11 rounded-xl bg-slate-100 border border-[#E2E8F0] flex items-center justify-center shrink-0">
          <ChefHat className="w-5 h-5 text-[#334155]" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#0F172A] leading-tight">
            Zero-Waste Kitchen
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Practical recipes matched to ingredients on hand
          </p>
        </div>
      </div>

      {/* Recipe list */}
      <div className="space-y-3">
        {RECIPE_TEMPLATES.map((recipe) => {
          const matchedPantryItems = getPantryMatchesForRecipe(recipe);
          const hasMatches = matchedPantryItems.length > 0;

          return (
            <div
              key={recipe.id}
              className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-3"
            >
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
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium text-[11px] shrink-0 tabular-nums">
                    {matchedPantryItems.length} in pantry
                  </span>
                )}
              </div>

              <p className="text-xs text-[#64748B] leading-relaxed">
                {recipe.description}
              </p>

              {hasMatches && (
                <div className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs">
                  <span className="text-[11px] font-semibold text-[#0F172A] block mb-1.5">
                    Ingredients in your pantry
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

              <button
                onClick={() => setSelectedRecipe(recipe)}
                className="w-full min-h-[42px] py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-medium text-xs active:scale-95 transition flex items-center justify-center gap-1.5"
              >
                <span>View Recipe &amp; Cook</span>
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
                  Ingredients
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
                  Preparation Steps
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
                    Check off items used from pantry
                  </h4>
                  <p className="text-[11px] text-[#64748B] mb-2">
                    Marking as cooked updates checked items to consumed.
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
                          <span className="tabular-nums">{item.name} ({item.quantity} {item.unit})</span>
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
                <span>Mark as Cooked</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
