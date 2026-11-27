'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Boxes, FileSpreadsheet, RotateCcw, Store, Undo2, Wallet } from 'lucide-react';
import type {
  ActiveTab,
  ClarificationOption,
  Customer,
  InventoryItem,
  LanguageCode,
  ParseResult,
  ResolvedLanguage,
  StoreSnapshot,
  Transaction,
} from '@/types';
import {
  INITIAL_CUSTOMERS,
  INITIAL_INVENTORY,
  INITIAL_TRANSACTIONS,
} from '@/lib/initialData';
import {
  buildLocalizedSpokenMessage,
  parseVoiceCommand,
} from '@/lib/voiceParser';
import {
  createSpeechRecognition,
  isSpeechRecognitionSupported,
  playChime,
  speakText,
  stopSpeaking,
} from '@/lib/speech';
import type { SpeechRecognitionInstance } from '@/lib/speech';
import VoiceCommandDeck from '@/components/VoiceCommandDeck';
import UdharTab from '@/components/UdharTab';
import StockTab from '@/components/StockTab';
import GstTab from '@/components/GstTab';
import TransactionFeed from '@/components/TransactionFeed';

const STORAGE_KEY = 'kadaivoice_store_v1';

interface PersistedState {
  customers: Customer[];
  inventory: InventoryItem[];
  transactions: Transaction[];
  language: LanguageCode;
}

interface ToastState {
  id: number;
  label: string;
  canUndo: boolean;
}

export default function KadaiVoicePage() {
  const shopName = process.env.NEXT_PUBLIC_SHOP_NAME || 'Sri Murugan Stores';
  const shopUpiId = process.env.NEXT_PUBLIC_SHOP_UPI_ID || 'kadaivoice@upi';

  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [inventory, setInventory] = useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [language, setLanguage] = useState<LanguageCode>('auto');
  const [activeTab, setActiveTab] = useState<ActiveTab>('udhar');
  const [hydrated, setHydrated] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [alertPill, setAlertPill] = useState<string | null>(null);
  const [pendingClarification, setPendingClarification] = useState<ParseResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [lastSnapshot, setLastSnapshot] = useState<StoreSnapshot | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const alertTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSpeechSupported(isSpeechRecognitionSupported());
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<PersistedState>;
        if (Array.isArray(saved.customers) && saved.customers.length > 0) {
          setCustomers(saved.customers);
        }
        if (Array.isArray(saved.inventory) && saved.inventory.length > 0) {
          setInventory(saved.inventory);
        }
        if (Array.isArray(saved.transactions)) {
          setTransactions(saved.transactions);
        }
        if (saved.language) {
          setLanguage(saved.language);
        }
      }
    } catch {
      // Fallback to initial store state
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const state: PersistedState = { customers, inventory, transactions, language };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [customers, inventory, transactions, language, hydrated]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (alertTimerRef.current !== null) window.clearTimeout(alertTimerRef.current);
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const totalUdhar = useMemo(
    () => customers.reduce((sum, c) => sum + c.balance, 0),
    [customers]
  );

  const todayCash = useMemo(
    () =>
      transactions
        .filter((tx) => tx.intent === 'sale_cash' || tx.intent === 'udhar_payment')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [transactions]
  );

  const lowStockCount = useMemo(
    () => inventory.filter((item) => item.stock <= item.reorderLevel).length,
    [inventory]
  );

  const resolvedUiLang: ResolvedLanguage = language === 'auto' ? 'en' : language;

  const speakIfAllowed = useCallback(
    (text: string, lang: ResolvedLanguage) => {
      if (!voiceMuted && text.trim()) {
        speakText(text, lang);
      }
    },
    [voiceMuted]
  );

  const showToast = useCallback((label: string, canUndo: boolean) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), label, canUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      if (canUndo) {
        setLastSnapshot(null);
      }
    }, 6000);
  }, []);

  const showAlert = useCallback((message: string) => {
    if (alertTimerRef.current !== null) window.clearTimeout(alertTimerRef.current);
    setAlertPill(message);
    alertTimerRef.current = window.setTimeout(() => {
      setAlertPill(null);
    }, 4000);
  }, []);

  const handleUndo = useCallback(
    (spokenLang?: ResolvedLanguage) => {
      if (!lastSnapshot) return;
      setCustomers(lastSnapshot.customers);
      setInventory(lastSnapshot.inventory);
      setTransactions(lastSnapshot.transactions);
      setLastSnapshot(null);
      setToast(null);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      playChime('stop');
      const lang = spokenLang ?? resolvedUiLang;
      speakIfAllowed(buildLocalizedSpokenMessage('undo', lang), lang);
      showToast('Entry undone', false);
    },
    [lastSnapshot, resolvedUiLang, speakIfAllowed, showToast]
  );

  const speakEveningSummary = useCallback(
    (langOverride?: ResolvedLanguage) => {
      const lang = langOverride ?? resolvedUiLang;
      const salesByItem = new Map<string, number>();
      for (const tx of transactions) {
        if (tx.intent === 'sale_cash' || tx.intent === 'sale_udhar') {
          for (const item of tx.items) {
            salesByItem.set(item.name, (salesByItem.get(item.name) ?? 0) + item.lineTotal);
          }
        }
      }
      let topItem = 'Ponni Rice';
      let topVal = 0;
      salesByItem.forEach((val, name) => {
        if (val > topVal) {
          topVal = val;
          topItem = name;
        }
      });

      const cashRounded = Math.round(todayCash);
      const udharRounded = Math.round(totalUdhar);

      let summarySpeech = `Today's cash is ₹${cashRounded}. Pending udhar is ₹${udharRounded}. Top item is ${topItem}. ${lowStockCount} items low in stock.`;
      if (lang === 'ta') {
        summarySpeech = `இன்றைய ரொக்கம் ${cashRounded} ரூபாய். மொத்த கடன் பாக்கி ${udharRounded} ரூபாய். அதிக விற்பனை ${topItem}. ${lowStockCount} பொருட்கள் ஸ்டாக் குறைவாக உள்ளது.`;
      } else if (lang === 'hi') {
        summarySpeech = `आज की नकद बिक्री ${cashRounded} रुपये है। कुल उधार ${udharRounded} रुपये है। सबसे ज़्यादा बिका ${topItem}। ${lowStockCount} सामान स्टॉक में कम हैं।`;
      }

      playChime('success');
      speakIfAllowed(summarySpeech, lang);
      showToast(`Cash ₹${cashRounded} · Udhar ₹${udharRounded}`, false);
    },
    [transactions, todayCash, totalUdhar, lowStockCount, resolvedUiLang, speakIfAllowed, showToast]
  );

  const commitParsedResult = useCallback(
    (result: ParseResult) => {
      if (result.intent === 'undo') {
        handleUndo(result.language);
        return;
      }

      if (result.intent === 'query_summary') {
        speakEveningSummary(result.language);
        return;
      }

      const txIntent: Transaction['intent'] = result.intent;

      setLastSnapshot({
        customers: customers.map((c) => ({ ...c })),
        inventory: inventory.map((i) => ({ ...i })),
        transactions: transactions.map((t) => ({ ...t })),
      });

      const nowIso = new Date().toISOString();

      if (result.customerId) {
        if (txIntent === 'sale_udhar') {
          setCustomers((prev) =>
            prev.map((c) =>
              c.id === result.customerId
                ? {
                    ...c,
                    balance: Math.round((c.balance + result.amount) * 100) / 100,
                    lastUpdated: nowIso,
                  }
                : c
            )
          );
          setActiveTab('udhar');
        } else if (txIntent === 'udhar_payment') {
          setCustomers((prev) =>
            prev.map((c) =>
              c.id === result.customerId
                ? {
                    ...c,
                    balance: Math.max(0, Math.round((c.balance - result.amount) * 100) / 100),
                    lastUpdated: nowIso,
                  }
                : c
            )
          );
          setActiveTab('udhar');
        }
      }

      if (result.items.length > 0) {
        if (txIntent === 'sale_udhar' || txIntent === 'sale_cash') {
          setInventory((prev) =>
            prev.map((sku) => {
              const matched = result.items.find((i) => i.skuId === sku.id);
              if (!matched) return sku;
              const nextStock = Math.max(0, Math.round((sku.stock - matched.quantity) * 100) / 100);
              return { ...sku, stock: nextStock };
            })
          );
        } else if (txIntent === 'stock_restock') {
          setInventory((prev) =>
            prev.map((sku) => {
              const matched = result.items.find((i) => i.skuId === sku.id);
              if (!matched) return sku;
              const nextStock = Math.round((sku.stock + matched.quantity) * 100) / 100;
              return { ...sku, stock: nextStock };
            })
          );
          setActiveTab('stock');
        }
      }

      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        timestamp: nowIso,
        intent: txIntent,
        customerId: result.customerId,
        customerName: result.customerName,
        items: result.items,
        amount: result.amount,
        gstAmount: result.gstAmount,
        gstSlab: result.gstSlab,
        hsn: result.hsn,
        rawTranscript: result.rawTranscript,
        language: result.language,
      };
      setTransactions((prev) => [newTx, ...prev]);

      playChime('success');
      speakIfAllowed(result.spokenReply, result.language);
      showToast(result.shortLabel, true);
    },
    [customers, inventory, transactions, handleUndo, speakEveningSummary, speakIfAllowed, showToast]
  );

  const handleResolveClarification = useCallback(
    (option: ClarificationOption) => {
      if (!pendingClarification) return;
      const base = pendingClarification;
      setPendingClarification(null);

      if (base.clarificationType === 'customer') {
        const customer = customers.find((c) => c.id === option.value);
        if (!customer) return;

        const amount = base.amount > 0 ? base.amount : base.items.reduce((s, i) => s + i.lineTotal, 0);
        const spokenType = base.intent === 'udhar_payment' ? 'saved_payment' : 'saved_udhar';
        const resolved: ParseResult = {
          ...base,
          status: 'ok',
          customerId: customer.id,
          customerName: customer.name,
          amount,
          spokenReply: buildLocalizedSpokenMessage(spokenType, base.language, {
            customer: customer.name,
            amount,
          }),
          shortLabel:
            base.intent === 'udhar_payment'
              ? `${customer.name} · Paid ₹${Math.round(amount)}`
              : `${customer.name} · ₹${Math.round(amount)} Udhar`,
          clarificationType: undefined,
          clarificationOptions: undefined,
        };
        commitParsedResult(resolved);
        return;
      }

      if (base.clarificationType === 'amount') {
        const amt = Number.parseFloat(option.value);
        if (!Number.isFinite(amt) || amt <= 0) return;
        const gstAmount =
          base.gstSlab > 0 ? Math.round(((amt * base.gstSlab) / (100 + base.gstSlab)) * 100) / 100 : 0;
        const spokenType =
          base.intent === 'udhar_payment'
            ? 'saved_payment'
            : base.intent === 'sale_udhar'
              ? 'saved_udhar'
              : 'saved_cash';

        const resolved: ParseResult = {
          ...base,
          status: 'ok',
          amount: amt,
          gstAmount,
          spokenReply: buildLocalizedSpokenMessage(spokenType, base.language, {
            customer: base.customerName,
            amount: amt,
          }),
          shortLabel: base.customerName
            ? `${base.customerName} · ₹${Math.round(amt)}`
            : `Cash · ₹${Math.round(amt)}`,
          clarificationType: undefined,
          clarificationOptions: undefined,
        };
        commitParsedResult(resolved);
      }
    },
    [pendingClarification, customers, commitParsedResult]
  );

  const handleSubmitTranscript = useCallback(
    async (transcript: string) => {
      const cleaned = transcript.trim();
      if (!cleaned) return;

      if (pendingClarification && pendingClarification.clarificationOptions) {
        const lower = cleaned.toLowerCase();
        const voiceMatch = pendingClarification.clarificationOptions.find((opt) => {
          const tokens = opt.label.toLowerCase().split(/\s+/);
          return lower.includes(opt.label.toLowerCase()) || tokens.some((t) => t.length >= 3 && lower.includes(t));
        });
        if (voiceMatch) {
          handleResolveClarification(voiceMatch);
          return;
        }
      }

      setIsProcessing(true);
      setAlertPill(null);

      try {
        let parsed: ParseResult;
        try {
          const response = await fetch('/api/parse', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              transcript: cleaned,
              language,
              customers,
              inventory,
            }),
          });
          if (!response.ok) {
            throw new Error('Parse API error');
          }
          parsed = (await response.json()) as ParseResult;
        } catch {
          parsed = parseVoiceCommand(cleaned, language, customers, inventory);
        }

        if (parsed.status === 'retry_noise') {
          playChime('alert');
          showAlert(parsed.shortLabel || 'Noisy audio · Repeat');
          speakIfAllowed(parsed.spokenReply, parsed.language);
          return;
        }

        if (parsed.status === 'needs_clarification') {
          playChime('alert');
          setPendingClarification(parsed);
          speakIfAllowed(parsed.spokenReply, parsed.language);
          return;
        }

        setPendingClarification(null);
        commitParsedResult(parsed);
      } finally {
        setIsProcessing(false);
      }
    },
    [
      pendingClarification,
      handleResolveClarification,
      language,
      customers,
      inventory,
      showAlert,
      speakIfAllowed,
      commitParsedResult,
    ]
  );

  const handleToggleMic = useCallback(() => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimTranscript('');
      playChime('stop');
      return;
    }

    if (!speechSupported) {
      showAlert('Use Wispr Flow bar');
      return;
    }

    stopSpeaking();
    const recognition = createSpeechRecognition(language, {
      onInterim: (text) => setInterimTranscript(text),
      onFinal: (text) => {
        setInterimTranscript('');
        void handleSubmitTranscript(text);
      },
      onEnd: () => {
        setIsListening(false);
        setInterimTranscript('');
      },
      onError: (code) => {
        setIsListening(false);
        setInterimTranscript('');
        if (code === 'not-allowed') {
          showAlert('Mic permission blocked');
        } else if (code !== 'aborted') {
          showAlert('Noisy audio · Repeat');
        }
      },
    });

    if (!recognition) {
      showAlert('Use Wispr Flow bar');
      return;
    }

    recognitionRef.current = recognition;
    setIsListening(true);
    playChime('start');
    try {
      recognition.start();
    } catch {
      setIsListening(false);
    }
  }, [isListening, speechSupported, language, handleSubmitTranscript, showAlert]);

  const handleSettleCustomer = useCallback(
    (customerId: string) => {
      const customer = customers.find((c) => c.id === customerId);
      if (!customer || customer.balance <= 0) return;
      const amount = customer.balance;
      const lang = resolvedUiLang;

      commitParsedResult({
        status: 'ok',
        confidence: 1,
        intent: 'udhar_payment',
        language: lang,
        rawTranscript: `${customer.name} settled ₹${Math.round(amount)}`,
        customerId: customer.id,
        customerName: customer.name,
        items: [],
        amount,
        gstSlab: 0,
        hsn: '0000',
        gstAmount: 0,
        spokenReply: buildLocalizedSpokenMessage('saved_payment', lang, {
          customer: customer.name,
          amount,
        }),
        shortLabel: `${customer.name} · Settled ₹${Math.round(amount)}`,
        engine: 'deterministic',
      });
    },
    [customers, resolvedUiLang, commitParsedResult]
  );

  const handleQuickRestock = useCallback(
    (skuId: string, delta: number) => {
      const sku = inventory.find((i) => i.id === skuId);
      if (!sku) return;
      const lang = resolvedUiLang;

      commitParsedResult({
        status: 'ok',
        confidence: 1,
        intent: 'stock_restock',
        language: lang,
        rawTranscript: `Restock ${delta} ${sku.unit} ${sku.name}`,
        items: [
          {
            skuId: sku.id,
            name: sku.name,
            quantity: delta,
            unit: sku.unit,
            unitPrice: sku.price,
            lineTotal: sku.price * delta,
            hsn: sku.hsn,
            gstSlab: sku.gstSlab,
          },
        ],
        amount: sku.price * delta,
        gstSlab: sku.gstSlab,
        hsn: sku.hsn,
        gstAmount: 0,
        spokenReply: buildLocalizedSpokenMessage('saved_restock', lang, {
          item: sku.name,
          qty: delta,
          unit: sku.unit,
        }),
        shortLabel: `+${delta}${sku.unit} ${sku.name}`,
        engine: 'deterministic',
      });
    },
    [inventory, resolvedUiLang, commitParsedResult]
  );

  const handleExportCsv = useCallback(() => {
    const headers = ['Timestamp', 'Type', 'Customer', 'Items', 'HSN', 'GST_Slab_%', 'GST_INR', 'Total_INR'];
    const rows = transactions.map((tx) => {
      const itemsText = tx.items.map((i) => `${i.quantity}${i.unit} ${i.name}`).join(' | ');
      return [
        tx.timestamp,
        tx.intent,
        tx.customerName ?? 'Walk-in',
        `"${itemsText.replace(/"/g, '""')}"`,
        tx.hsn,
        String(tx.gstSlab),
        tx.gstAmount.toFixed(2),
        tx.amount.toFixed(2),
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kadaivoice-gst-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('CSV Downloaded', false);
  }, [transactions, showToast]);

  const handleResetStore = useCallback(() => {
    stopSpeaking();
    setCustomers(INITIAL_CUSTOMERS);
    setInventory(INITIAL_INVENTORY);
    setTransactions(INITIAL_TRANSACTIONS);
    setPendingClarification(null);
    setLastSnapshot(null);
    setToast(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    showToast('Ledger Reset', false);
  }, [showToast]);

  return (
    <div className="min-h-screen bg-canvas pb-24">
      <header className="sticky top-0 z-30 border-b border-warmborder bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emeraldBrand text-white shadow-sm">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-none tracking-tight text-ink">
                KadaiVoice
              </h1>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                {shopName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetStore}
            aria-label="Reset Store"
            title="Reset"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-warmborder bg-surface text-slate-500 transition-colors hover:border-slate-300 hover:text-ink"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-5 px-4 pt-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <VoiceCommandDeck
            language={language}
            onLanguageChange={setLanguage}
            isListening={isListening}
            isProcessing={isProcessing}
            speechSupported={speechSupported}
            voiceMuted={voiceMuted}
            onToggleMute={() => setVoiceMuted((v) => !v)}
            interimTranscript={interimTranscript}
            onToggleMic={handleToggleMic}
            onSubmitTranscript={(t) => void handleSubmitTranscript(t)}
            pendingClarification={pendingClarification}
            onResolveClarification={handleResolveClarification}
            onDismissClarification={() => setPendingClarification(null)}
            alertPill={alertPill}
          />

          <TransactionFeed transactions={transactions} />
        </div>

        <div className="space-y-4 lg:col-span-7">
          <nav
            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-warmborder bg-surface p-1.5 shadow-sm"
            aria-label="Ledger Tabs"
          >
            <button
              type="button"
              onClick={() => setActiveTab('udhar')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition-all ${
                activeTab === 'udhar'
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <Wallet className="h-4 w-4" />
              <span>Udhar</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition-all ${
                activeTab === 'stock'
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <Boxes className="h-4 w-4" />
              <span>Stock</span>
              {lowStockCount > 0 && (
                <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-coralBrand px-1 text-[10px] font-extrabold text-white">
                  {lowStockCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('gst')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition-all ${
                activeTab === 'gst'
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>GST</span>
            </button>
          </nav>

          {activeTab === 'udhar' && (
            <UdharTab
              customers={customers}
              totalUdhar={totalUdhar}
              todayCash={todayCash}
              language={resolvedUiLang}
              shopName={shopName}
              shopUpiId={shopUpiId}
              onSettleCustomer={handleSettleCustomer}
            />
          )}

          {activeTab === 'stock' && (
            <StockTab inventory={inventory} onQuickRestock={handleQuickRestock} />
          )}

          {activeTab === 'gst' && (
            <GstTab
              transactions={transactions}
              onExportCsv={handleExportCsv}
              onSpeakSummary={() => speakEveningSummary()}
            />
          )}
        </div>
      </main>

      {toast && (
        <div className="fixed inset-x-0 bottom-5 z-50 mx-auto flex max-w-md justify-center px-4">
          <div className="w-full overflow-hidden rounded-2xl bg-ink text-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="truncate text-xs font-bold">{toast.label}</span>
              {toast.canUndo && (
                <button
                  type="button"
                  onClick={() => handleUndo()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-saffronBrand px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-amber-600"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Undo</span>
                </button>
              )}
            </div>
            <div key={toast.id} className="h-1 bg-emeraldBrand animate-shrink-bar" />
          </div>
        </div>
      )}
    </div>
  );
}