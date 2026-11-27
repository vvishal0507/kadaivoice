'use client';

import { AlertCircle, Plus } from 'lucide-react';
import type { InventoryItem } from '@/types';

interface StockTabProps {
  inventory: InventoryItem[];
  onQuickRestock: (skuId: string, delta: number) => void;
}

const CATEGORY_DOT: Record<InventoryItem['category'], string> = {
  grains: 'bg-amber-500',
  oil: 'bg-yellow-500',
  dairy: 'bg-sky-500',
  pantry: 'bg-emerald-500',
  personal: 'bg-violet-500',
};

export default function StockTab({ inventory, onQuickRestock }: StockTabProps) {
  const lowCount = inventory.filter((i) => i.stock <= i.reorderLevel).length;
  const sorted = [...inventory].sort((a, b) => {
    const aLow = a.stock <= a.reorderLevel ? 0 : 1;
    const bLow = b.stock <= b.reorderLevel ? 0 : 1;
    if (aLow !== bLow) return aLow - bLow;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-warmborder bg-surface p-3.5 shadow-sm">
          <p className="text-xs font-bold text-slate-500">Total SKUs</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">{inventory.length}</p>
        </div>

        <div
          className={`rounded-2xl border p-3.5 shadow-sm ${
            lowCount > 0
              ? 'border-red-200 bg-red-50/70'
              : 'border-emerald-200 bg-emerald-50/70'
          }`}
        >
          <p className={`text-xs font-bold ${lowCount > 0 ? 'text-coralBrand' : 'text-emeraldBrand'}`}>
            Low Stock
          </p>
          <p className="mt-1 text-2xl font-extrabold text-ink">{lowCount}</p>
        </div>
      </div>

      <div className="divide-y divide-warmborder rounded-3xl border border-warmborder bg-surface shadow-sm">
        {sorted.map((item) => {
          const isLow = item.stock <= item.reorderLevel;
          const formattedStock = Number.isInteger(item.stock)
            ? String(item.stock)
            : item.stock.toFixed(1);

          return (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 px-4 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${CATEGORY_DOT[item.category]}`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-bold text-ink">{item.name}</p>
                    {isLow && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-extrabold text-coralBrand">
                        <AlertCircle className="h-3 w-3" />
                        Low
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-slate-500">
                    ₹{item.price}/{item.unit} · GST {item.gstSlab}%
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`text-sm font-extrabold ${
                    isLow ? 'text-coralBrand' : 'text-emeraldBrand'
                  }`}
                >
                  {formattedStock} {item.unit}
                </span>
                <button
                  type="button"
                  onClick={() => onQuickRestock(item.id, 5)}
                  aria-label={`Restock ${item.name}`}
                  className="inline-flex items-center gap-0.5 rounded-xl border border-warmborder bg-canvas px-2.5 py-1.5 text-xs font-bold text-ink transition-colors hover:border-emeraldBrand hover:bg-emerald-50 hover:text-emeraldBrand"
                >
                  <Plus className="h-3 w-3" />
                  <span>5</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}