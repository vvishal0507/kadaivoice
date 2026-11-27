'use client';

import { CheckCircle2, MessageCircle } from 'lucide-react';
import type { Customer, ResolvedLanguage } from '@/types';

interface UdharTabProps {
  customers: Customer[];
  totalUdhar: number;
  todayCash: number;
  language: ResolvedLanguage;
  shopName: string;
  shopUpiId: string;
  onSettleCustomer: (customerId: string) => void;
}

function buildWhatsAppReminderUrl(
  customer: Customer,
  lang: ResolvedLanguage,
  shopName: string,
  shopUpiId: string
): string {
  const amount = Math.round(customer.balance);
  const upiLink = `upi://pay?pa=${encodeURIComponent(shopUpiId)}&pn=${encodeURIComponent(shopName)}&am=${amount}&cu=INR`;

  let message = `Vanakkam ${customer.name}, ${shopName} pending balance: Rs.${amount}. Pay via UPI: ${upiLink}`;
  if (lang === 'ta') {
    message = `வணக்கம் ${customer.name}, ${shopName} பாக்கி தொகை ₹${amount}. UPI மூலம் செலுத்த: ${upiLink}`;
  } else if (lang === 'hi') {
    message = `नमस्ते ${customer.name}, ${shopName} का बकाया ₹${amount} है। UPI से भुगतान करें: ${upiLink}`;
  }

  const digits = customer.phone.replace(/\D/g, '');
  const phoneWithCode = digits.startsWith('91') ? digits : `91${digits}`;
  return `https://wa.me/${phoneWithCode}?text=${encodeURIComponent(message)}`;
}

export default function UdharTab({
  customers,
  totalUdhar,
  todayCash,
  language,
  shopName,
  shopUpiId,
  onSettleCustomer,
}: UdharTabProps) {
  const sortedCustomers = [...customers].sort((a, b) => b.balance - a.balance);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3.5">
          <p className="text-xs font-bold text-saffronBrand">Total Udhar</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink">
            ₹{Math.round(totalUdhar).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5">
          <p className="text-xs font-bold text-emeraldBrand">{"Today's Cash"}</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink">
            ₹{Math.round(todayCash).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className="divide-y divide-warmborder rounded-3xl border border-warmborder bg-surface shadow-sm">
        {sortedCustomers.map((customer) => {
          const hasDue = customer.balance > 0;
          const initial = customer.name.charAt(0).toUpperCase();
          const whatsappHref = buildWhatsAppReminderUrl(customer, language, shopName, shopUpiId);

          return (
            <div
              key={customer.id}
              className="flex items-center justify-between gap-2 px-4 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold ${
                    hasDue
                      ? 'bg-amber-100 text-saffronBrand'
                      : 'bg-emerald-100 text-emeraldBrand'
                  }`}
                >
                  {initial}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{customer.name}</p>
                  <p
                    className={`text-base font-extrabold ${
                      hasDue ? 'text-saffronBrand' : 'text-emeraldBrand'
                    }`}
                  >
                    {hasDue ? `₹${Math.round(customer.balance).toLocaleString('en-IN')}` : 'Settled'}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {hasDue ? (
                  <>
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emeraldBrand transition-colors hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Remind</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onSettleCustomer(customer.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-ink px-2.5 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Settle</span>
                    </button>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emeraldBrand">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Paid</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}