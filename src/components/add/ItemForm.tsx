import React, { useState } from 'react';
import { Calendar, Sparkles, Check } from 'lucide-react';
import { Zone } from '../../types';
import { FOOD_CATEGORIES, PARLOUR_ZONES, getCategoryById } from '../../db/categories';
import { addDaysToDate, getTodayIso, formatDateDisplay } from '../../utils/dateUtils';
import { useSettings } from '../../hooks/useSettings';

export interface ItemFormData {
  name: string;
  brand?: string;
  barcode?: string;
  imageUrl?: string;
  category: string;
  zone: Zone;
  quantity: number;
  unit: string;
  price?: number;
  expiryDate: string;
  notes?: string;
}

interface ItemFormProps {
  initialData?: Partial<ItemFormData>;
  onSave: (data: ItemFormData) => void;
  onCancel?: () => void;
}

export const ItemForm: React.FC<ItemFormProps> = ({
  initialData,
  onSave,
  onCancel,
}) => {
  const { settings } = useSettings();

  const defaultCatId = initialData?.category || 'amul_tub_vanilla';

  const [name, setName] = useState(initialData?.name || '');
  const [brand, setBrand] = useState(initialData?.brand ?? 'Amul');
  const [barcode, setBarcode] = useState(initialData?.barcode || '');
  const [imageUrl, setImageUrl] = useState(initialData?.imageUrl || '');
  const [category, setCategory] = useState(defaultCatId);
  const [zone, setZone] = useState<Zone>(
    initialData?.zone || getCategoryById(defaultCatId).recommendedZone
  );
  const [quantity, setQuantity] = useState<number>(initialData?.quantity || 1);
  const [unit, setUnit] = useState(initialData?.unit || 'tub');
  const [price, setPrice] = useState(
    initialData?.price !== undefined ? String(initialData.price) : ''
  );

  const [expiryDate, setExpiryDate] = useState<string>(() => {
    if (initialData?.expiryDate) return initialData.expiryDate;
    const cat = getCategoryById(defaultCatId);
    return addDaysToDate(getTodayIso(), cat.defaultShelfLifeDays);
  });

  const [notes, setNotes] = useState(initialData?.notes || '');

  const availableZones: Zone[] = PARLOUR_ZONES.includes(zone as (typeof PARLOUR_ZONES)[number])
    ? PARLOUR_ZONES
    : [...PARLOUR_ZONES, zone];

  const handleCategoryChange = (newCatId: string) => {
    setCategory(newCatId);
    const cat = getCategoryById(newCatId);
    setZone(cat.recommendedZone);
  };

  const handleApplyDefaultShelfLife = () => {
    const cat = getCategoryById(category);
    setExpiryDate(addDaysToDate(getTodayIso(), cat.defaultShelfLifeDays));
  };

  const handleQuickAddDays = (days: number) => {
    setExpiryDate(addDaysToDate(getTodayIso(), days));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !expiryDate) return;

    onSave({
      name: name.trim(),
      brand: brand.trim() || undefined,
      barcode: barcode.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      category,
      zone,
      quantity: Number(quantity) || 1,
      unit: unit.trim() || 'pcs',
      price: price.trim() !== '' ? parseFloat(price) : undefined,
      expiryDate,
      notes: notes.trim() || undefined,
    });
  };

  const currentCat = getCategoryById(category);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {imageUrl && (
        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-[#E2E8F0]">
          <img
            src={imageUrl}
            alt={name}
            className="w-12 h-12 rounded-lg object-cover bg-white border border-[#E2E8F0]"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-emerald-700">
              Product matched
            </span>
            <p className="text-xs font-semibold text-[#0F172A] truncate mt-0.5">{name}</p>
            {barcode && <p className="text-[11px] text-[#64748B] font-mono">Barcode: {barcode}</p>}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="item-name-input" className="block text-xs font-semibold text-[#0F172A] mb-1">
          Ice Cream / Flavour Name *
        </label>
        <input
          id="item-name-input"
          type="text"
          required
          placeholder="e.g. Amul Rajbhog 4L Tub, Tricone Choco, Punjabi Kulfi"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm font-medium text-[#0F172A] placeholder:text-slate-400 focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="brand-name-input" className="block text-xs font-semibold text-[#0F172A] mb-1">
            Brand (optional)
          </label>
          <input
            id="brand-name-input"
            type="text"
            placeholder="e.g. Amul"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder:text-slate-400 focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="barcode-num-input" className="block text-xs font-semibold text-[#0F172A] mb-1">
            Barcode (optional)
          </label>
          <input
            id="barcode-num-input"
            type="text"
            placeholder="Barcode digits"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-mono text-[#0F172A] placeholder:text-slate-400 focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="category-select" className="block text-xs font-semibold text-[#0F172A] mb-1">
            Ice Cream Category
          </label>
          <select
            id="category-select"
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none bg-white"
          >
            {FOOD_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.icon} {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="zone-select" className="block text-xs font-semibold text-[#0F172A] mb-1">
            Freezer / Zone
          </label>
          <select
            id="zone-select"
            value={zone}
            onChange={(e) => setZone(e.target.value as Zone)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none bg-white"
          >
            {availableZones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label htmlFor="item-qty-input" className="block text-xs font-semibold text-[#0F172A] mb-1">
            Quantity
          </label>
          <input
            id="item-qty-input"
            type="number"
            min="0.1"
            step="any"
            value={quantity}
            onChange={(e) => setQuantity(parseFloat(e.target.value) || 1)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="item-unit-input" className="block text-xs font-semibold text-[#0F172A] mb-1">
            Unit
          </label>
          <input
            id="item-unit-input"
            type="text"
            placeholder="tub, pcs, L"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="item-price-input" className="block text-xs font-semibold text-[#0F172A] mb-1">
            Stock Value ({settings.currency})
          </label>
          <input
            id="item-price-input"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none tabular-nums"
          />
        </div>
      </div>

      <div>
        <label htmlFor="item-notes-input" className="block text-xs font-semibold text-[#0F172A] mb-1">
          Batch / Cabinet Notes (optional)
        </label>
        <input
          id="item-notes-input"
          type="text"
          placeholder="e.g. Freezer #2 top rack, weekend rush stock"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder:text-slate-400 focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
        />
      </div>

      {/* Expiry Date Section */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-2.5">
        <div className="flex items-center justify-between">
          <label htmlFor="item-expiry-date-input" className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#475569]" />
            <span>Expiry / Best Before *</span>
          </label>
          <span className="text-xs font-semibold text-[#334155] tabular-nums">
            {formatDateDisplay(expiryDate, settings.dateFormat)}
          </span>
        </div>

        <input
          id="item-expiry-date-input"
          type="date"
          required
          value={expiryDate}
          onChange={(e) => setExpiryDate(e.target.value)}
          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
        />

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-medium text-[#64748B] mr-1">Quick:</span>
          {[
            { label: '+3d', days: 3 },
            { label: '+1w', days: 7 },
            { label: '+2w', days: 14 },
            { label: '+1m', days: 30 },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={() => handleQuickAddDays(btn.days)}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium bg-white text-[#334155] border border-[#E2E8F0] hover:bg-slate-100 active:scale-95 transition"
            >
              {btn.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleApplyDefaultShelfLife}
            className="ml-auto min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#1E293B] text-white hover:bg-[#0F172A] active:scale-95 transition flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" />
            <span>Default ({currentCat.defaultShelfLifeDays}d)</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] py-3 px-4 rounded-xl border border-[#E2E8F0] bg-slate-50 text-[#334155] font-semibold text-xs hover:bg-slate-100 transition"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="flex-1 min-h-[44px] py-3 px-4 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-semibold text-xs active:scale-95 transition flex items-center justify-center gap-1.5"
        >
          <Check className="w-4 h-4 stroke-[2.25]" />
          <span>Save Ice Cream</span>
        </button>
      </div>
    </form>
  );
};
