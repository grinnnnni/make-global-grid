import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CircleCheck, CircleX, PencilLine, RotateCcw } from 'lucide-react';
import { ErpDataGrid, type GridAction, type GridColumn, type GridFilter } from '../components/ErpDataGrid';
import { LookupDialog } from '../components/LookupDialog';
import { approverLookup, categoryOptions, ownerLookup } from '../data/lookups';
import type { DocumentRow } from '../data/types';
import { currency, money, today } from '../format';
import { useStore } from '../store';
import { currentUser, useWorkspace } from '../workspace';
import { renderStatus, StatusBadge } from './shared';

const emptyDraft = { title: '', approver: '', content: '' };

export function DraftPage() {
  const { data, put } = useStore();
  const { notify, confirm, draftId, openDraft } = useWorkspace();
  const [form, setForm] = useState(emptyDraft);
  const [picking, setPicking] = useState(false);
  const change = (changes: Partial<typeof emptyDraft>) => setForm((current) => ({ ...current, ...changes }));

  // 임시 보관함에서 이어쓰기를 누르면 그 문서를 불러옵니다.
  useEffect(() => {
    const draft = data.documents.find((row) => row.id === draftId && row.status === '임시저장');
    if (draft) setForm({ title: draft.title, approver: draft.approver, content: draft.content });
    // 문서를 바꿔 열 때만 불러오고, 작성 중에는 덮어쓰지 않습니다.
  }, [draftId]);

  function write(status: DocumentRow['status']): number {
    return put('documents', {
      ...form, id: draftId ?? undefined, category: '일반기안', drafter: currentUser.name, team: currentUser.team, date: today(),
      amount: 0, status, opinion: '', decidedDate: '', refId: null,
    });
  }

  function keep() {
    if (!form.title.trim()) return notify('제목을 입력해 주세요.');
    openDraft(write('임시저장'));
    notify('임시 보관함에 저장했습니다.');
  }

  async function submit() {
    if (!form.title.trim()) return notify('제목을 입력해 주세요.');
    if (!form.approver) return notify('결재자를 선택해 주세요.');
    if (!form.content.trim()) return notify('내용을 입력해 주세요.');
    if (!await confirm(`${form.approver} 님에게 결재를 올릴까요?`, '결재 올리기')) return;
    write('결재중');
    startNew();
    notify('결재를 올렸습니다. 결재 대기함에서 확인할 수 있습니다.');
  }

  function startNew() {
    openDraft(null);
    setForm(emptyDraft);
  }

  return (
    <div className="document-form">
      <div className="button-row">
        <button type="button" className="button button--primary" onClick={submit}>결재 올리기</button>
        <button type="button" className="button" onClick={keep}>임시저장</button>
        <button type="button" className="button" onClick={startNew}>새 문서</button>
        {draftId !== null && <span className="document-form__state">문서 {draftId}번을 이어 쓰는 중</span>}
      </div>
      <dl className="document-meta">
        <div><dt>기안자</dt><dd>{currentUser.name}</dd></div>
        <div><dt>부서</dt><dd>{currentUser.team}</dd></div>
        <div><dt>기안일</dt><dd>{today()}</dd></div>
        <div>
          <dt>결재자</dt>
          <dd>{form.approver || '선택 안 함'} <button type="button" className="button button--small" onClick={() => setPicking(true)}>결재자 찾기</button></dd>
        </div>
      </dl>
      <label className="document-form__field"><span>제목</span><input value={form.title} onChange={(event) => change({ title: event.target.value })} /></label>
      <label className="document-form__field"><span>내용</span><textarea rows={14} value={form.content} onChange={(event) => change({ content: event.target.value })} /></label>
      {picking && <LookupDialog source={approverLookup} onSelect={({ name }) => change({ approver: name })} onClose={() => setPicking(false)} />}
    </div>
  );
}

const filters: GridFilter<DocumentRow>[] = [
  { name: 'category', label: '문서종류', type: 'select', options: categoryOptions },
  { name: 'drafter', label: '기안자', type: 'lookup', lookup: ownerLookup },
  { name: 'title', label: '제목' },
  { name: 'date', label: '기안일자', type: 'date-range' },
];

const columns: GridColumn<DocumentRow>[] = [
  { key: 'id', label: '문서번호', width: 70, align: 'center' },
  { key: 'category', label: '문서종류', width: 80, align: 'center' },
  { key: 'title', label: '제목', width: 340 },
  { key: 'amount', label: '금액', width: 110, align: 'right', render: money },
  { key: 'drafter', label: '기안자', width: 80, align: 'center' },
  { key: 'team', label: '부서', width: 110, align: 'center' },
  { key: 'date', label: '기안일', width: 90, align: 'center' },
  { key: 'approver', label: '결재자', width: 80, align: 'center' },
  { key: 'status', label: '상태', width: 74, align: 'center', render: renderStatus },
];
const decidedColumns: GridColumn<DocumentRow>[] = [
  ...columns,
  { key: 'decidedDate', label: '처리일', width: 90, align: 'center' },
  { key: 'opinion', label: '의견', width: 240 },
];

function approvalFacts(row: DocumentRow): Array<[label: string, value: string]> {
  const facts: Array<[string, string]> = [['결재자', row.approver || '선택 안 함']];
  if (row.category !== '일반기안') facts.unshift(['금액', `${currency(row.amount)}원`]);
  if (row.decidedDate) facts.push(['처리일', row.decidedDate]);
  return facts;
}

function DocumentList({ status, actions }: { status: DocumentRow['status']; actions?: GridAction<DocumentRow>[] }) {
  const { data, decide } = useStore();
  const { notify, confirm, linkedDocument, clearLinkedDocument } = useWorkspace();
  const [link, setLink] = useState<{ id?: number; count: number }>({ count: 0 });
  const viewRef = useRef<HTMLElement>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [opinion, setOpinion] = useState('');
  const rows = useMemo(() => data.documents.filter((row) => row.status === status), [data.documents, status]);
  const open = rows.find((row) => row.id === openId);
  const waiting = status === '결재중';

  // 다른 화면에서 문서를 눌러 들어오면 그 문서를 펼칩니다.
  useEffect(() => {
    if (linkedDocument?.status !== status) return;
    const { id } = linkedDocument;
    if (id !== openId) setOpinion('');
    setOpenId(id);
    setLink(({ count }) => ({ id, count: count + 1 }));
    clearLinkedDocument();
  }, [linkedDocument]);

  useEffect(() => {
    if (link.count > 0) viewRef.current?.scrollIntoView({ block: 'nearest' });
  }, [link]);

  async function process(targets: DocumentRow[], result: '승인' | '반려') {
    if (targets.length === 0) return notify('처리할 문서를 선택해 주세요.');
    if (result === '반려' && !opinion.trim()) return notify('문서를 열어 아래 의견란에 반려 사유를 적어 주세요.');
    if (!await confirm(`선택한 문서 ${targets.length}건을 ${result}할까요?`, result)) return;
    targets.forEach((row) => decide(row, result, opinion.trim()));
    setOpenId(null);
    setOpinion('');
    notify(`${targets.length}건을 ${result}했습니다.`);
  }

  const waitingActions: GridAction<DocumentRow>[] = [
    { label: '승인', icon: <CircleCheck />, tone: 'green', onClick: (targets) => process(targets, '승인') },
    { label: '반려', icon: <CircleX />, tone: 'red', onClick: (targets) => process(targets, '반려') },
  ];

  return (
    <div className="grid-stack">
      {/* key를 바꿔 검색 조건을 처음으로 돌립니다. 남아 있던 조건 때문에 펼친 문서가 목록에서 빠지지 않게 합니다. */}
      <ErpDataGrid
        key={link.count} selectedKey={link.id}
        headerTone="blue" rowIndicator checkable={waiting || actions !== undefined} rowKey="id" rows={rows}
        columns={status === '승인' || status === '반려' ? decidedColumns : columns}
        filters={filters} actions={waiting ? waitingActions : actions} height={300} resizable exportName={`${status} 문서`}
        onRowClick={(row) => { if (row.id !== openId) setOpinion(''); setOpenId(row.id); }} onSearch={() => setOpenId(null)} emptyMessage="문서가 없습니다."
      />
      {open ? (
        <article className="detail-panel document-view" key={open.id} ref={viewRef}>
          <header><h2>{open.title}</h2><StatusBadge value={open.status} /></header>
          <dl className="document-meta document-meta--four">
            <div><dt>문서번호</dt><dd>{open.id}</dd></div>
            <div><dt>문서종류</dt><dd>{open.category}</dd></div>
            <div><dt>기안자</dt><dd>{open.drafter} ({open.team})</dd></div>
            <div><dt>기안일</dt><dd>{open.date}</dd></div>
            {/* 둘째 줄은 항목 수만큼 칸을 비우고 시작해 오른쪽 끝에 맞춥니다. */}
            {approvalFacts(open).map(([label, value], index, facts) => (
              <div key={label} style={index === 0 ? { '--start': 5 - facts.length } as CSSProperties : undefined}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          <p className="document-view__content">{open.content || '작성된 내용이 없습니다.'}</p>
          {open.opinion && <p className="document-view__opinion"><strong>의견</strong> {open.opinion}</p>}
          {waiting && (
            <div className="document-view__decide">
              <label><span>결재 의견 (반려할 때 필수)</span><textarea rows={2} value={opinion} onChange={(event) => setOpinion(event.target.value)} /></label>
              <button type="button" className="button button--green" onClick={() => process([open], '승인')}><CircleCheck size={14} />승인</button>
              <button type="button" className="button button--red" onClick={() => process([open], '반려')}><CircleX size={14} />반려</button>
            </div>
          )}
        </article>
      ) : <p className="detail-hint">문서를 누르면 내용이 아래에 펼쳐집니다.</p>}
    </div>
  );
}

export const PendingPage = () => <DocumentList status="결재중" />;
export const ApprovedPage = () => <DocumentList status="승인" />;

export function DraftBoxPage() {
  const { remove } = useStore();
  const { notify, confirm, openPage, openDraft, draftId } = useWorkspace();

  function resume([row]: DocumentRow[]) {
    if (!row) return notify('이어 쓸 문서를 선택해 주세요.');
    openDraft(row.id);
    openPage('기안 작성');
  }

  async function removeRows(targets: DocumentRow[]) {
    if (targets.length === 0) return notify('삭제할 문서를 선택해 주세요.');
    if (!await confirm(`임시저장 문서 ${targets.length}건을 삭제할까요?`, '삭제')) return;
    if (targets.some((row) => row.id === draftId)) openDraft(null);
    remove('documents', targets.map((row) => row.id));
    notify(`${targets.length}건을 삭제했습니다.`);
  }

  return (
    <DocumentList
      status="임시저장"
      actions={[
        { label: '이어쓰기', icon: <PencilLine />, tone: 'green', onClick: resume },
        { label: '삭제', icon: <CircleX />, tone: 'red', onClick: removeRows },
      ]}
    />
  );
}

export function RejectedPage() {
  const { put } = useStore();
  const { notify, openPage, openDraft } = useWorkspace();

  function redraft([row]: DocumentRow[]) {
    if (!row) return notify('다시 작성할 문서를 선택해 주세요.');
    if (row.category === '품의') {
      openPage('품의 등록');
      return notify('품의 등록 화면에서 내용을 고친 뒤 다시 승인요청해 주세요.');
    }
    if (row.category === '지출결의') {
      openPage('지출결의 등록');
      return notify('지출결의 등록 화면에서 내용을 고친 뒤 다시 승인요청해 주세요.');
    }
    const copy = put('documents', {
      ...row, id: undefined, drafter: currentUser.name, team: currentUser.team, date: today(), status: '임시저장', opinion: '', decidedDate: '',
    });
    openDraft(copy);
    openPage('기안 작성');
  }

  return <DocumentList status="반려" actions={[{ label: '다시 작성', icon: <RotateCcw />, tone: 'green', onClick: redraft }]} />;
}
