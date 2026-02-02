import { Component, computed, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

import { StorageService } from './storage.service';
import { SubscriptionItem } from './models';
import { daysUntil } from './date.util';
import { formatMoney, toMonthly } from './money.util';
import { IcsService } from './ics.service';
import { OcrService } from './ocr.service';

type ModalMode = 'manual' | 'ocr';

function uid(): string {
  return Math.random().toString(16).slice(2) + '-' + Date.now().toString(16);
}

function clampMerchant(s: string): string {
  const v = (s || '').trim();
  return v.length > 48 ? v.slice(0, 48) : v;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  currencies = ['USD', 'EUR', 'GBP', 'CHF'];

  private store = signal({ items: [] as SubscriptionItem[] });

  selectedId = signal<string | null>(null);
  selected = computed(() => {
    const id = this.selectedId();
    if (!id) return null;
    return this.store().items.find((x) => x.id === id) ?? null;
  });

  sortedItems = computed(() => {
    const items = [...this.store().items];
    // timeline-first: active upcoming first, then canceled.
    items.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
      return a.nextRenewalIso.localeCompare(b.nextRenewalIso);
    });
    return items;
  });

  // hero
  nextActive = computed(() => {
    return this.sortedItems().find((x) => x.status === 'active') ?? null;
  });

  monthlyBurn = computed(() => {
    return this.store().items
      .filter((x) => x.status === 'active')
      .reduce((sum, x) => sum + toMonthly(x.amount, x.cadence), 0);
  });

  savedMonthly = computed(() => {
    return this.store().items
      .filter((x) => x.status === 'canceled')
      .reduce((sum, x) => sum + toMonthly(x.amount, x.cadence), 0);
  });

  // modal + draft
  modalOpen = signal(false);
  modalMode = signal<ModalMode>('manual');

  draftMerchant = signal('');
  draftAmount = signal<number>(0);
  draftCurrency = signal('USD');
  draftCadence = signal<'weekly' | 'monthly' | 'yearly'>('monthly');
  draftNextIso = signal(this.defaultNextIso());

  ocrBusy = signal(false);
  ocrText = signal('');
  showRaw = signal(false);
  private ocrFileName: string | null = null;

  constructor(
    private storage: StorageService,
    private ics: IcsService,
    private ocr: OcrService
  ) {
    this.store.set(this.storage.load());

    effect(() => {
      this.storage.save(this.store());
    });
  }

  // ---------- UI helpers ----------

  money(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }

  daysUntilIso(iso: string): number {
    return daysUntil(iso);
  }

  badgeLabel(item: SubscriptionItem): string {
    if (item.status === 'canceled') return 'Canceled';
    const d = daysUntil(item.nextRenewalIso);
    if (d < 0) return `${Math.abs(d)}d overdue`;
    if (d === 0) return 'Today';
    return `${d}d`;
  }

  nextRenewalTitle(): string {
    const n = this.nextActive();
    if (!n) return 'No renewals yet';
    return `${n.merchant} • ${this.money(n.amount, n.currency)}`;
  }

  nextRenewalCountdown(): string {
    const n = this.nextActive();
    if (!n) return 'Add a subscription to see your next renewal.';
    const d = daysUntil(n.nextRenewalIso);
    if (d < 0) return `Was due ${Math.abs(d)} day(s) ago`; 
    if (d === 0) return 'Due today';
    return `Due in ${d} day(s) • ${n.nextRenewalIso}`;
  }

  monthlyBurnLabel(): string {
    // multi-currency note: we just show "~" USD-like number
    return `~${this.monthlyBurn().toFixed(0)}/mo`;
  }

  savedLabel(): string {
    return `~${this.savedMonthly().toFixed(0)}/mo`;
  }

  modalTitle(): string {
    return this.modalMode() === 'ocr' ? 'Scan a screenshot' : 'Quick add';
  }

  asNumber(v: any): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  // ---------- actions ----------

  select(id: string): void {
    this.selectedId.set(id);
  }

  updateSelected(patch: Partial<SubscriptionItem>): void {
    const sel = this.selected();
    if (!sel) return;
    const items = this.store().items.map((x) => {
      if (x.id !== sel.id) return x;
      return {
        ...x,
        ...patch,
        merchant: patch.merchant ? clampMerchant(patch.merchant) : x.merchant,
        lastUpdatedAt: Date.now(),
      };
    });
    this.store.set({ items });
  }

  cancelSelected(): void {
    const sel = this.selected();
    if (!sel) return;
    this.updateSelected({ status: 'canceled' });
  }

  keepSelected(): void {
    const sel = this.selected();
    if (!sel) return;
    this.updateSelected({ status: 'active' });
  }

  openAdd(mode: ModalMode): void {
    this.modalMode.set(mode);
    this.modalOpen.set(true);
    this.showRaw.set(false);
    this.ocrText.set('');
    this.ocrFileName = null;

    this.draftMerchant.set('');
    this.draftAmount.set(0);
    this.draftCurrency.set('USD');
    this.draftCadence.set('monthly');
    this.draftNextIso.set(this.defaultNextIso());
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  toggleRaw(): void {
    this.showRaw.set(!this.showRaw());
  }

  createFromDraft(source: 'manual' | 'ocr'): void {
    const merchant = clampMerchant(this.draftMerchant());
    if (!merchant) return;

    const item: SubscriptionItem = {
      id: uid(),
      merchant,
      amount: Math.max(0, this.draftAmount()),
      currency: this.draftCurrency(),
      cadence: this.draftCadence(),
      nextRenewalIso: this.draftNextIso(),
      status: 'active',
      createdAt: Date.now(),
      lastUpdatedAt: Date.now(),
      evidence: {
        source,
        rawText: source === 'ocr' ? this.ocrText() : undefined,
        fileName: source === 'ocr' ? this.ocrFileName ?? undefined : undefined,
      },
    };

    const items = [item, ...this.store().items];
    this.store.set({ items });
    this.selectedId.set(item.id);
    this.modalOpen.set(false);
  }

  async onFilePicked(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.ocrBusy.set(true);
    this.ocrText.set('');
    this.showRaw.set(false);
    this.ocrFileName = file.name;

    try {
      const text = await this.ocr.extractText(file);
      this.ocrText.set(text);

      const s = this.ocr.suggest(text);
      if (s.merchant) this.draftMerchant.set(s.merchant);
      if (typeof s.amount === 'number') this.draftAmount.set(s.amount);
      if (s.currency) this.draftCurrency.set(s.currency);
      if (s.cadence) this.draftCadence.set(s.cadence);
      if (s.nextRenewalIso) this.draftNextIso.set(s.nextRenewalIso);
    } catch (e) {
      this.ocrText.set(`(OCR failed) ${String(e)}`);
    } finally {
      this.ocrBusy.set(false);
      // allow re-selecting same file
      input.value = '';
    }
  }

  exportIcs(): void {
    const icsText = this.ics.build(this.store().items);
    this.download('subsentry-renewals.ics', icsText, 'text/calendar');
  }

  shareWin(): void {
    const saved = Math.round(this.savedMonthly());
    const burn = Math.round(this.monthlyBurn());
    const text = saved > 0
      ? `SubSentry win: I found ~$${burn}/mo in subscriptions and canceled ~$${saved}/mo.`
      : `SubSentry audit: I found ~$${burn}/mo in subscriptions I’d forgotten about.`;

    if (navigator.share) {
      navigator.share({ text }).catch(() => void 0);
      return;
    }

    navigator.clipboard?.writeText(text).catch(() => void 0);
    alert('Copied share text to clipboard.');
  }

  downloadJson(): void {
    const json = this.storage.exportJson(this.store());
    this.download('subsentry-export.json', json, 'application/json');
  }

  async importJsonFile(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const raw = await file.text();
    const st = this.storage.importJson(raw);

    // best-effort de-dupe by id
    const byId = new Map<string, SubscriptionItem>();
    for (const it of st.items) {
      if (!it?.id) continue;
      byId.set(it.id, it);
    }

    this.store.set({ items: [...byId.values()] });
    this.selectedId.set(null);
    input.value = '';
    this.modalOpen.set(false);
  }

  clearAll(): void {
    if (!confirm('Reset SubSentry? This clears your local data.')) return;
    this.storage.clear();
    this.store.set({ items: [] });
    this.selectedId.set(null);
    this.modalOpen.set(false);
  }

  seedExamples(): void {
    const now = Date.now();
    const demo: SubscriptionItem[] = [
      {
        id: uid(),
        merchant: 'Netflix',
        amount: 15.99,
        currency: 'USD',
        cadence: 'monthly',
        nextRenewalIso: this.defaultNextIso(3),
        status: 'active',
        createdAt: now,
        lastUpdatedAt: now,
        evidence: { source: 'manual' },
      },
      {
        id: uid(),
        merchant: 'Adobe',
        amount: 59.99,
        currency: 'USD',
        cadence: 'monthly',
        nextRenewalIso: this.defaultNextIso(11),
        status: 'active',
        createdAt: now,
        lastUpdatedAt: now,
        evidence: { source: 'manual' },
      },
      {
        id: uid(),
        merchant: 'Gym',
        amount: 29.0,
        currency: 'USD',
        cadence: 'monthly',
        nextRenewalIso: this.defaultNextIso(18),
        status: 'canceled',
        createdAt: now,
        lastUpdatedAt: now,
        evidence: { source: 'manual' },
      },
    ];

    this.store.set({ items: demo });
    this.selectedId.set(demo[0].id);
    this.modalOpen.set(false);
  }

  private defaultNextIso(addDays = 7): string {
    const d = new Date();
    d.setDate(d.getDate() + addDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private download(name: string, content: string, type: string): void {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}
