import { Injectable } from '@angular/core';
import { AppState, SubscriptionItem } from './models';

const STORAGE_KEY = 'subsentry.v1';

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class StorageService {
  load(): AppState {
    const parsed = safeParseJson<AppState>(localStorage.getItem(STORAGE_KEY));
    if (!parsed || !Array.isArray(parsed.items)) return { items: [] };

    // basic cleanup
    const items = parsed.items
      .filter((x: any) => x && typeof x.id === 'string')
      .map((x: any) => ({
        ...x,
        status: x.status === 'canceled' ? 'canceled' : 'active',
        currency: typeof x.currency === 'string' ? x.currency : 'USD',
      })) as SubscriptionItem[];

    return { items };
  }

  save(state: AppState): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  exportJson(state: AppState): string {
    return JSON.stringify(state, null, 2);
  }

  importJson(raw: string): AppState {
    const parsed = safeParseJson<AppState>(raw);
    if (!parsed || !Array.isArray(parsed.items)) throw new Error('Invalid JSON');
    return { items: parsed.items as SubscriptionItem[] };
  }

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  }
}
