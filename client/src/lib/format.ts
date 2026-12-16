export const DIFFICULTY_LABELS: Record<number, string> = {
  1: 'Лёгкий',
  2: 'Средний',
  3: 'Сложный',
};

export const VISIBILITY_LABELS: Record<string, string> = {
  public: 'Открытый',
  unlisted: 'По ссылке',
  private: 'Закрытый',
};

export function fmtDate(value?: string | Date | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function fmtDateTime(value?: string | Date | null) {
  if (!value) return '';
  return new Date(value).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function plural(n: number, one: string, few: string, many: string) {
  const mod10 = Math.abs(n) % 10;
  const mod100 = Math.abs(n) % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function pluralN(n: number, one: string, few: string, many: string) {
  return `${n} ${plural(n, one, few, many)}`;
}

export function secondaryScore(primary: number, scale: number[] = []) {
  if (!scale.length) return primary;
  const index = Math.max(0, Math.min(scale.length - 1, Math.round(primary)));
  return scale[index];
}
