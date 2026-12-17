import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import { PantryItem, RestockFlag, Zone } from '../../types';
import { FOOD_CATEGORIES, PARLOUR_ZONES } from '../../db/categories';
import { useSettings } from '../../hooks/useSettings';

interface EditItemModalProps {
  item: PantryItem | null;
  onClose: () => void;
  onSave: (id: string, updates: Partial<PantryItem>) => void;
}

export const EditItemModal: React.FC<EditItemModalProps> = ({
  item,
  onClose,
  onSave,
}) => {
  const { settings } = useSettings();

  const [name, setName] = useState(item?.name || '');
  const [brand, setBrand] = useState(item?.brand || '');
  const [category, setCategory] = useState(item?.category || 'amul_tub_vanilla');
  const [zone, setZone] = useState<Zone>(item?.zone || 'Deep Freezer');
  const [quantity, setQuantity] = useState(item?.quantity || 1);
  const [unit, setUnit] = useState(item?.unit || 'pcs');
  const [price, setPrice] = useState(item?.price !== undefined ? String(item.price) : '');
  const [expiryDate, setExpiryDate] = useState(item?.expiryDate || '');
  const [restockFlag, setRestockFlag] = useState<RestockFlag>(item?.restockFlag || 'ok');
  const [lowStockThreshold, setLowStockThreshold] = useState(
    item?.lowStockThreshold !== undefined ? String(item.lowStockThreshold) : ''
  );
  const [notes, setNotes] = useState(item?.notes || '');

  if (!item) return null;

  const availableZones: Zone[] = PARLOUR_ZONES.includes(zone as (typeof PARLOUR_ZONES)[number])
    ? PARLOUR_ZONES
    : [...PARLOUR_ZONES, zone];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !expiryDate) return;

    const parsedThreshold =
      lowStockThreshold.trim() !== '' ? Math.max(0, Number(lowStockThreshold)) : undefined;

    onSave(item.id, {
      name: name.trim(),
      brand: brand.trim() || undefined,
      category,
      zone,
      quantity: Number(quantity) || 0,
      unit: unit.trim() || 'pcs',
      price: price.trim() !== '' ? parseFloat(price) : undefined,
      expiryDate,
      restockFlag,
      lowStockThreshold:
        parsedThreshold !== undefined && Number.isFinite(parsedThreshold)
          ? parsedThreshold
          : undefined,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 border border-[#E2E8F0] shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <h3 className="text-base font-bold text-[#0F172A]">Edit Ice Cream Details</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#64748B] hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Ice Cream / Product Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Brand (optional)
            </label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none bg-white"
              >
                {FOOD_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.icon} {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Freezer / Zone
              </label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value as Zone)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none bg-white"
              >
                {availableZones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Quantity
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Unit
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Price ({settings.currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Expiry Date *
              </label>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Restock Status
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'ok', label: 'In Stock' },
                  { id: 'need_more', label: 'Need More' },
                  { id: 'need_to_add', label: 'Need to Add' },
                ] as { id: RestockFlag; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRestockFlag(opt.id)}
                  className={`min-h-[38px] py-1.5 px-2 rounded-xl text-xs font-semibold border transition ${
                    restockFlag === opt.id
                      ? 'bg-[#1E293B] text-white border-[#1E293B]'
                      : 'bg-slate-50 text-[#334155] border-[#E2E8F0] hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Low-Stock Alert Qty (optional)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder={`Default (${settings.lowStockThreshold ?? 1})`}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Notes (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Freezer #2 top rack"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 focus:outline-none"
              />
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
              type="submit"
              className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#1E293B] text-white font-semibold text-xs hover:bg-[#0F172A] transition flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
