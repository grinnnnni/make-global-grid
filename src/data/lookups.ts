import type { LookupRow, LookupSource } from '../components/LookupDialog';

function codeLookup(title: string, entries: Array<[code: string, name: string]>): LookupSource {
  return {
    title,
    columns: [{ key: 'code', label: '코드', width: 120 }, { key: 'name', label: '명칭' }],
    rows: entries.map(([code, name]) => ({ code, name })),
    valueKey: 'name',
  };
}

export function nameOf(source: LookupSource, code: string): string {
  return source.rows.find((row) => row.code === code)?.name ?? '';
}

export const budgetUnitLookup = codeLookup('예산단위 찾기', [['U001', '서울특별시'], ['U002', '여성능력개발원'], ['U003', '성인지예산추진사업']]);
export const departmentLookup = codeLookup('예산부서 찾기', [
  ['D100', '경영기획본부'], ['D200', '여성능력개발원'], ['D210', '여능원기관운영'], ['D300', '기술사업본부'], ['D900', '서울특별시'],
]);
export const accountUnitLookup = codeLookup('회계단위 찾기', [['A01', '회계단위명'], ['A02', '전북공유시설관리재단']]);
export const accountTypeLookup = codeLookup('회계구분 찾기', [['10', '일반회계'], ['20', '특별회계']]);
export const projectLookup = codeLookup('세부사업 찾기', [
  ['DBIZ20230001', '학대피해아동 보호 및 예방'], ['DBIZ20230002', '신규 영역 대응(미디어 리터러시)'], ['DBIZ20250001', '기관 일상경비 운영'],
]);
export const itemLookup = codeLookup('세항 찾기', [['112', '대여금회수수입'], ['131', '보증금회수수입'], ['153', '금융기관차입금수입']]);
export const accountLookup = codeLookup('목 찾기', [
  ['10101', '급여'], ['30101', '아동학대사례관리'], ['30103', '학대피해아동보호 및 예방 기획사업'], ['33101', '기획사업'], ['33102', '부서운영비'],
]);
/** 세목 코드의 앞 5자리가 목 코드입니다. */
export const detailLookup = codeLookup('세목 찾기', [
  ['1010103', '급여(본부)'], ['3010102', '아동학대사례관리'], ['3010301', '학대피해아동보호 및 기획사업'],
  ['3310101', '사업평가'], ['3310102', '사업장방문'], ['3310103', '사업연구'], ['3310104', '사업홍보'],
  ['3310201', '부서운영비'], ['3310202', '업무추진비'], ['3310203', '장비유지보수비'],
]);
export const teamLookup = codeLookup('지출부서 찾기', [['T101', '경영혁신팀'], ['T102', '재무회계팀'], ['T103', '인사총무팀'], ['T201', '사업운영팀']]);

export const ownerLookup: LookupSource = {
  title: '담당자 찾기',
  columns: [{ key: 'code', label: '사번', width: 100 }, { key: 'name', label: '이름', width: 110 }, { key: 'team', label: '부서' }],
  rows: [
    { code: '20170003', name: '김민지', team: '경영혁신팀' },
    { code: '20180012', name: '김한길', team: '경영혁신팀' },
    { code: '20190034', name: '이규호', team: '재무회계팀' },
    { code: '20200056', name: '임민혁', team: '경영혁신팀' },
    { code: '20210078', name: '박서연', team: '인사총무팀' },
    { code: '20220091', name: '최지훈', team: '사업운영팀' },
  ],
  valueKey: 'name',
};
export const approverLookup: LookupSource = { ...ownerLookup, title: '결재자 찾기' };

export type LedgerAccount = { code: string; name: string; kind: '자산' | '부채' | '수익' | '비용' };
export const ledgerAccounts: LedgerAccount[] = [
  { code: '10301', name: '보통예금', kind: '자산' },
  { code: '25301', name: '미지급금', kind: '부채' },
  { code: '40101', name: '보조금수익', kind: '수익' },
  ...accountLookup.rows.map((row: LookupRow) => ({ code: row.code, name: row.name, kind: '비용' as const })),
];
export const ledgerLookup: LookupSource = {
  title: '계정과목 찾기',
  columns: [{ key: 'code', label: '계정코드', width: 100 }, { key: 'name', label: '계정명' }, { key: 'kind', label: '구분', width: 80 }],
  rows: ledgerAccounts,
  valueKey: 'name',
};

const options = (values: string[]) => values.map((value) => ({ label: value, value }));
/** 예시 데이터의 첫해인 2024년부터 올해까지, 최근 연도 먼저 */
export const years = Array.from({ length: Math.max(2, new Date().getFullYear() - 2023) }, (_, index) => String(2024 + index)).reverse();
export const budgetTypes = ['당해예산', '추경예산'];
export const expenseTypes = ['자본', '경상'];
export const requestTypes = ['일반', '물품', '용역', '급여', '기타/사업소득', '공사(수선)', '일상경비교부'];
export const paymentMethods = ['계좌이체', '법인카드', '현금'];
export const voucherKinds = ['대체', '입금', '출금'];
export const approvalStatuses = ['작성중', '결재중', '승인', '반려'];
export const yearOptions = options(years);
export const budgetTypeOptions = options(budgetTypes);
export const expenseTypeOptions = options(expenseTypes);
export const requestTypeOptions = options(requestTypes);
export const paymentMethodOptions = options(paymentMethods);
export const voucherKindOptions = options(voucherKinds);
export const approvalStatusOptions = options(approvalStatuses);
export const voucherStatusOptions = options(['미전기', '전기']);
export const categoryOptions = options(['일반기안', '품의', '지출결의']);
