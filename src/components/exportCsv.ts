type ExportColumn = { key: string; label: string };

function cell(value: unknown): string {
  if (typeof value === 'number') return String(value);
  let text = String(value ?? '');
  // 엑셀이 글자를 수식으로 실행하지 않도록 막습니다.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** 엑셀에서 한글이 깨지지 않도록 BOM을 붙인 CSV를 내려받습니다. */
export function exportCsv(name: string, columns: ExportColumn[], rows: Array<Record<string, unknown>>) {
  const lines = [columns.map(({ label }) => cell(label)), ...rows.map((row) => columns.map(({ key }) => cell(row[key])))];
  const blob = new Blob(['﻿', lines.map((line) => line.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${name}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
