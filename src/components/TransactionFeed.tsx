'use client';

import { ArrowDownLeft, ArrowUpRight, PackagePlus, Receipt } from 'lucide-react';
import type { Transaction } from '@/types';

interface TransactionFeedProps {
  transactions: Transaction[];
}
function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return '';
  }
}

export default function TransactionFeed({ transactions }: TransactionFeedProps) {
  const recent = transactions.slice(0, 6);

  if (recent.length === 0) return null;

  return (
    <section className="rounded-3xl border border-warmborder bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Recent Ledger
        </h2>
        <span className="text-xs font-bold text-slate-400">
          {transactions.length}
        </span>
      </div>

      <div className="space-y-2.5">
        {recent.map((tx) => {
          const isUdhar = tx.intent === 'sale_udhar';
          const isCash = tx.intent === 'sale_cash';
          const isPayment = tx.intent === 'udhar_payment';
          const isRestock = tx.intent === 'stock_restock';

          const badgeClass = isUdhar
            ? 'bg-amber-100 text-saffronBrand'
            : isCash || isPayment
              ? 'bg-emerald-100 text-emeraldBrand'
              : 'bg-sky-100 text-sky-700';

          const badgeLabel = isUdhar
            ? 'Udhar'
            : isCash
              ? 'Cash'
              : isPayment
                ? 'Paid'
                : 'Restock';

          const itemSummary =
            tx.items.length > 0
              ? tx.items.map((i) => `${i.quantity}${i.unit} ${i.name}`).join(', ')
              : tx.customerName ?? 'Entry';

          return (
            <div
              key={tx.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-warmborder/70 bg-canvas px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}>
                  {isUdhar && <ArrowUpRight className="h-4 w-4" />}
                  {isCash && <Receipt className="h-4 w-4" />}
                  {isPayment && <ArrowDownLeft className="h-4 w-4" />}
                  {isRestock && <PackagePlus className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-ink">
                    {tx.customerName ? `${tx.customerName} · ` : ''}
                    {itemSummary}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                    <span>{formatShortTime(tx.timestamp)}</span>
                    {(isUdhar || isCash) && <span>· GST {tx.gstSlab}%</span>}
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p className="text-sm font-extrabold text-ink">
                  {isRestock
                    ? `+${tx.items[0]?.quantity ?? 0}${tx.items[0]?.unit ?? ''}`
                    : `₹${Math.round(tx.amount)}`}
                </p>
                <span className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${badgeClass}`}>
                  {badgeLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}