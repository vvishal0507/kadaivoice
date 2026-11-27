import { NextResponse } from 'next/server';
import { Customer, InventoryItem, LanguageCode, ParseResult } from '@/types';
import { parseVoiceCommand } from '@/lib/voiceParser';

interface ParseRequestBody {
  transcript?: string;
  language?: LanguageCode;
  customers?: Customer[];
  inventory?: InventoryItem[];
}

interface GeminiResponseShape {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

async function tryGeminiParse(
  transcript: string,
  language: LanguageCode,
  customers: Customer[],
  inventory: InventoryItem[]
): Promise<ParseResult | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return null;
  }

  try {
    const customerList = customers.map((c) => `${c.id}: ${c.name}`).join(', ');
    const skuList = inventory
      .map((i) => `${i.id}: ${i.name} (₹${i.price}/${i.unit}, HSN ${i.hsn}, GST ${i.gstSlab}%)`)
      .join('; ');

    const prompt = [
      'You are KadaiVoice, an Indian Kirana voice ledger parser.',
      `Transcript: "${transcript}"`,
      `Preferred Language: ${language}`,
      `Customers: [${customerList}]`,
      `Inventory: [${skuList}]`,
      'Return ONLY valid JSON matching:',
      '{"status":"ok|retry_noise|needs_clarification","confidence":0.0-1.0,"intent":"sale_udhar|sale_cash|udhar_payment|stock_restock|query_summary|undo","language":"ta|hi|en","customerId":"optional","customerName":"optional","items":[{"skuId":"id","quantity":1}],"amount":0,"spokenReply":"1 crisp sentence in same language","shortLabel":"max 4 words","clarificationType":"customer|amount optional","clarificationPrompt":"max 3 words optional","clarificationOptionIds":["id1","id2"]}',
      'If customer name matches multiple people (like Murugan Auto vs Murugan Tailor), set status="needs_clarification" and clarificationType="customer".',
    ].join('\n');

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(4500),
      }
    );

    if (!res.ok) return null;

    const payload = (await res.json()) as GeminiResponseShape;
    const rawJson = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) return null;

    const parsed = JSON.parse(rawJson) as {
      status?: ParseResult['status'];
      confidence?: number;
      intent?: ParseResult['intent'];
      language?: ParseResult['language'];
      customerId?: string;
      customerName?: string;
      items?: Array<{ skuId: string; quantity: number }>;
      amount?: number;
      spokenReply?: string;
      shortLabel?: string;
      clarificationType?: 'customer' | 'amount';
      clarificationPrompt?: string;
      clarificationOptionIds?: string[];
    };

    if (!parsed.status || !parsed.intent || !parsed.language) return null;

    const mappedItems = (parsed.items ?? [])
      .map((entry) => {
        const sku = inventory.find((i) => i.id === entry.skuId);
        if (!sku) return null;
        const qty = Number(entry.quantity) > 0 ? Number(entry.quantity) : 1;
        return {
          skuId: sku.id,
          name: sku.name,
          quantity: qty,
          unit: sku.unit,
          unitPrice: sku.price,
          lineTotal: Math.round(qty * sku.price * 100) / 100,
          hsn: sku.hsn,
          gstSlab: sku.gstSlab,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const computedSum = mappedItems.reduce((acc, i) => acc + i.lineTotal, 0);
    const amount = Number(parsed.amount) > 0 ? Number(parsed.amount) : computedSum;
    const dominant = mappedItems[0];
    const gstSlab = dominant?.gstSlab ?? 5;
    const hsn = dominant?.hsn ?? '1006';
    const gstAmount = gstSlab > 0 ? Math.round(((amount * gstSlab) / (100 + gstSlab)) * 100) / 100 : 0;

    const clarificationOptions =
      parsed.clarificationType === 'customer' && parsed.clarificationOptionIds?.length
        ? parsed.clarificationOptionIds
            .map((id) => customers.find((c) => c.id === id))
            .filter((c): c is Customer => Boolean(c))
            .map((c) => ({ id: c.id, label: c.name, value: c.id }))
        : undefined;

    return {
      status: parsed.status,
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.9,
      intent: parsed.intent,
      language: parsed.language,
      rawTranscript: transcript,
      customerId: parsed.customerId,
      customerName: parsed.customerName,
      items: mappedItems,
      amount,
      gstSlab,
      hsn,
      gstAmount,
      spokenReply: parsed.spokenReply ?? '',
      shortLabel: parsed.shortLabel ?? 'Saved',
      clarificationType: parsed.clarificationType,
      clarificationPrompt: parsed.clarificationPrompt,
      clarificationOptions,
      engine: 'gemini',
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ParseRequestBody;
    const transcript = typeof body.transcript === 'string' ? body.transcript : '';
    const language: LanguageCode = body.language ?? 'auto';
    const customers = Array.isArray(body.customers) ? body.customers : [];
    const inventory = Array.isArray(body.inventory) ? body.inventory : [];

    const geminiResult = await tryGeminiParse(transcript, language, customers, inventory);
    if (geminiResult) {
      return NextResponse.json(geminiResult);
    }

    const deterministicResult = parseVoiceCommand(transcript, language, customers, inventory);
    return NextResponse.json(deterministicResult);
  } catch {
    return NextResponse.json(
      {
        status: 'retry_noise',
        confidence: 0,
        intent: 'sale_cash',
        language: 'en',
        rawTranscript: '',
        items: [],
        amount: 0,
        gstSlab: 0,
        hsn: '0000',
        gstAmount: 0,
        spokenReply: 'Too much noise, please repeat.',
        shortLabel: 'Noisy audio · Repeat',
        engine: 'deterministic',
      } satisfies ParseResult,
      { status: 200 }
    );
  }
}