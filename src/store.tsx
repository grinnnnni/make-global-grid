import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { expenditureDocument, expenditureVoucher, requestDocument, sampleData } from './data/sample';
import type { Data, DocumentRow, ExpenditureRow, RequestRow, Table } from './data/types';
import { today } from './format';

const STORAGE_KEY = 'govgrid:data:v1';

type Row<K extends Table> = Data[K][number];
type Change = (data: Data) => Data;

function load(): Data {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Data;
  } catch {
    // 저장소를 못 쓰거나 내용이 깨졌으면 예시 데이터로 시작합니다.
  }
  return sampleData();
}

function withTable<K extends Table>(data: Data, table: K, change: (rows: Row<K>[]) => Row<K>[]): Data {
  return { ...data, [table]: change(data[table] as Row<K>[]) };
}

function patched<K extends Table>(data: Data, table: K, id: number, changes: Partial<Row<K>>): Data {
  return withTable(data, table, (rows) => rows.map((row) => row.id === id ? { ...row, ...changes } : row));
}

/** 있으면 바꾸고 없으면 맨 앞에 넣습니다. */
function upserted<K extends Table>(data: Data, table: K, row: Row<K>): Data {
  return withTable(data, table, (rows) => rows.some(({ id }) => id === row.id) ? rows.map((old) => old.id === row.id ? row : old) : [row, ...rows]);
}

const nextIdOf = (rows: Array<{ id: number }>) => rows.reduce((max, row) => Math.max(max, row.id), 0) + 1;

/** 저장본과 내용이 다른 표만 고릅니다. 행 순서와 isNew 표시는 무시합니다. */
function changedTables(current: Data, saved: Data): Table[] {
  const content = (rows: Array<{ id: number }>) => JSON.stringify([...rows].sort((a, b) => a.id - b.id).map((row) => ({ ...row, isNew: undefined })));
  return (Object.keys(current) as Table[]).filter((table) => current[table] !== saved[table] && content(current[table]) !== content(saved[table]));
}

function useStoreValue() {
  const [data, setData] = useState(load);
  const [dirty, setDirty] = useState<Table[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);
  // current: 화면에 보이는 데이터, saved: 마지막으로 저장한 데이터
  const current = useRef(data);
  const saved = useRef(data);

  const actions = useMemo(() => {
    function show() {
      setData(current.current);
      setDirty(changedTables(current.current, saved.current));
    }

    function persist(): boolean {
      let ok = true;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved.current));
      } catch {
        ok = false;
      }
      setSaveFailed(!ok);
      return ok;
    }

    /** 화면에만 반영합니다. 저장 버튼을 눌러야 남습니다. */
    function edit(change: Change) {
      current.current = change(current.current);
      show();
    }

    /** 화면과 저장본에 함께 반영합니다. 다른 행의 저장하지 않은 수정은 그대로 둡니다. */
    function commit(change: Change): boolean {
      current.current = change(current.current);
      saved.current = change(saved.current);
      show();
      return persist();
    }

    return {
      patch<K extends Table>(table: K, id: number, changes: Partial<Row<K>>) {
        edit((state) => patched(state, table, id, changes));
      },

      /** 새 행을 맨 앞에 넣고 새 id를 돌려줍니다. */
      insert<K extends Table>(table: K, row: Omit<Row<K>, 'id'>): number {
        const id = nextIdOf(current.current[table]);
        edit((state) => upserted(state, table, { ...row, id } as Row<K>));
        return id;
      },

      remove(table: Table, ids: number[]) {
        commit((state) => withTable(state, table, (rows) => rows.filter((row) => !ids.includes(row.id))));
      },

      /** 한 행만 바로 저장합니다. id가 없으면 새로 매깁니다. */
      put<K extends Table>(table: K, row: Omit<Row<K>, 'id'> & { id?: number }): number {
        const id = row.id ?? nextIdOf(current.current[table]);
        commit((state) => upserted(state, table, { ...row, id } as Row<K>));
        return id;
      },

      save(table: Table): boolean {
        const rows = current.current[table].map((row) => 'isNew' in row ? { ...row, isNew: undefined } : row);
        current.current = { ...current.current, [table]: rows };
        saved.current = { ...saved.current, [table]: rows };
        show();
        return persist();
      },

      submitRequest(row: RequestRow) {
        const document = requestDocument(row, nextIdOf(current.current.documents), today());
        commit((state) => upserted(upserted(state, 'requests', { ...row, status: '결재중', isNew: undefined }), 'documents', document));
      },

      submitExpenditure(row: ExpenditureRow) {
        const request = current.current.requests.find(({ id }) => id === row.requestId);
        if (!request) return;
        const document = expenditureDocument(row, request, nextIdOf(current.current.documents), today());
        commit((state) => upserted(upserted(state, 'expenditures', { ...row, status: '결재중', isNew: undefined }), 'documents', document));
      },

      /** 결재 중인 문서를 거둬들이고 원래 행을 다시 작성중으로 돌립니다. */
      withdraw(category: '품의' | '지출결의', refId: number) {
        commit((state) => withTable(
          patched(state, category === '품의' ? 'requests' : 'expenditures', refId, { status: '작성중' }),
          'documents',
          (rows) => rows.filter((row) => !(row.category === category && row.refId === refId && row.status === '결재중')),
        ));
      },

      /** 문서를 승인하거나 반려합니다. 지출결의를 승인하면 미전기 전표가 생깁니다. */
      decide(document: DocumentRow, status: '승인' | '반려', opinion: string) {
        const state = current.current;
        const expenditure = document.category === '지출결의' ? state.expenditures.find(({ id }) => id === document.refId) : undefined;
        const request = expenditure && state.requests.find(({ id }) => id === expenditure.requestId);
        const budget = request && state.budgets.find(({ id }) => id === request.budgetId);
        const voucher = status === '승인' && expenditure && request && budget
          ? expenditureVoucher(expenditure, request, budget, nextIdOf(state.vouchers))
          : undefined;
        commit((before) => {
          let after = patched(before, 'documents', document.id, { status, opinion, decidedDate: today() });
          if (document.category === '품의' && document.refId !== null) after = patched(after, 'requests', document.refId, { status });
          if (expenditure) after = patched(after, 'expenditures', expenditure.id, { status });
          return voucher ? upserted(after, 'vouchers', voucher) : after;
        });
      },

      reset() {
        current.current = sampleData();
        saved.current = current.current;
        show();
        persist();
      },
    };
  }, []);

  return { ...actions, data, dirty, saveFailed };
}

const StoreContext = createContext<ReturnType<typeof useStoreValue> | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  return <StoreContext.Provider value={useStoreValue()}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('StoreProvider 안에서만 쓸 수 있습니다.');
  return store;
}
