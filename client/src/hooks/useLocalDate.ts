export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTzOffsetMinutes(date: Date = new Date()): number {
  return date.getTimezoneOffset();
}

export function useLocalDate() {
  const now = new Date();
  return {
    today: getLocalDateString(now),
    tzOffsetMinutes: getTzOffsetMinutes(now),
  };
}
