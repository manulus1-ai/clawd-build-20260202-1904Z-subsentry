export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function toMonthly(amount: number, cadence: 'weekly' | 'monthly' | 'yearly'): number {
  if (cadence === 'monthly') return amount;
  if (cadence === 'weekly') return (amount * 52) / 12;
  return amount / 12;
}
