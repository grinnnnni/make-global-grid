import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { ErpDataGrid, type GridColumn, type GridFilter } from '../components/ErpDataGrid';
import { departmentLookup, years } from '../data/lookups';
import { budgetViews, ledgerSummaries, monthlyExecution, summarizeBudgets, type MonthRow, type Summary } from '../data/selectors';
import { currency, money, percent } from '../format';
import { useStore } from '../store';
import { amountColumn, RateBar, renderRate, yearFilter } from './shared';

function YearSelect({ value, onChange }: { value: string; onChange: (year: string) => void }) {
  return (
    <label className="year-select">회계연도
      <select value={value} onChange={(event) => onChange(event.target.value)}>{years.map((year) => <option key={year}>{year}</option>)}</select>
    </label>
  );
}

const departmentFilters: GridFilter<Summary>[] = [yearFilter('2025'), { name: 'name', label: '예산부서', type: 'lookup', lookup: departmentLookup }];
const departmentColumns: GridColumn<Summary>[] = [
  { key: 'year', label: '회계연도', width: 70, align: 'center' },
  { key: 'name', label: '예산부서', width: 160 },
  amountColumn('annualBudget', '예산현액', 130),
  amountColumn('allocated', '배정액', 130),
  amountColumn('requested', '품의요구액', 130),
  amountColumn('executed', '집행액', 130),
  amountColumn('balance', '예산잔액', 130),
  { key: 'rate', label: '집행률', width: 240, render: renderRate },
];

export function DepartmentPage() {
  const { data } = useStore();
  const rows = useMemo(() => summarizeBudgets(budgetViews(data), (row) => row.department), [data]);
  return <ErpDataGrid headerTone="blue" rowKey="id" rows={rows} columns={departmentColumns} filters={departmentFilters} height={320} resizable exportName="부서별 집행 현황" />;
}

/** 눈금이 1, 2, 2.5, 5 단위로 떨어지도록 축의 간격을 정합니다. */
function axisTicks(max: number): number[] {
  if (max <= 0) return [0];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((unit) => unit * power >= rough) ?? 10) * power;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step);
}

function MonthlyChart({ rows, year }: { rows: MonthRow[]; year: string }) {
  const ticks = axisTicks(Math.max(...rows.map((row) => row.amount)));
  const top = ticks[ticks.length - 1] || 1;
  const peak = rows.reduce((best, row) => row.amount > best.amount ? row : best);
  return (
    <figure className="month-chart">
      <figcaption>{year}년 월별 집행액 <span>단위: 만원</span></figcaption>
      <div className="month-chart__plot">
        {ticks.map((tick) => (
          <div className="month-chart__tick" key={tick} style={{ bottom: `${tick / top * 100}%` }}><span>{currency(tick / 10000)}</span></div>
        ))}
        <div className="month-chart__bars">
          {rows.map((row) => (
            <div className="month-chart__slot" key={row.month} tabIndex={0} aria-label={`${row.label} 집행액 ${currency(row.amount)}원, ${row.count}건`}>
              <div className="month-chart__bar" style={{ height: `${row.amount / top * 100}%` }}>
                {row.amount > 0 && row.month === peak.month && <span className="month-chart__peak">{currency(row.amount / 10000)}</span>}
              </div>
              <div className="month-chart__tip" aria-hidden="true"><strong>{currency(row.amount)}원</strong>{row.label} · {row.count}건 · 누계 {currency(row.cumulative)}원</div>
              <span className="month-chart__label">{row.label}</span>
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}

const monthColumns: GridColumn<MonthRow>[] = [
  { key: 'month', label: '월', width: 80, align: 'center', render: (value) => `${String(value)}월` },
  { key: 'count', label: '집행건수', width: 90, align: 'right', render: money },
  amountColumn('amount', '집행액', 150),
  { key: 'cumulative', label: '누계', width: 150, align: 'right', render: money },
  { key: 'rate', label: '누적 집행률', width: 260, render: renderRate },
];

export function MonthlyPage() {
  const { data } = useStore();
  const [year, setYear] = useState('2024');
  const rows = useMemo(() => monthlyExecution(data, year), [data, year]);
  return (
    <div className="grid-stack">
      <YearSelect value={year} onChange={setYear} />
      <MonthlyChart rows={rows} year={year} />
      <ErpDataGrid headerTone="blue" rowKey="month" rows={rows} columns={monthColumns} exportName={`${year} 월별 집행 추이`} />
    </div>
  );
}

function ReportTable({ title, nameLabel, rows }: { title: string; nameLabel: string; rows: Summary[] }) {
  const budget = rows.reduce((sum, row) => sum + row.annualBudget, 0);
  const executed = rows.reduce((sum, row) => sum + row.executed, 0);
  return (
    <section>
      <h3>{title}</h3>
      <table>
        <thead><tr><th scope="col">{nameLabel}</th><th scope="col">예산현액</th><th scope="col">집행액</th><th scope="col">잔액</th><th scope="col">집행률</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}><th scope="row">{row.name}</th><td>{currency(row.annualBudget)}</td><td>{currency(row.executed)}</td><td>{currency(row.balance)}</td><td><RateBar value={row.rate} /></td></tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={5}>등록된 예산이 없습니다.</td></tr>}
        </tbody>
        <tfoot><tr><th scope="row">합계</th><td>{currency(budget)}</td><td>{currency(executed)}</td><td>{currency(budget - executed)}</td><td>{percent(budget ? executed / budget : 0)}</td></tr></tfoot>
      </table>
    </section>
  );
}

export function SettlementPage() {
  const { data } = useStore();
  const [year, setYear] = useState('2024');
  const budgets = useMemo(() => budgetViews(data).filter((row) => row.year === year), [data, year]);
  const ledger = useMemo(() => ledgerSummaries(data).filter((row) => row.year === year), [data, year]);
  const income = ledger.filter((row) => row.kind === '수익').reduce((sum, row) => sum + row.closing, 0);
  const expense = ledger.filter((row) => row.kind === '비용').reduce((sum, row) => sum + row.closing, 0);

  return (
    <div className="grid-stack">
      <div className="button-row">
        <YearSelect value={year} onChange={setYear} />
        <button type="button" className="button" onClick={() => window.print()}><Printer size={14} />인쇄</button>
      </div>
      <article className="report">
        <h2>{year} 회계연도 결산 보고서</h2>
        <dl className="report__totals">
          <div><dt>수입</dt><dd>{currency(income)}원</dd></div>
          <div><dt>지출</dt><dd>{currency(expense)}원</dd></div>
          <div><dt>차액</dt><dd>{currency(income - expense)}원</dd></div>
        </dl>
        <p className="report__note">수입과 지출은 전기된 전표 기준, 아래 집행액은 승인된 지출결의 기준입니다.</p>
        <ReportTable title="세부사업별 집행" nameLabel="세부사업" rows={summarizeBudgets(budgets, (row) => row.projectName)} />
        <ReportTable title="목별 집행" nameLabel="목" rows={summarizeBudgets(budgets, (row) => row.accountName)} />
        <ReportTable title="부서별 집행" nameLabel="예산부서" rows={summarizeBudgets(budgets, (row) => row.department)} />
      </article>
    </div>
  );
}
