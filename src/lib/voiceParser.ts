import {
  ClarificationOption,
  Customer,
  GstSlab,
  InventoryItem,
  LanguageCode,
  ParsedLineItem,
  ParseResult,
  ResolvedLanguage,
  VoiceIntent,
} from '@/types';
import { SKU_ALIASES } from '@/lib/initialData';

const NUMBER_WORDS: Record<string, number> = {
  // Tamil / Tanglish
  oru: 1,
  onnu: 1,
  rendu: 2,
  irandu: 2,
  moonu: 3,
  moondru: 3,
  naalu: 4,
  nangu: 4,
  anju: 5,
  aindu: 5,
  aaru: 6,
  ezhu: 7,
  ettu: 8,
  onbadhu: 9,
  pathu: 10,
  ara: 0.5,
  arai: 0.5,
  kal: 0.25,
  kaal: 0.25,
  mukkal: 0.75,
  onnarai: 1.5,
  rendarai: 2.5,
  // Tamil script
  'ஒரு': 1,
  'ரெண்டு': 2,
  'இரண்டு': 2,
  'மூணு': 3,
  'மூன்று': 3,
  'நாலு': 4,
  'அஞ்சு': 5,
  'ஐந்து': 5,
  'ஆறு': 6,
  'பத்து': 10,
  'அரை': 0.5,
  'கால்': 0.25,
  // Hindi / Hinglish
  ek: 1,
  do: 2,
  teen: 3,
  chaar: 4,
  char: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  aadha: 0.5,
  adha: 0.5,
  pao: 0.25,
  paav: 0.25,
  sava: 1.25,
  dedh: 1.5,
  dhai: 2.5,
  // Devanagari
  'एक': 1,
  'दो': 2,
  'तीन': 3,
  'चार': 4,
  'पांच': 5,
  'दस': 10,
  'आधा': 0.5,
  'पाव': 0.25,
  'सवा': 1.25,
  // English
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  half: 0.5,
  quarter: 0.25,
};

const UNDO_KEYWORDS = [
  'undo',
  'cancel',
  'vendam',
  'venam',
  'thappu',
  'வேண்டாம்',
  'தப்பு',
  'हटाओ',
  'वापस',
  'galat',
];

const SUMMARY_KEYWORDS = [
  'innaiku evlo',
  'evlo sale',
  'total sale',
  'today sale',
  "today's sale",
  'aaj ka hisab',
  'hisab',
  'summary',
  'evening report',
  'எவ்வளவு',
  'இன்னைக்கு',
  'हिसाब',
  'आज का',
];

const RESTOCK_KEYWORDS = [
  'vandhuruchu',
  'vandhuchu',
  'restock',
  'added stock',
  'add stock',
  'stock aaya',
  'aaya',
  'arrived',
  'வந்தது',
  'வந்துருச்சு',
  'स्टॉक आया',
  'आया',
];

const PAYMENT_KEYWORDS = [
  'koduthar',
  'koduthanga',
  'koduthaar',
  'paid back',
  'settled',
  'settle',
  'jama',
  'received',
  'thiruppi',
  'கொடுத்தார்',
  'கொடுத்தாங்க',
  'जमा',
  'दिया',
  'वापस दिया',
];

const UDHAR_KEYWORDS = [
  'udhar',
  'udhaar',
  'kadan',
  'credit',
  'baaki',
  'baki',
  'ezhudhu',
  'ezhudhiko',
  'likh do',
  'khata',
  'கடன்',
  'எழுது',
  'उधार',
  'बाकी',
  'लिख दो',
];

const CASH_KEYWORDS = [
  'cash',
  'upi',
  'gpay',
  'phonepe',
  'paid',
  'vangiten',
  'bill',
  'rokkam',
  'nakad',
  'ரொக்கம்',
  'பணம்',
  'नकद',
];

const TAMIL_HINTS = [
  'anna',
  'akka',
  'rendu',
  'moonu',
  'naalu',
  'anju',
  'ara',
  'arisi',
  'nallennai',
  'sakkarai',
  'paruppu',
  'paal',
  'kadan',
  'koduthar',
  'innaiku',
  'evlo',
  'vendam',
  'vandhuruchu',
  'ku ',
];

const HINDI_HINTS = [
  'bhaiya',
  'ji',
  'chawal',
  'cheeni',
  'doodh',
  'chai',
  'aata',
  'sabun',
  'aadha',
  'sava',
  'pao',
  'baaki',
  'jama',
  'hisab',
  'likh do',
  'aaj',
  'aaya',
  'rupaye',
];

export function detectLanguage(text: string, preferred: LanguageCode): ResolvedLanguage {
  if (preferred !== 'auto') {
    return preferred;
  }

  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';

  const lower = text.toLowerCase();
  const tamilScore = TAMIL_HINTS.reduce((acc, w) => (lower.includes(w) ? acc + 1 : acc), 0);
  const hindiScore = HINDI_HINTS.reduce((acc, w) => (lower.includes(w) ? acc + 1 : acc), 0);

  if (tamilScore > hindiScore && tamilScore > 0) return 'ta';
  if (hindiScore > tamilScore && hindiScore > 0) return 'hi';
  return 'en';
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeSpokenNumbers(input: string): string {
  let out = input.toLowerCase();
  const entries = Object.entries(NUMBER_WORDS).sort((a, b) => b[0].length - a[0].length);
  for (const [word, num] of entries) {
    if (/^[a-z]+$/.test(word)) {
      const re = new RegExp(`\\b${escapeRegex(word)}\\b`, 'gi');
      out = out.replace(re, String(num));
    } else {
      out = out.replace(new RegExp(escapeRegex(word), 'g'), String(num));
    }
  }
  return out;
}

function extractExplicitAmount(text: string): number | null {
  const patterns = [
    /(?:₹|rs\.?|rupees?|rupaye|rooba|ruba|ரூபாய்|रुपये)\s*(\d+(?:\.\d{1,2})?)/i,
    /(\d+(?:\.\d{1,2})?)\s*(?:₹|rs\.?|rupees?|rupaye|rooba|ruba|ரூபாய்|रुपये)/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const parsed = Number.parseFloat(match[1]);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.round(parsed * 100) / 100;
      }
    }
  }

  // Fallback for standalone larger amount (>= 20) not immediately followed by a unit
  const standaloneRegex = /\b(\d+(?:\.\d{1,2})?)\b(?!\s*(?:kg|kilo|g|gm|gram|l|ltr|litre|liter|ml|pcs|piece|packet|pack))/gi;
  let candidate: number | null = null;
  let match: RegExpExecArray | null = standaloneRegex.exec(text);
  while (match !== null) {
    const val = Number.parseFloat(match[1]);
    if (val >= 20) {
      candidate = val;
    }
    match = standaloneRegex.exec(text);
  }
  return candidate;
}

function extractLineItems(normalizedText: string, inventory: InventoryItem[]): ParsedLineItem[] {
  const found: ParsedLineItem[] = [];
  const seenSku = new Set<string>();

  for (const item of inventory) {
    const aliases = SKU_ALIASES[item.id] ?? [item.name.toLowerCase()];
    const sortedAliases = [...aliases].sort((a, b) => b.length - a.length);

    for (const alias of sortedAliases) {
      const aliasLower = alias.toLowerCase();
      const idx = normalizedText.indexOf(aliasLower);
      if (idx === -1 || seenSku.has(item.id)) continue;

      // Inspect window right before alias for quantity + optional unit
      const beforeWindow = normalizedText.slice(Math.max(0, idx - 26), idx).trim();
      const afterWindow = normalizedText.slice(idx + aliasLower.length, idx + aliasLower.length + 18).trim();

let quantity = 1;
      const beforeMatch = beforeWindow.match(/(\d+(?:\.\d{1,2})?)\s*(?:kg|kilo|kilos|g|gm|gram|grams|l|ltr|litre|liter|litres|ml|pcs|piece|pieces|pack|packet)?$/i);
      const afterMatch = afterWindow.match(/^(\d+(?:\.\d{1,2})?)\s*(?:kg|kilo|kilos|g|gm|gram|grams|l|ltr|litre|liter|litres|ml|pcs|piece|pieces|pack|packet)?/i);

      const matchedWindow = beforeMatch ? beforeWindow : afterWindow;
      const rawQtyMatch = beforeMatch?.[1] ?? afterMatch?.[1];

      if (rawQtyMatch) {
        const parsedQty = Number.parseFloat(rawQtyMatch);
        if (parsedQty > 0 && parsedQty <= 10000) {
          quantity = parsedQty;
        }
      }

      // Convert grams / ml (supports both "500 ml" and "500ml")
      if (/(?:\d|\b)(?:g|gm|gram|grams|ml)\b/i.test(matchedWindow) && quantity >= 50) {
        quantity = Math.round((quantity / 1000) * 100) / 100;
      } else if (quantity > 100) {
        quantity = 1;
      }
        const lineTotal = Math.round(quantity * item.price * 100) / 100;
      found.push({
        skuId: item.id,
        name: item.name,
        quantity,
        unit: item.unit,
        unitPrice: item.price,
        lineTotal,
        hsn: item.hsn,
        gstSlab: item.gstSlab,
      });
      seenSku.add(item.id);
      break;
    }
  }

  return found;
}

function matchCustomers(rawLower: string, customers: Customer[]): Customer[] {
  // First check full name match
  const exactFull = customers.filter((c) => rawLower.includes(c.name.toLowerCase()));
  if (exactFull.length > 0) return exactFull;

  // Then check first token or distinguishing surname token
  const partialMatches = customers.filter((c) => {
    const tokens = c.name.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
    return tokens.some((token) => {
      const re = new RegExp(`\\b${escapeRegex(token)}\\b`, 'i');
      return re.test(rawLower);
    });
  });

  return partialMatches;
}

function hasAnyKeyword(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => lower.includes(kw.toLowerCase()));
}

function computeGst(amount: number, items: ParsedLineItem[]): { gstSlab: GstSlab; hsn: string; gstAmount: number } {
  if (items.length === 0) {
    return { gstSlab: 5, hsn: '1006', gstAmount: Math.round((amount * 5) / 105 * 100) / 100 };
  }

  let totalTax = 0;
  let dominantItem = items[0];
  for (const item of items) {
    if (item.lineTotal > dominantItem.lineTotal) {
      dominantItem = item;
    }
    if (item.gstSlab > 0) {
      totalTax += (item.lineTotal * item.gstSlab) / (100 + item.gstSlab);
    }
  }

  // Scale GST proportionally if an explicit rounded total amount was spoken
  const computedSum = items.reduce((sum, i) => sum + i.lineTotal, 0);
  if (computedSum > 0 && Math.abs(amount - computedSum) > 1) {
    totalTax = totalTax * (amount / computedSum);
  }

  return {
    gstSlab: dominantItem.gstSlab,
    hsn: dominantItem.hsn,
    gstAmount: Math.round(totalTax * 100) / 100,
  };
}

export function buildLocalizedSpokenMessage(
  type: 'noise' | 'clarify_customer' | 'clarify_amount' | 'saved_udhar' | 'saved_cash' | 'saved_payment' | 'saved_restock' | 'undo',
  lang: ResolvedLanguage,
  params?: { amount?: number; customer?: string; item?: string; qty?: number; unit?: string }
): string {
  const amt = params?.amount ? Math.round(params.amount) : 0;
  const cust = params?.customer ?? 'Customer';
  const item = params?.item ?? 'stock';
  const qty = params?.qty ?? 1;
  const unit = params?.unit ?? '';

  if (lang === 'ta') {
    switch (type) {
      case 'noise':
        return 'சத்தம் அதிகமா இருக்கு, மறுபடியும் சொல்லுங்க.';
      case 'clarify_customer':
        return `எந்த ${cust}?`;
      case 'clarify_amount':
        return 'எவ்வளவு ரூபாய்னு சொல்லுங்க?';
      case 'saved_udhar':
        return `${cust} கணக்கில் ${amt} ரூபாய் கடன் சேர்த்தாச்சு. நீக்க வேண்டுமானால் வேண்டாம் சொல்லுங்க.`;
      case 'saved_cash':
        return `${amt} ரூபாய் ரொக்க விற்பனை பதிவாகிவிட்டது.`;
      case 'saved_payment':
        return `${cust} கொடுத்த ${amt} ரூபாய் வரவு வைக்கப்பட்டது.`;
      case 'saved_restock':
        return `${item} ${qty} ${unit} ஸ்டாக் சேர்க்கப்பட்டது.`;
      case 'undo':
        return 'கடைசி பதிவு நீக்கப்பட்டது.';
    }
  }

  if (lang === 'hi') {
    switch (type) {
      case 'noise':
        return 'शोर ज़्यादा है, कृपया फिर से बोलिए।';
      case 'clarify_customer':
        return `कौन से ${cust}?`;
      case 'clarify_amount':
        return 'कितने रुपये हैं, फिर से बताइए?';
      case 'saved_udhar':
        return `${cust} के खाते में ${amt} रुपये उधार जोड़ दिया। रद्द करने के लिए अनडू बोलें।`;
      case 'saved_cash':
        return `${amt} रुपये नकद बिक्री दर्ज हो गई।`;
      case 'saved_payment':
        return `${cust} से ${amt} रुपये जमा हो गए।`;
      case 'saved_restock':
        return `${item} ${qty} ${unit} स्टॉक में जोड़ दिया।`;
      case 'undo':
        return 'पिछली एंट्री रद्द कर दी गई।';
    }
  }

  switch (type) {
    case 'noise':
      return 'Too much noise, please repeat.';
    case 'clarify_customer':
      return `Which ${cust}?`;
    case 'clarify_amount':
      return 'How much is the amount?';
    case 'saved_udhar':
      return `Saved ₹${amt} credit for ${cust}. Say undo to cancel.`;
    case 'saved_cash':
      return `Saved ₹${amt} cash sale. Say undo to cancel.`;
    case 'saved_payment':
      return `Recorded ₹${amt} payment from ${cust}.`;
    case 'saved_restock':
      return `Added ${qty} ${unit} ${item} to stock.`;
    case 'undo':
      return 'Last entry undone.';
  }
}

export function parseVoiceCommand(
  rawTranscript: string,
  preferredLanguage: LanguageCode,
  customers: Customer[],
  inventory: InventoryItem[]
): ParseResult {
  const trimmed = rawTranscript.trim();
  const language = detectLanguage(trimmed, preferredLanguage);

  // Noise & gibberish guard
  const alphaNumCount = (trimmed.match(/[\p{L}\p{N}]/gu) ?? []).length;
  if (!trimmed || alphaNumCount < 3) {
    return {
      status: 'retry_noise',
      confidence: 0.2,
      intent: 'sale_cash',
      language,
      rawTranscript: trimmed,
      items: [],
      amount: 0,
      gstSlab: 0,
      hsn: '0000',
      gstAmount: 0,
      spokenReply: buildLocalizedSpokenMessage('noise', language),
      shortLabel: 'Noisy audio · Repeat',
      engine: 'deterministic',
    };
  }

  const normalized = normalizeSpokenNumbers(trimmed);

  // 1. Undo command
  if (hasAnyKeyword(trimmed, UNDO_KEYWORDS)) {
    return {
      status: 'ok',
      confidence: 0.96,
      intent: 'undo',
      language,
      rawTranscript: trimmed,
      items: [],
      amount: 0,
      gstSlab: 0,
      hsn: '0000',
      gstAmount: 0,
      spokenReply: buildLocalizedSpokenMessage('undo', language),
      shortLabel: 'Entry undone',
      engine: 'deterministic',
    };
  }

  // 2. Summary query
  if (hasAnyKeyword(trimmed, SUMMARY_KEYWORDS)) {
    return {
      status: 'ok',
      confidence: 0.95,
      intent: 'query_summary',
      language,
      rawTranscript: trimmed,
      items: [],
      amount: 0,
      gstSlab: 0,
      hsn: '0000',
      gstAmount: 0,
      spokenReply: '',
      shortLabel: "Today's Summary",
      engine: 'deterministic',
    };
  }

  // Extract entities
  const items = extractLineItems(normalized, inventory);
  const explicitAmount = extractExplicitAmount(normalized);
  const computedItemsTotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const matchedCustomers = matchCustomers(trimmed.toLowerCase(), customers);

  // Classify intent
  let intent: VoiceIntent = 'sale_cash';
  let intentMatched = false;

  if (hasAnyKeyword(trimmed, RESTOCK_KEYWORDS)) {
    intent = 'stock_restock';
    intentMatched = true;
  } else if (hasAnyKeyword(trimmed, PAYMENT_KEYWORDS)) {
    intent = 'udhar_payment';
    intentMatched = true;
  } else if (hasAnyKeyword(trimmed, UDHAR_KEYWORDS)) {
    intent = 'sale_udhar';
    intentMatched = true;
  } else if (hasAnyKeyword(trimmed, CASH_KEYWORDS)) {
    intent = 'sale_cash';
    intentMatched = true;
  } else if (matchedCustomers.length > 0 && items.length > 0) {
    intent = 'sale_udhar';
  }

  // Compute confidence
  let confidence = 0.35;
  if (intentMatched) confidence += 0.28;
  if (items.length > 0) confidence += 0.24;
  if (explicitAmount !== null) confidence += 0.22;
  if (matchedCustomers.length > 0) confidence += 0.16;
  confidence = Math.min(0.98, Math.round(confidence * 100) / 100);

  if (confidence < 0.75 && items.length === 0 && explicitAmount === null && matchedCustomers.length === 0) {
    return {
      status: 'retry_noise',
      confidence,
      intent,
      language,
      rawTranscript: trimmed,
      items: [],
      amount: 0,
      gstSlab: 0,
      hsn: '0000',
      gstAmount: 0,
      spokenReply: buildLocalizedSpokenMessage('noise', language),
      shortLabel: 'Noisy audio · Repeat',
      engine: 'deterministic',
    };
  }

  const finalAmount = explicitAmount ?? (computedItemsTotal > 0 ? Math.round(computedItemsTotal) : 0);
  const gstInfo = computeGst(finalAmount, items);

  // Ambiguous customer disambiguation (e.g., "Murugan" -> Murugan Auto vs Murugan Tailor)
  if ((intent === 'sale_udhar' || intent === 'udhar_payment') && matchedCustomers.length > 1) {
    const sharedFirst = matchedCustomers[0].name.split(' ')[0];
    const options: ClarificationOption[] = matchedCustomers.map((c) => ({
      id: c.id,
      label: c.name,
      value: c.id,
    }));

    return {
      status: 'needs_clarification',
      confidence: Math.max(confidence, 0.82),
      intent,
      language,
      rawTranscript: trimmed,
      items,
      amount: finalAmount,
      gstSlab: gstInfo.gstSlab,
      hsn: gstInfo.hsn,
      gstAmount: gstInfo.gstAmount,
      spokenReply: buildLocalizedSpokenMessage('clarify_customer', language, { customer: sharedFirst }),
      shortLabel: `Which ${sharedFirst}?`,
      clarificationType: 'customer',
      clarificationPrompt: `Which ${sharedFirst}?`,
      clarificationOptions: options,
      engine: 'deterministic',
    };
  }

  // Missing customer for udhar/payment
  if ((intent === 'sale_udhar' || intent === 'udhar_payment') && matchedCustomers.length === 0) {
    const options: ClarificationOption[] = customers.slice(0, 4).map((c) => ({
      id: c.id,
      label: c.name,
      value: c.id,
    }));
    return {
      status: 'needs_clarification',
      confidence: Math.max(confidence, 0.78),
      intent,
      language,
      rawTranscript: trimmed,
      items,
      amount: finalAmount,
      gstSlab: gstInfo.gstSlab,
      hsn: gstInfo.hsn,
      gstAmount: gstInfo.gstAmount,
      spokenReply: buildLocalizedSpokenMessage('clarify_customer', language, { customer: 'customer' }),
      shortLabel: 'Select Customer',
      clarificationType: 'customer',
      clarificationPrompt: 'Select Customer',
      clarificationOptions: options,
      engine: 'deterministic',
    };
  }

  // Missing amount for sale or payment
  if (intent !== 'stock_restock' && finalAmount <= 0) {
    const quickAmounts: ClarificationOption[] = [
      { id: 'amt-100', label: '₹100', value: '100' },
      { id: 'amt-250', label: '₹250', value: '250' },
      { id: 'amt-500', label: '₹500', value: '500' },
    ];
    return {
      status: 'needs_clarification',
      confidence: Math.max(confidence, 0.78),
      intent,
      language,
      rawTranscript: trimmed,
      customerId: matchedCustomers[0]?.id,
      customerName: matchedCustomers[0]?.name,
      items,
      amount: 0,
      gstSlab: gstInfo.gstSlab,
      hsn: gstInfo.hsn,
      gstAmount: 0,
      spokenReply: buildLocalizedSpokenMessage('clarify_amount', language),
      shortLabel: 'Amount?',
      clarificationType: 'amount',
      clarificationPrompt: 'Tap Amount',
      clarificationOptions: quickAmounts,
      engine: 'deterministic',
    };
  }

  // Restock needs at least one SKU
  if (intent === 'stock_restock' && items.length === 0) {
    return {
      status: 'retry_noise',
      confidence: 0.6,
      intent,
      language,
      rawTranscript: trimmed,
      items: [],
      amount: 0,
      gstSlab: 0,
      hsn: '0000',
      gstAmount: 0,
      spokenReply: buildLocalizedSpokenMessage('noise', language),
      shortLabel: 'Noisy audio · Repeat',
      engine: 'deterministic',
    };
  }

  const chosenCustomer = matchedCustomers[0];

  if (intent === 'stock_restock') {
    const primary = items[0];
    return {
      status: 'ok',
      confidence: Math.max(confidence, 0.88),
      intent,
      language,
      rawTranscript: trimmed,
      items,
      amount: finalAmount,
      gstSlab: primary.gstSlab,
      hsn: primary.hsn,
      gstAmount: 0,
      spokenReply: buildLocalizedSpokenMessage('saved_restock', language, {
        item: primary.name,
        qty: primary.quantity,
        unit: primary.unit,
      }),
      shortLabel: `+${primary.quantity}${primary.unit} ${primary.name}`,
      engine: 'deterministic',
    };
  }

  if (intent === 'udhar_payment') {
    return {
      status: 'ok',
      confidence: Math.max(confidence, 0.9),
      intent,
      language,
      rawTranscript: trimmed,
      customerId: chosenCustomer?.id,
      customerName: chosenCustomer?.name,
      items: [],
      amount: finalAmount,
      gstSlab: 0,
      hsn: '0000',
      gstAmount: 0,
      spokenReply: buildLocalizedSpokenMessage('saved_payment', language, {
        customer: chosenCustomer?.name,
        amount: finalAmount,
      }),
      shortLabel: `${chosenCustomer?.name} · Paid ₹${Math.round(finalAmount)}`,
      engine: 'deterministic',
    };
  }

  if (intent === 'sale_udhar') {
    return {
      status: 'ok',
      confidence: Math.max(confidence, 0.9),
      intent,
      language,
      rawTranscript: trimmed,
      customerId: chosenCustomer?.id,
      customerName: chosenCustomer?.name,
      items,
      amount: finalAmount,
      gstSlab: gstInfo.gstSlab,
      hsn: gstInfo.hsn,
      gstAmount: gstInfo.gstAmount,
      spokenReply: buildLocalizedSpokenMessage('saved_udhar', language, {
        customer: chosenCustomer?.name,
        amount: finalAmount,
      }),
      shortLabel: `${chosenCustomer?.name} · ₹${Math.round(finalAmount)} Udhar`,
      engine: 'deterministic',
    };
  }

  return {
    status: 'ok',
    confidence: Math.max(confidence, 0.88),
    intent: 'sale_cash',
    language,
    rawTranscript: trimmed,
    customerId: chosenCustomer?.id,
    customerName: chosenCustomer?.name ?? 'Walk-in',
    items,
    amount: finalAmount,
    gstSlab: gstInfo.gstSlab,
    hsn: gstInfo.hsn,
    gstAmount: gstInfo.gstAmount,
    spokenReply: buildLocalizedSpokenMessage('saved_cash', language, {
      amount: finalAmount,
    }),
    shortLabel: `Cash · ₹${Math.round(finalAmount)}`,
    engine: 'deterministic',
  };
}