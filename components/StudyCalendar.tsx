'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Flame } from 'lucide-react';
import { dayKey, isStudyDay, studyPlan, type StudyDay, type StudyData } from '@/lib/study';
import { calendarDays } from '@/lib/studyCalendar';

function dateLabel(key: string) {
  return key.split('-').reverse().join('/');
}

function summary(day?: StudyDay) {
  if (!day || !isStudyDay(day)) return 'Chưa có hoạt động';
  return [
    day.seconds && (day.seconds < 60 ? `${day.seconds} giây` : `${Math.floor(day.seconds / 60)} phút`),
    day.learned.length && `${day.learned.length} mục mới`,
    day.reviewed.length && `${day.reviewed.length} mục đã ôn`,
    day.lessons?.length && `${day.lessons.length} bài đã học`,
  ].filter(Boolean).join(' · ');
}

const moves: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };

export default function StudyCalendar({ data }: { data: StudyData }) {
  const [year, setYear] = useState<number>();
  const [selection, setSelection] = useState('');
  const scroll = useRef<HTMLDivElement>(null);
  const today = dayKey();
  const { cells, count, weeks } = useMemo(() => calendarDays(data.days, today, year), [data.days, today, year]);
  const years = Array.from(new Set(Object.keys(data.days)
    .filter(key => /^\d{4}-\d{2}-\d{2}$/.test(key) && key < today.slice(0, 4) && isStudyDay(data.days[key]))
    .map(key => key.slice(0, 4)))).sort().reverse();
  const { streak } = studyPlan(data);
  const selected = selection || cells[cells.length - 1].key;
  const day = data.days[selected];
  const topics = new Set([
    ...(day?.lessons || []).map(id => data.lessons[id]?.title),
    ...[...(day?.learned || []), ...(day?.reviewed || [])].map(id => data.items[id]?.topic),
  ].filter(Boolean));

  useEffect(() => {
    const area = scroll.current;
    if (area) area.scrollLeft = area.scrollWidth;
  }, [year, today]);

  return (
    <section className="study-surface calendar" aria-label="Lịch học cá nhân">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h2 className="flex items-center gap-2">
            <CalendarDays size={21} className="text-emerald-700" />
            Lịch học của bạn
          </h2>
          <span className="font-semibold text-sm text-emerald-800">{count} ngày học</span>
          {streak > 0 && !year && (
            <span className="flex items-center gap-1 text-sm font-semibold text-orange-800">
              <Flame size={17} className="text-orange-500" />{streak} ngày liên tiếp
            </span>
          )}
        </div>
        {years.length ? (
          <select className="rounded-lg border bg-white px-2 py-2 text-sm" aria-label="Khoảng thời gian"
            value={year || ''} onChange={e => {
              setYear(Number(e.target.value) || undefined);
              setSelection('');
            }}>
            <option value="">365 ngày qua</option>
            {years.map(y => <option key={y} value={y}>Năm {y}</option>)}
          </select>
        ) : <span className="text-sm text-slate-600">365 ngày qua</span>}
      </div>
      <div className="calendar-body">
        <div aria-hidden className="calendar-labels">
          {['T2', '', 'T4', '', 'T6', '', 'CN'].map((label, i) => <span key={i}>{label}</span>)}
        </div>
        <div className="overflow-x-auto" ref={scroll}>
          <div className="calendar-grid" role="group" aria-label="Chọn ngày học bằng phím mũi tên"
            style={{ gridTemplateColumns: `repeat(${weeks}, minmax(var(--cell), 1fr))` }}>
            {cells.map(({ key, week, month, monthStart }) => (
              monthStart && week < weeks - 1 && (
                <span key={key} aria-hidden className="calendar-month" style={{ gridColumn: week + 1 }}>
                  Th {month}
                </span>
              )
            ))}
            {cells.map(({ key, week, weekday, shade }, i) => {
              const label = dateLabel(key) + ' · ' + summary(data.days[key]);
              return (
                <button
                  key={key}
                  type="button"
                  className="calendar-cell"
                  data-shade={shade}
                  style={{ gridColumn: week + 1, gridRow: weekday + 2 }}
                  title={label}
                  aria-label={label}
                  aria-current={key === today ? 'date' : undefined}
                  aria-pressed={key === selected}
                  tabIndex={key === selected ? 0 : -1}
                  onClick={() => setSelection(key)}
                  onKeyDown={e => {
                    const move = moves[e.key];
                    if (!move) return;
                    e.preventDefault();
                    const next = i + move;
                    if (!cells[next]) return;
                    setSelection(cells[next].key);
                    scroll.current?.querySelectorAll('button')[next]?.focus();
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <p aria-live="polite">
          <strong className="text-emerald-900">{selected === today && 'Hôm nay · '}{dateLabel(selected)}</strong>
          {' · '}{summary(day)}
          {!!topics.size && <span className="block mt-1">{Array.from(topics).join(' · ')}</span>}
        </p>
        <div className="calendar-key" title="Màu đậm hơn khi học nhiều phút hoặc luyện nhiều mục hơn">
          Ít {[0, 1, 2, 3, 4].map(n => <span key={n} data-shade={n} />)} Nhiều
        </div>
      </div>
    </section>
  );
}
