export type LanguageCode = 'auto' | 'ta' | 'hi' | 'en';
export type ResolvedLanguage = 'ta' | 'hi' | 'en';

export type VoiceIntent =
  | 'sale_udhar'
  | 'sale_cash'
  | 'udhar_payment'
  | 'stock_restock'
  | 'query_summary'
  | 'undo';

export type ParseStatus = 'ok' | 'retry_noise' | 'needs_clarification';

export type GstSlab = 0 | 5 | 12 | 18;

export type ActiveTab = 'udhar' | 'stock' | 'gst';

export interface InventoryItem {
  id: string;
  name: string;
  unit: 'kg' | 'L' | 'pcs';
  price: number;
  stock: number;
  reorderLevel: number;
  hsn: string;
  gstSlab: GstSlab;
  category: 'grains' | 'oil' | 'dairy' | 'pantry' | 'personal';
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  balance: number;
  lastUpdated: string;
}

export interface ParsedLineItem {
  skuId: string;
  name: string;
  quantity: number;
  unit: 'kg' | 'L' | 'pcs';
  unitPrice: number;
  lineTotal: number;
  hsn: string;
  gstSlab: GstSlab;
}

export interface Transaction {
  id: string;
  timestamp: string;
  intent: Exclude<VoiceIntent, 'query_summary' | 'undo'>;
  customerId?: string;
  customerName?: string;
  items: ParsedLineItem[];
  amount: number;
  gstAmount: number;
  gstSlab: GstSlab;
  hsn: string;
  rawTranscript: string;
  language: ResolvedLanguage;
}

export interface ClarificationOption {
  id: string;
  label: string;
  value: string;
}

export interface ParseResult {
  status: ParseStatus;
  confidence: number;
  intent: VoiceIntent;
  language: ResolvedLanguage;
  rawTranscript: string;
  customerId?: string;
  customerName?: string;
  items: ParsedLineItem[];
  amount: number;
  gstSlab: GstSlab;
  hsn: string;
  gstAmount: number;
  spokenReply: string;
  shortLabel: string;
  clarificationType?: 'customer' | 'amount';
  clarificationPrompt?: string;
  clarificationOptions?: ClarificationOption[];
  engine: 'deterministic' | 'gemini';
}

export interface StoreSnapshot {
  customers: Customer[];
  inventory: InventoryItem[];
  transactions: Transaction[];
}

export interface QuickVoiceChip {
  id: string;
  label: string;
  transcript: string;
  language: ResolvedLanguage;
}