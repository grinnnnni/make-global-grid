import { useMemo, useState } from 'react';
import { CircleCheck, CircleX, FilePen, FoldVertical, Send, UnfoldVertical, UserRoundSearch } from 'lucide-react';
import { LookupDialog } from '../components/LookupDialog';
import { ownerLookup, years } from '../data/lookups';
import type { DocumentRow } from '../data/types';
import { isoDate } from '../format';
import { useStore } from '../store';
import { currentUser, useWorkspace } from '../workspace';

type Activity = { key: string; date: string; kind: '작성' | '기안' | '승인' | '반려'; document: DocumentRow };

/** 최근 활동에서 한 달 안에 묶어 보여주는 순서 */
const groups = [
  { kind: '기안', label: '결재 올린 문서', icon: Send },
  { kind: '승인', label: '승인한 문서', icon: CircleCheck },
  { kind: '반려', label: '반려한 문서', icon: CircleX },
  { kind: '작성', label: '임시저장한 문서', icon: FilePen },
] as const;
const MONTHS_PER_PAGE = 2;

function activitiesOf(documents: DocumentRow[], name: string): Activity[] {
  return documents.flatMap((document): Activity[] => {
    const found: Activity[] = [];
    if (document.drafter === name) found.push({ key: `${document.id}-draft`, date: document.date, kind: document.status === '임시저장' ? '작성' : '기안', document });
    if (document.approver === name && (document.status === '승인' || document.status === '반려')) {
      found.push({ key: `${document.id}-decide`, date: document.decidedDate, kind: document.status, document });
    }
    return found;
  }).sort((a, b) => b.date.localeCompare(a.date));
}

/** 1월 1일이 든 주의 일요일부터 12월 31일까지를 주 단위로 나눕니다. */
function weeksOf(year: number): Array<Array<string | null>> {
  const day = new Date(year, 0, 1);
  day.setDate(1 - day.getDay());
  const weeks: Array<Array<string | null>> = [];
  while (day.getFullYear() <= year) {
    weeks.push(Array.from({ length: 7 }, () => {
      const date = day.getFullYear() === year ? isoDate(day) : null;
      day.setDate(day.getDate() + 1);
      return date;
    }));
  }
  return weeks;
}

const levelOf = (count: number) => count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4;

function Heatmap({ year, activities }: { year: string; activities: Activity[] }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const weeks = useMemo(() => weeksOf(Number(year)), [year]);
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const { date } of activities) result.set(date, (result.get(date) ?? 0) + 1);
    return result;
  }, [activities]);

  return (
    <div className="heatmap">
      <div className="heatmap__scroll">
        <div className="heatmap__grid" role="img" aria-label={`${year}년 활동 ${activities.length}건`} onPointerLeave={() => setHovered(null)}>
          <div className="heatmap__days"><span>월</span><span>수</span><span>금</span></div>
          {weeks.map((week, index) => {
            const monthStart = week.find((date) => date?.endsWith('-01'));
            return (
              <div className="heatmap__week" key={index}>
                <span className="heatmap__month">{monthStart && `${Number(monthStart.slice(5, 7))}월`}</span>
                {week.map((date, day) => (
                  <i key={day} className={date ? `heatmap__cell heatmap__cell--${levelOf(counts.get(date) ?? 0)}` : 'heatmap__cell is-outside'} onPointerEnter={() => setHovered(date)} />
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <div className="heatmap__foot">
        <span>{hovered ? `${hovered} · 활동 ${counts.get(hovered) ?? 0}건` : '칸에 마우스를 올리면 그날의 활동 수가 보입니다.'}</span>
        <span className="heatmap__legend">적음 {[0, 1, 2, 3, 4].map((level) => <i key={level} className={`heatmap__cell heatmap__cell--${level}`} />)} 많음</span>
      </div>
    </div>
  );
}

function Timeline({ activities }: { activities: Activity[] }) {
  const { openDocument } = useWorkspace();
  const [monthCount, setMonthCount] = useState(MONTHS_PER_PAGE);
  const [folded, setFolded] = useState<string[]>([]);
  const months = [...new Set(activities.map(({ date }) => date.slice(0, 7)))];

  return (
    <>
      {months.slice(0, monthCount).map((month) => (
        <section className="timeline" key={month}>
          <h4><span><strong>{Number(month.slice(5))}월</strong> {month.slice(0, 4)}</span></h4>
          {groups.map(({ kind, label, icon: Icon }) => {
            const items = activities.filter((activity) => activity.kind === kind && activity.date.startsWith(month));
            if (items.length === 0) return null;
            const key = `${month}-${kind}`;
            const open = !folded.includes(key);
            return (
              <div className="timeline__group" key={kind}>
                <span className={`timeline__icon timeline__icon--${kind}`}><Icon size={15} /></span>
                <button type="button" className="timeline__head" aria-expanded={open} title={open ? '접기' : '펼치기'} onClick={() => setFolded((keys) => open ? [...keys, key] : keys.filter((item) => item !== key))}>
                  <span>{label} {items.length}건</span>{open ? <FoldVertical size={15} /> : <UnfoldVertical size={15} />}
                </button>
                {open && (
                  <ul>
                    {items.map(({ key: itemKey, date, document }) => (
                      <li key={itemKey}>
                        <button type="button" className="timeline__link" title="문서 열기" onClick={() => openDocument(document)}>{document.title}</button>
                        <span className={`timeline__category timeline__category--${document.category}`}>{document.category}</span>
                        <time dateTime={date}>{Number(date.slice(5, 7))}월 {Number(date.slice(8))}일</time>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      ))}
      {months.length > monthCount && <button type="button" className="button profile__more" onClick={() => setMonthCount(monthCount + MONTHS_PER_PAGE)}>활동 더 보기</button>}
    </>
  );
}

export function ProfilePage() {
  const { data } = useStore();
  const { openPage } = useWorkspace();
  const [code, setCode] = useState(currentUser.code);
  const [year, setYear] = useState('2025');
  const [picking, setPicking] = useState(false);
  const person = ownerLookup.rows.find((row) => row.code === code) ?? ownerLookup.rows[0];

  const all = useMemo(() => activitiesOf(data.documents, person.name), [data.documents, person.name]);
  const activities = all.filter((activity) => activity.date.startsWith(year));
  const drafted = data.documents.filter((row) => row.drafter === person.name);
  const waiting = data.documents.filter((row) => row.status === '결재중' && row.approver === person.name).length;
  const countOf = (status: DocumentRow['status']) => drafted.filter((row) => row.status === status).length;

  const cards = [
    { label: '결재할 문서', count: waiting, page: '결재 대기함', hint: '내 결재를 기다리는 문서' },
    { label: '진행 중', count: countOf('결재중'), page: '결재 대기함', hint: '올린 뒤 결재를 기다리는 문서' },
    { label: '승인', count: countOf('승인'), page: '결재 완료함', hint: '올려서 승인된 문서' },
    { label: '반려', count: countOf('반려'), page: '반려함', hint: '다시 손봐야 하는 문서' },
  ];

  return (
    <div className="profile">
      <aside className="profile__side">
        <span className="avatar avatar--large" aria-hidden="true">{person.name.slice(-2)}</span>
        <h2>{person.name}</h2>
        <p>{person.team}</p>
        <button type="button" className="button" onClick={() => setPicking(true)}><UserRoundSearch size={14} />다른 사람 보기</button>
        <dl>
          <div><dt>사번</dt><dd>{person.code}</dd></div>
          <div><dt>올린 문서</dt><dd>{drafted.length - countOf('임시저장')}건</dd></div>
          <div><dt>결재한 문서</dt><dd>{all.filter(({ kind }) => kind === '승인' || kind === '반려').length}건</dd></div>
        </dl>
      </aside>

      <div className="profile__main">
        <div className="profile__cards">
          {cards.map((card) => (
            <button type="button" key={card.label} onClick={() => openPage(card.page)}>
              <span>{card.label}</span><strong>{card.count}</strong><small>{card.hint}</small>
            </button>
          ))}
        </div>

        <section className="profile__box">
          <header>
            <h3>{year}년 활동 {activities.length}건</h3>
            <div className="segmented" role="group" aria-label="연도">
              {years.map((value) => <button type="button" key={value} aria-pressed={value === year} onClick={() => setYear(value)}>{value}</button>)}
            </div>
          </header>
          <Heatmap year={year} activities={activities} />
        </section>

        <section className="profile__activity">
          <h3>최근 활동</h3>
          {activities.length === 0
            ? <p className="profile__empty">{year}년 활동이 없습니다.</p>
            : <Timeline key={`${code}-${year}`} activities={activities} />}
        </section>
      </div>
      {picking && <LookupDialog source={{ ...ownerLookup, title: '사용자 찾기' }} onSelect={(row) => setCode(row.code)} onClose={() => setPicking(false)} />}
    </div>
  );
}
