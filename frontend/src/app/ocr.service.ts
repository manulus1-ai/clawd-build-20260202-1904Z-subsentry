import { Injectable } from '@angular/core';
import Tesseract from 'tesseract.js';
import { Cadence } from './models';
import { addDaysIso, todayIso } from './date.util';

export interface OcrSuggestion {
  merchant?: string;
  amount?: number;
  currency?: string;
  cadence?: Cadence;
  nextRenewalIso?: string;
  rawText: string;
}

const CURRENCY_HINTS: Array<{ code: string; symbols: string[] }> = [
  { code: 'USD', symbols: ['$', 'USD'] },
  { code: 'EUR', symbols: ['€', 'EUR'] },
  { code: 'GBP', symbols: ['£', 'GBP'] },
  { code: 'CHF', symbols: ['CHF'] },
];

@Injectable({ providedIn: 'root' })
export class OcrService {
  async extractText(file: File): Promise<string> {
    const { data } = await Tesseract.recognize(file, 'eng', {
      logger: () => void 0,
    });
    return (data.text || '').trim();
  }

  suggest(text: string): OcrSuggestion {
    const rawText = text;
    const cleaned = text.replace(/\s+/g, ' ').trim();

    const currency = this.detectCurrency(cleaned) ?? 'USD';
    const amount = this.detectAmount(cleaned);
    const cadence = this.detectCadence(cleaned);
    const merchant = this.detectMerchant(cleaned);

    // next renewal heuristic: if we see "trial" assume 7 days; otherwise 30 days for monthly
    let nextRenewalIso: string | undefined;
    if (/trial/i.test(cleaned)) {
      nextRenewalIso = addDaysIso(todayIso(), 7);
    } else if (cadence === 'weekly') {
      nextRenewalIso = addDaysIso(todayIso(), 7);
    } else if (cadence === 'yearly') {
      nextRenewalIso = addDaysIso(todayIso(), 365);
    } else {
      nextRenewalIso = addDaysIso(todayIso(), 30);
    }

    return { rawText, merchant, amount, currency, cadence, nextRenewalIso };
  }

  private detectCurrency(s: string): string | null {
    for (const c of CURRENCY_HINTS) {
      for (const sym of c.symbols) {
        if (s.toUpperCase().includes(sym.toUpperCase())) return c.code;
      }
    }
    return null;
  }

  private detectAmount(s: string): number | undefined {
    // match currency-ish amounts: 9.99, 9,99, $9.99, CHF 9.90
    const m = s.match(/(?:\b(?:USD|EUR|GBP|CHF)\b\s*)?(?:\$|€|£)?\s*(\d{1,4}(?:[\.,]\d{2})?)/i);
    if (!m) return undefined;
    const raw = m[1].replace(',', '.');
    const num = Number(raw);
    return Number.isFinite(num) ? num : undefined;
  }

  private detectCadence(s: string): Cadence {
    if (/per\s*week|weekly|\/week|every\s*week/i.test(s)) return 'weekly';
    if (/per\s*year|yearly|annual|\/year|every\s*year/i.test(s)) return 'yearly';
    return 'monthly';
  }

  private detectMerchant(s: string): string | undefined {
    // naive merchant guess: look for known tokens or first Title-ish word
    const known = ['NETFLIX', 'SPOTIFY', 'APPLE', 'GOOGLE', 'AMAZON', 'DISNEY', 'HULU', 'ADOBE'];
    for (const k of known) {
      if (s.toUpperCase().includes(k)) return titleCase(k);
    }

    const words = s
      .replace(/[^A-Za-z0-9\s]/g, ' ')
      .split(' ')
      .map((w) => w.trim())
      .filter(Boolean);

    const stop = new Set(['PAYMENT', 'PAID', 'RECEIPT', 'TOTAL', 'AMOUNT', 'CARD', 'VISA', 'MASTERCARD', 'THANK', 'YOU', 'SUBSCRIPTION', 'TRIAL']);
    for (const w of words) {
      if (w.length < 3) continue;
      if (stop.has(w.toUpperCase())) continue;
      // skip if looks like a number
      if (/^\d+$/.test(w)) continue;
      return titleCase(w);
    }

    return undefined;
  }
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(' ')
    .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : p))
    .join(' ');
}
