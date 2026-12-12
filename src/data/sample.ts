import {
  accountLookup, accountTypeLookup, accountUnitLookup, budgetUnitLookup, departmentLookup,
  detailLookup, itemLookup, nameOf, projectLookup,
} from './lookups';
import { isoDate } from '../format';
import type { ApprovalStatus, BudgetRow, Data, DocumentRow, ExpenditureRow, RequestRow, VoucherRow } from './types';

/** 자기 문서를 스스로 결재하지 않도록 결재자를 정합니다. */
const approverFor = (drafter: string) => drafter === '김민지' ? '박서연' : '김민지';

// [id, 연도, 예산단위, 예산부서, 회계단위, 회계구분, 세부사업, 세항, 세목, 등록일, 예산현액, 배정액]
type BudgetSeed = [number, string, string, string, string, string, string, string, string, string, number, number];
const P1 = 'DBIZ20230001';
const P2 = 'DBIZ20230002';
const P3 = 'DBIZ20250001';
const budgetSeeds: BudgetSeed[] = [
  [1, '2024', 'U001', 'D100', 'A01', '10', P1, '112', '1010103', '2024-01-01', 175675000, 0],
  [2, '2024', 'U002', 'D200', 'A01', '10', P1, '112', '1010103', '2024-02-01', 50000, 10000000],
  [3, '2024', 'U001', 'D100', 'A01', '10', P1, '131', '3310201', '2024-03-01', 1180000, 0],
  [4, '2024', 'U001', 'D100', 'A02', '10', P1, '131', '3310202', '2024-04-01', 4800999, 0],
  [5, '2024', 'U001', 'D100', 'A01', '10', P1, '131', '3310203', '2024-05-01', 2090800, 2088800],
  [6, '2024', 'U001', 'D100', 'A02', '10', P1, '153', '3010102', '2024-06-01', 2370000, 0],
  [7, '2024', 'U002', 'D210', 'A01', '20', P1, '153', '3010102', '2024-07-01', 98011000, 98011000],
  [8, '2024', 'U002', 'D210', 'A01', '20', P1, '153', '3010301', '2024-08-01', 1592000, 1592000],
  [9, '2024', 'U001', 'D100', 'A01', '10', P1, '153', '3310101', '2024-09-01', 3150000, 0],
  [10, '2024', 'U001', 'D100', 'A01', '10', P1, '153', '3310102', '2024-10-01', 1225000, 1225000],
  [11, '2024', 'U001', 'D100', 'A01', '10', P1, '153', '3310103', '2024-11-01', 42100000, 10000000],
  [12, '2024', 'U001', 'D100', 'A02', '10', P2, '153', '3310104', '2024-12-01', 8400000, 4200000],
  [13, '2024', 'U002', 'D200', 'A01', '10', P2, '153', '3310201', '2024-01-01', 3600000, 1800000],
  [14, '2024', 'U002', 'D210', 'A01', '20', P2, '153', '3310203', '2024-02-01', 5200000, 2600000],
  [15, '2025', 'U002', 'D100', 'A01', '10', P3, '153', '3310201', '2025-01-02', 60000000, 30000000],
  [16, '2025', 'U001', 'D900', 'A01', '10', P3, '153', '3310202', '2025-01-02', 50000000, 25000000],
  [17, '2025', 'U001', 'D100', 'A02', '10', P3, '153', '3310101', '2025-01-02', 20000000, 10000000],
  [18, '2025', 'U003', 'D300', 'A02', '10', P3, '153', '3310103', '2025-01-02', 30000000, 15000000],
  [19, '2025', 'U001', 'D900', 'A01', '10', P2, '153', '3310104', '2025-01-02', 25000000, 12500000],
  [20, '2025', 'U002', 'D200', 'A01', '20', P1, '153', '3010102', '2025-01-02', 80000000, 40000000],
];

const budgets: BudgetRow[] = budgetSeeds.map(([id, year, unit, department, accountUnit, accountType, project, item, detail, entryDate, annualBudget, allocated]) => ({
  id,
  year,
  budgetType: '당해예산',
  budgetUnit: nameOf(budgetUnitLookup, unit),
  department: nameOf(departmentLookup, department),
  accountUnit: nameOf(accountUnitLookup, accountUnit),
  accountType: nameOf(accountTypeLookup, accountType),
  projectCode: project,
  projectName: nameOf(projectLookup, project),
  expenseType: '자본',
  itemCode: item,
  itemName: nameOf(itemLookup, item),
  accountCode: detail.slice(0, 5),
  accountName: nameOf(accountLookup, detail.slice(0, 5)),
  detailCode: detail,
  detailName: nameOf(detailLookup, detail),
  entryDate,
  annualBudget,
  allocated,
}));

// [연도, 품의번호, 예산 id, 기안번호, 유형, 품의명, 품의일, 품의액, 담당자, 상태, 비고]
type RequestSeed = [number, number, number, string, string, string, string, number, string, ApprovalStatus, string?];
const requestSeeds: RequestSeed[] = [
  [2024, 112, 1, '88', '물품', '품의테스트#$#$@<>', '2024-09-02', 100, '임민혁', '작성중'],
  [2024, 89, 1, '80', '기타/사업소득', '예수금/지급명령 테스트1', '2024-07-17', 10000, '이규호', '결재중'],
  [2024, 55, 1, '53', '일반', '품의기안 로직 테스트용_김한길', '2024-04-11', 0, '김한길', '승인'],
  [2024, 54, 1, '53', '일반', '품의기안 로직 테스트용_김한길', '2024-04-11', 0, '김한길', '승인'],
  [2024, 53, 1, '91', '일반', '품의기안 로직 테스트용_김한길', '2024-04-11', 0, '김한길', '반려', 'test'],
  [2024, 40, 1, '30', '일반', '0원 품의 테스트_김한길', '2024-03-15', 0, '김한길', '승인'],
  [2024, 2, 1, '', '급여', '12월 초과근무수당', '2023-12-15', 30000, '김한길', '승인'],
  [2024, 1, 1, '94', '물품', '온풍기 구매', '2023-12-15', 50000, '김한길', '승인'],
  [2024, 120, 2, '100', '급여', '여성능력개발원 급여 품의', '2024-09-10', 40000, '이규호', '승인'],
  [2024, 121, 3, '101', '일반', '부서운영비 품의', '2024-03-11', 900000, '김한길', '승인'],
  [2024, 136, 4, '115', '일반', '업무추진비 품의', '2024-02-05', 2400000, '김한길', '승인'],
  [2024, 122, 5, '102', '용역', '장비 정기점검 용역', '2024-09-12', 1200000, '임민혁', '승인'],
  [2024, 123, 5, '103', '물품', '프린터 소모품 구매', '2024-09-13', 800000, '김한길', '승인'],
  [2024, 135, 6, '114', '일반', '사례관리 교육 운영', '2024-06-10', 1800000, '이규호', '승인'],
  [2024, 124, 7, '104', '일반', '사례관리 운영비(상반기)', '2024-01-15', 40000000, '이규호', '승인'],
  [2024, 128, 7, '108', '일반', '사례관리 운영비(하반기)', '2024-07-03', 45000000, '이규호', '승인'],
  [2024, 133, 9, '112', '용역', '사업평가 외부위원 위촉', '2024-11-04', 2400000, '최지훈', '승인'],
  [2024, 129, 11, '109', '용역', '1차 사업연구 용역', '2024-04-02', 15000000, '최지훈', '승인'],
  [2024, 130, 11, '110', '용역', '2차 사업연구 용역', '2024-09-05', 18000000, '최지훈', '승인'],
  [2024, 125, 12, '105', '용역', '홍보물 디자인 용역', '2024-09-15', 1000000, '김한길', '승인'],
  [2024, 126, 12, '106', '물품', '홍보 현수막 제작', '2024-09-16', 500000, '임민혁', '결재중'],
  [2024, 127, 13, '107', '일반', '부서 운영 물품 구입', '2024-09-17', 600000, '이규호', '승인'],
  [2024, 134, 14, '113', '용역', '정수기 유지보수', '2024-05-08', 3000000, '최지훈', '승인'],
  [2025, 1, 15, '1', '용역', '법인카드팝업테스트_LYJ', '2025-01-07', 3000000, '임민혁', '승인'],
  [2025, 4, 16, '3', '일반', 'pws품의', '2025-02-03', 1500000, '박서연', '승인'],
  [2025, 6, 15, '5', '기타/사업소득', '기타소득테스트', '2025-02-04', 800000, '이규호', '승인'],
  [2025, 9, 17, '8', '물품', '세금계산서테스트_JYR', '2025-02-10', 2200000, '최지훈', '승인'],
  [2025, 15, 15, '12', '기타/사업소득', '테스트', '2025-03-04', 500000, '김한길', '승인'],
  [2025, 35, 19, '30', '일반', 'ㄹㄹㄹㄹ', '2025-04-10', 1200000, '김한길', '승인'],
  [2025, 36, 18, '31', '기타/사업소득', '기타사업소득 테스트', '2025-04-10', 900000, '이규호', '승인'],
  [2025, 37, 16, '32', '물품', '계정과목 안뜨는 원인 찾기', '2025-04-11', 4300000, '임민혁', '승인'],
  [2025, 38, 15, '33', '일반', '예수금 테스트', '2025-04-14', 700000, '김한길', '승인'],
  [2025, 39, 16, '34', '기타/사업소득', '테테테', '2025-04-14', 600000, '김한길', '승인'],
  [2025, 42, 16, '37', '기타/사업소득', '0414테스트', '2025-04-14', 450000, '이규호', '승인'],
  [2025, 43, 15, '38', '일반', '테스트트트', '2025-04-22', 1000000, '김한길', '승인'],
  [2025, 44, 15, '39', '공사(수선)', '원인행위테스트', '2025-04-28', 12000000, '최지훈', '승인'],
  [2025, 46, 16, '41', '기타/사업소득', '기타/사업소득 관리종목 연결 확인', '2025-04-29', 350000, '이규호', '승인'],
  [2025, 55, 15, '50', '기타/사업소득', '결의 계좌번호 확인_KHG', '2025-05-19', 1100000, '김한길', '승인'],
  [2025, 67, 16, '61', '일상경비교부', '일상경비_테스트', '2025-06-09', 5000000, '박서연', '승인'],
  [2025, 70, 20, '64', '일반', '사례관리 지원금(상반기)', '2025-01-20', 30000000, '이규호', '승인'],
  [2025, 71, 20, '65', '용역', '상담실 환경 개선 용역', '2025-06-11', 7500000, '최지훈', '결재중'],
];

const requestId = (year: number, no: number) => year * 1000 + no;

const requests: RequestRow[] = requestSeeds.map(([year, requestNo, budgetId, draftNumber, type, name, date, amount, owner, status, note = '']) => ({
  id: requestId(year, requestNo),
  requestNo,
  budgetId,
  draftNumber,
  incomeDetail: 'N',
  changed: 'N',
  type,
  name,
  date,
  amount,
  returned: 0,
  owner,
  department: '경영혁신팀',
  contract: 'N',
  contractType: '',
  note,
  status,
}));

// [연도, 품의번호, 지출일, 거래처, 지급방법, 금액, 담당자, 상태]
type ExpenditureSeed = [number, number, string, string, string, number, string, ApprovalStatus];
const expenditureSeeds: ExpenditureSeed[] = [
  [2024, 124, '2024-01-25', '사례관리 지원센터', '계좌이체', 6200000, '이규호', '승인'],
  [2024, 136, '2024-02-20', '한빛회의실', '법인카드', 1200000, '김한길', '승인'],
  [2024, 124, '2024-02-23', '사례관리 지원센터', '계좌이체', 6400000, '이규호', '승인'],
  [2024, 121, '2024-03-20', '나래문구', '법인카드', 900000, '김한길', '승인'],
  [2024, 124, '2024-03-25', '사례관리 지원센터', '계좌이체', 6900000, '이규호', '승인'],
  [2024, 124, '2024-04-25', '사례관리 지원센터', '계좌이체', 7100000, '이규호', '승인'],
  [2024, 129, '2024-05-10', '미래정책연구소', '계좌이체', 7500000, '최지훈', '승인'],
  [2024, 134, '2024-05-22', '맑은샘정수', '계좌이체', 1500000, '최지훈', '승인'],
  [2024, 124, '2024-05-24', '사례관리 지원센터', '계좌이체', 6600000, '이규호', '승인'],
  [2024, 135, '2024-06-20', '배움터교육', '계좌이체', 1800000, '이규호', '승인'],
  [2024, 124, '2024-06-25', '사례관리 지원센터', '계좌이체', 6800000, '이규호', '승인'],
  [2024, 129, '2024-06-28', '미래정책연구소', '계좌이체', 7500000, '최지훈', '승인'],
  [2024, 128, '2024-07-25', '사례관리 지원센터', '계좌이체', 7300000, '이규호', '승인'],
  [2024, 136, '2024-08-14', '한빛회의실', '법인카드', 1200000, '김한길', '승인'],
  [2024, 128, '2024-08-23', '사례관리 지원센터', '계좌이체', 7500000, '이규호', '승인'],
  [2024, 128, '2024-09-25', '사례관리 지원센터', '계좌이체', 7000000, '이규호', '승인'],
  [2024, 122, '2024-09-27', '든든장비관리', '계좌이체', 1200000, '임민혁', '승인'],
  [2024, 127, '2024-09-30', '나래문구', '법인카드', 600000, '이규호', '승인'],
  [2024, 125, '2024-10-08', '그린디자인', '계좌이체', 1000000, '김한길', '승인'],
  [2024, 130, '2024-10-15', '미래정책연구소', '계좌이체', 9000000, '최지훈', '승인'],
  [2024, 128, '2024-10-25', '사례관리 지원센터', '계좌이체', 7600000, '이규호', '승인'],
  [2024, 134, '2024-11-20', '맑은샘정수', '계좌이체', 1500000, '최지훈', '승인'],
  [2024, 128, '2024-11-25', '사례관리 지원센터', '계좌이체', 7200000, '이규호', '승인'],
  [2024, 130, '2024-12-05', '미래정책연구소', '계좌이체', 9000000, '최지훈', '승인'],
  [2024, 133, '2024-12-13', '평가위원단', '계좌이체', 2400000, '최지훈', '승인'],
  [2024, 128, '2024-12-20', '사례관리 지원센터', '계좌이체', 8400000, '이규호', '결재중'],
  [2025, 70, '2025-01-31', '사례관리 지원센터', '계좌이체', 6000000, '이규호', '승인'],
  [2025, 1, '2025-02-14', '하늘시스템', '법인카드', 1000000, '임민혁', '승인'],
  [2025, 70, '2025-02-28', '사례관리 지원센터', '계좌이체', 6000000, '이규호', '승인'],
  [2025, 70, '2025-03-31', '사례관리 지원센터', '계좌이체', 6000000, '이규호', '승인'],
  [2025, 37, '2025-04-25', '든든장비관리', '계좌이체', 2000000, '임민혁', '승인'],
  [2025, 70, '2025-04-30', '사례관리 지원센터', '계좌이체', 6000000, '이규호', '승인'],
  [2025, 44, '2025-05-09', '새봄건설', '계좌이체', 4000000, '최지훈', '승인'],
  [2025, 70, '2025-05-30', '사례관리 지원센터', '계좌이체', 6000000, '이규호', '승인'],
  [2025, 9, '2025-06-05', '나래문구', '법인카드', 700000, '최지훈', '결재중'],
];

const expenditures: ExpenditureRow[] = expenditureSeeds.map(([year, no, date, payee, method, amount, owner, status], index) => ({
  id: index + 1, requestId: requestId(year, no), date, payee, method, amount, owner, status, note: '',
}));

export function requestDocument(row: RequestRow, id: number, date: string): DocumentRow {
  return {
    id, category: '품의', title: row.name, drafter: row.owner, team: row.department, approver: approverFor(row.owner), date,
    amount: row.amount, content: `${row.type} 품의입니다.${row.note ? `\n비고: ${row.note}` : ''}`,
    status: '결재중', opinion: '', decidedDate: '', refId: row.id,
  };
}

export function expenditureDocument(row: ExpenditureRow, request: RequestRow, id: number, date: string): DocumentRow {
  return {
    id, category: '지출결의', title: `${request.name} - ${row.payee}`, drafter: row.owner, team: request.department, approver: approverFor(row.owner), date,
    amount: row.amount, content: `거래처: ${row.payee}\n지급방법: ${row.method}\n품의번호: ${request.requestNo}${row.note ? `\n비고: ${row.note}` : ''}`,
    status: '결재중', opinion: '', decidedDate: '', refId: row.id,
  };
}

/** 승인된 지출결의를 (차) 비용 / (대) 보통예금 전표로 바꿉니다. */
export function expenditureVoucher(row: ExpenditureRow, request: RequestRow, budget: BudgetRow, id: number): VoucherRow {
  return {
    id, date: row.date, kind: '출금', summary: `${request.name} - ${row.payee}`, status: '미전기', expenditureId: row.id,
    lines: [
      { id: 1, accountCode: budget.accountCode, accountName: budget.accountName, debit: row.amount, credit: 0, memo: row.payee },
      { id: 2, accountCode: '10301', accountName: '보통예금', debit: 0, credit: row.amount, memo: row.method },
    ],
  };
}

function sampleDocuments(): DocumentRow[] {
  const decided = (document: DocumentRow, status: ApprovalStatus): DocumentRow => status === '결재중' ? document : {
    ...document,
    status: status === '반려' ? '반려' : '승인',
    decidedDate: document.date,
    opinion: status === '반려' ? '증빙 자료를 보완해 주세요.' : '',
  };
  const linked = [
    ...requests.filter((row) => row.status !== '작성중').map((row) => decided(requestDocument(row, 0, row.date), row.status)),
    ...expenditures.map((row) => {
      const request = requests.find(({ id }) => id === row.requestId)!;
      return decided(expenditureDocument(row, request, 0, row.date), row.status);
    }),
  ];
  const general = (title: string, date: string, status: DocumentRow['status'], content: string, opinion = ''): DocumentRow => ({
    id: 0, category: '일반기안', title, drafter: '김민지', team: '경영혁신팀', approver: approverFor('김민지'), date, amount: 0, content,
    status, opinion, decidedDate: status === '승인' || status === '반려' ? date : '', refId: null,
  });
  const reportDates = [...Array(11)].map((_, index) => isoDate(new Date(2025, 0, 10 + index * 14)));
  return [
    ...linked,
    ...reportDates.map((date) => general('격주 업무 보고', date, '승인', '지난 2주간의 업무 진행 상황을 보고합니다.')),
    general('상반기 워크숍 개최 계획', '2025-06-10', '결재중', '상반기 성과 공유를 위한 워크숍을 개최하고자 합니다.\n\n일시: 2025-06-27\n장소: 대회의실'),
    general('업무용 노트북 교체 건의', '2025-06-12', '결재중', '내용연수가 지난 노트북 5대의 교체를 건의합니다.'),
    general('재택근무 운영 지침 개정', '2025-05-07', '승인', '재택근무 운영 지침을 붙임과 같이 개정하고자 합니다.'),
    general('회의실 예약 방식 변경', '2025-05-21', '반려', '회의실 예약을 선착순에서 승인제로 변경하고자 합니다.', '부서 의견 수렴 결과를 추가해 주세요.'),
    general('하반기 교육 계획(안)', '2025-06-13', '임시저장', '하반기 직원 역량 교육 계획입니다.'),
    general('비품 재고 조사 실시', '2025-06-13', '임시저장', ''),
  ].sort((a, b) => b.date.localeCompare(a.date)).map((row, index, all) => ({ ...row, id: all.length - index }));
}

function sampleVouchers(): VoucherRow[] {
  const deposit = (date: string, amount: number): VoucherRow => ({
    id: 0, date, kind: '입금', summary: `${date.slice(0, 4)}년 보조금 입금`, status: '전기',
    lines: [
      { id: 1, accountCode: '10301', accountName: '보통예금', debit: amount, credit: 0, memo: '' },
      { id: 2, accountCode: '40101', accountName: '보조금수익', debit: 0, credit: amount, memo: '' },
    ],
  });
  const paid = expenditures.filter((row) => row.status === '승인').map((row): VoucherRow => {
    const request = requests.find(({ id }) => id === row.requestId)!;
    const budget = budgets.find(({ id }) => id === request.budgetId)!;
    // 마지막 한 건은 전기 처리를 해 볼 수 있게 남겨 둡니다.
    return { ...expenditureVoucher(row, request, budget, 0), status: row.date === '2025-05-30' ? '미전기' : '전기' };
  });
  return [deposit('2024-01-02', 350000000), deposit('2025-01-02', 265000000), ...paid]
    .sort((a, b) => b.date.localeCompare(a.date)).map((row, index, all) => ({ ...row, id: all.length - index }));
}

export function sampleData(): Data {
  return { budgets, requests, expenditures, documents: sampleDocuments(), vouchers: sampleVouchers() };
}
