export type Cadence = 'weekly' | 'monthly' | 'yearly';

export type SubscriptionStatus = 'active' | 'canceled';

export interface SubscriptionItem {
  id: string;
  merchant: string;
  note?: string;

  amount: number; // in currency units (e.g. 9.99)
  currency: string; // ISO-ish (USD, EUR, GBP)
  cadence: Cadence;

  nextRenewalIso: string; // YYYY-MM-DD
  status: SubscriptionStatus;

  createdAt: number;
  lastUpdatedAt: number;

  evidence?: {
    source: 'manual' | 'ocr';
    rawText?: string;
    fileName?: string;
  };
}

export interface AppState {
  items: SubscriptionItem[];
}
