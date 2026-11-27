'use client';

import { Download, Volume2 } from 'lucide-react';
import type { GstSlab, Transaction } from '@/types';

interface GstTabProps {
  transactions: Transaction[];
  onExportCsv: () => void;
  onSpeakSummary: () => void;
}

const SLABS: GstSlab[] = [0, 5, 12, 18];

const SLAB_BADGE: Record<GstSlab, string> = {
  0: 'bg-emerald-100 text-emeraldBrand',
  5: 'bg-sky-100 text-sky-700',
  12: 'bg-amber-100 text-saffronBrand',
  18: 'bg-violet-100 text-violet-700',
};

export default function GstTab({
  transactions,
  onExportCsv,
  onSpeakSummary,
}: GstTabProps) {
  const salesTx = transactions.filter(
    (tx) => tx.intent === 'sale_cash' || tx.intent === 'sale_udhar'
  );

  const slabTotals = SLABS.map((slab) => {
    const matched = salesTx.filter((tx) => tx.gstSlab === slab);
    const gross = matched.reduce((sum, tx) => sum + tx.amount, 0);
    const tax = matched.reduce((sum, tx) => sum + tx.gstAmount, 0);
    const hsnSet = Array.from(new Set(matched.map((tx) => tx.hsn).filter(Boolean)));
    return {
      slab,
      gross,
      tax,
      count: matched.length,
      hsnLabel: hsnSet.length > 0 ? hsnSet.join(', ') : '—',
    };
  });

  const totalSales = salesTx.reduce((sum, tx) => sum + tx.amount, 0);
  const totalGst = salesTx.reduce((sum, tx) => sum + tx.gstAmount, 0);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-warmborder bg-surface p-3.5 shadow-sm">
          <p className="text-xs font-bold text-slate-500">{"Today's Sales"}</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">
            ₹{Math.round(totalSales).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5">
          <p className="text-xs font-bold text-emeraldBrand">GST Total</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">
            ₹{totalGst.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="divide-y divide-warmborder rounded-3xl border border-warmborder bg-surface shadow-sm">
        {slabTotals.map((row) => (
          <div
            key={row.slab}
            className="flex items-center justify-between gap-3 px-4 py-3.5"
          >
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex w-12 justify-center rounded-xl px-2 py-1 text-xs font-extrabold ${SLAB_BADGE[row.slab]}`}
              >
                {row.slab}%
              </span>
              <div>
                <p className="text-sm font-bold text-ink">
                  ₹{Math.round(row.gross).toLocaleString('en-IN')}
                </p>
                <p className="text-xs font-semibold text-slate-500">
                  HSN {row.hsnLabel}
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="text-sm font-extrabold text-ink">
                ₹{row.tax.toFixed(2)}
              </p>
              <p className="text-[11px] font-semibold text-slate-400">
                {row.count} {row.count === 1 ? 'bill' : 'bills'}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onSpeakSummary}
          className="flex items-center justify-center gap-2 rounded-2xl bg-emeraldBrand px-4 py-3 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-emerald-700"
        >
          <Volume2 className="h-4 w-4" />
          <span>Speak Summary</span>
        </button>

        <button
          type="button"
          onClick={onExportCsv}
          className="flex items-center justify-center gap-2 rounded-2xl border border-warmborder bg-surface px-4 py-3 text-xs font-extrabold text-ink shadow-sm transition-colors hover:bg-canvas"
        >
          <Download className="h-4 w-4" />
          <span>Export CSV</span>
        </button>
      </div>
    </div>
  );
}