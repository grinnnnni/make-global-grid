import type { GridColumn, GridFilter } from '../components/ErpDataGrid';
import {
  accountLookup, accountTypeLookup, accountUnitLookup, budgetTypeOptions, budgetUnitLookup, departmentLookup,
  detailLookup, expenseTypeOptions, projectLookup, yearOptions,
} from '../data/lookups';
import type { BudgetView, RequestView } from '../data/selectors';
import { money, percent, total } from '../format';

export function StatusBadge({ value }: { value: unknown }) {
  return <span className={`status-badge status-badge--${String(value)}`}>{String(value)}</span>;
}

export const renderStatus = (value: unknown) => <StatusBadge value={value} />;

export function RateBar({ value }: { value: unknown }) {
  const rate = Number(value ?? 0);
  return (
    <span className="rate-bar">
      <span className="rate-bar__track"><span style={{ width: `${Math.min(100, rate * 100)}%` }} /></span>
      <span className="rate-bar__value">{percent(rate)}</span>
    </span>
  );
}

export const renderRate = (value: unknown) => <RateBar value={value} />;

export function yearFilter<T extends { year: string }>(defaultValue: string, group?: string): GridFilter<T> {
  return { name: 'year' as keyof T & string, label: '회계연도', group, type: 'select', options: yearOptions, defaultValue };
}

export function budgetFilters(year: string): GridFilter<BudgetView>[] {
  return [
    yearFilter(year, '기본'),
    { name: 'budgetType', label: '예산구분', group: '기본', type: 'select', options: budgetTypeOptions },
    { name: 'expenseType', label: '비용구분', group: '기본', type: 'select', options: expenseTypeOptions },
    { name: 'budgetUnit', label: '예산단위', group: '조직·회계', type: 'lookup', lookup: budgetUnitLookup },
    { name: 'department', label: '예산부서', group: '조직·회계', type: 'lookup', lookup: departmentLookup },
    { name: 'accountUnit', label: '회계단위', group: '조직·회계', type: 'lookup', lookup: accountUnitLookup },
    { name: 'accountType', label: '회계구분', group: '조직·회계', type: 'lookup', lookup: accountTypeLookup },
    { name: 'projectName', label: '세부사업', group: '사업·과목', type: 'lookup', lookup: projectLookup },
    { name: 'accountName', label: '목', group: '사업·과목', type: 'lookup', lookup: accountLookup },
    { name: 'detailName', label: '세목', group: '사업·과목', type: 'lookup', lookup: detailLookup },
    { name: 'entryDate', label: '등록일자', group: '기본', type: 'date-range' },
  ];
}

/** 예산을 설명하는 공통 열. 화면마다 뒤에 금액 열을 붙여 씁니다. */
export const budgetBaseColumns: GridColumn<BudgetView>[] = [
  { key: 'budgetType', label: '예산구분', width: 56, align: 'center' },
  { key: 'department', label: '예산부서', width: 84, align: 'center' },
  { key: 'projectCode', label: '세부사업', width: 93, align: 'center', span: 2 },
  { key: 'projectName', label: '세부사업명', width: 305 },
  { key: 'expenseType', label: '비용/자본구분', width: 93, align: 'center' },
  { key: 'itemCode', label: '세항', required: true, width: 56, align: 'center', span: 2 },
  { key: 'itemName', label: '세항명', width: 93 },
  { key: 'accountCode', label: '목', width: 56, align: 'center', span: 2 },
  { key: 'accountName', label: '목명', width: 139 },
  { key: 'detailCode', label: '세목', width: 56, align: 'center', span: 2 },
  { key: 'detailName', label: '세목명', width: 139 },
];

type AmountKey<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T] & string;

/** 천 단위 쉼표와 합계가 붙는 금액 열 */
export function amountColumn<T>(key: AmountKey<T>, label: string, width = 93): GridColumn<T> {
  return { key, label, width, align: 'right', render: money, summary: total(key) as unknown as (rows: T[]) => string };
}

export const requestInfoColumns: GridColumn<RequestView>[] = [
  { key: 'date', label: '품의일', width: 84, align: 'center' },
  { key: 'type', label: '품의유형', width: 94, align: 'center' },
  { key: 'name', label: '품의명', width: 260 },
  { key: 'requestNo', label: '품의번호', width: 64, align: 'center' },
];
