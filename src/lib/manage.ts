export function isValidManageToken(t: string): boolean {
  return /^[a-f0-9]{64}$/.test(t);
}

export function canManage(startsAt: Date | string, now: Date, cutoffHours: number): boolean {
  return new Date(startsAt).getTime() - now.getTime() >= cutoffHours * 3600000;
}
