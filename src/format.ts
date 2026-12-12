export const currency = (value: number) => value.toLocaleString('ko-KR');
export const money = (value: unknown) => currency(Number(value ?? 0));
export const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

/** 그리드 합계 행용: 해당 열의 값을 모두 더합니다. */
export function total<K extends string>(key: K) {
  return (rows: Array<Record<K, number>>) => currency(rows.reduce((sum, row) => sum + row[key], 0));
}

export function isoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const today = () => isoDate(new Date());

/** 비어 있는 첫 필수 항목의 이름을 돌려줍니다. */
export function missingField<T>(row: T, required: Array<[key: keyof T, label: string]>): string | undefined {
  return required.find(([key]) => String(row[key] ?? '').trim() === '')?.[1];
}
