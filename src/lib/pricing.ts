export function cashPrice(price: number | null, percent: number): number | null {
  if (price === null || percent <= 0 || percent >= 100) return null;
  return Math.round((price * (1 - percent / 100)) / 100) * 100;
}
