export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysLocal(days: number, base: Date = new Date()): string {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return getLocalDateString(next);
}
