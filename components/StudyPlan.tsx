'use client';
import Link from 'next/link';
import { Target, Settings2, Check, Leaf } from 'lucide-react';
import { studyPlan, updateStudy, type StudyData } from '@/lib/study';
export default function StudyPlan({ data, action, href, showStreak = true }: {
  data: StudyData; action: string; href: string; showStreak?: boolean;
}) {
  const { goals, minutes, count, week, activeDays, today, streak, hasHistory } = studyPlan(data);
  const metrics: [number, number, string][] = [
    [minutes, goals.minutes, 'phút'],
    [count, goals.items, 'mục'],
  ];
  return (
    <section className="study-surface daily-goals space-y-4">
      <div className="flex justify-between items-center gap-2">
        <h2 className="flex items-center gap-2">
          <Target size={21} className="text-emerald-700" />
          Mục tiêu hôm nay
        </h2>
        {showStreak && streak > 0 && <strong className="text-sm text-emerald-800">{streak} ngày liên tiếp</strong>}
      </div>
      {hasHistory || !showStreak ? (
        <div className="grid grid-cols-2 gap-4">
          {metrics.map(([done, total, unit]) => (
            <div key={unit}>
              <strong>
                {done}/{total} {unit}
              </strong>
              <progress
                className="w-full block mt-2"
                aria-label={'Đã học theo ' + unit}
                value={Math.min(total, done)}
                max={total}
              />
            </div>
          ))}
        </div>
      ) : (
        <p>
          Học <strong>{goals.minutes} phút</strong> và luyện <strong>{goals.items} mục</strong> mỗi ngày,{' '}
          {goals.days} ngày mỗi tuần.
        </p>
      )}
      {(hasHistory || !showStreak) && (
        <div>
          <p className="text-sm mb-2 flex items-center flex-wrap justify-between gap-2">
            Tuần này · {activeDays.length}/{goals.days} ngày học
            {!showStreak && (
              <span className="flex items-center gap-1">
                {week.map((d, i) => {
                  const studied = activeDays.includes(d);
                  const label = (i === 6 ? 'Chủ nhật' : 'Thứ ' + (i + 2)) +
                    (studied ? ' · Đã học' : d > today ? '' : ' · Chưa học');
                  return (
                    <span key={d} title={label} aria-label={label} role="img">
                      <Leaf size={16} className={studied ? 'text-green-700 fill-lime-300' : 'text-[#bfccb7]'} />
                    </span>
                  );
                })}
              </span>
            )}
          </p>
          {showStreak && <ol className="grid grid-cols-7 gap-1 text-center text-xs">
            {week.map((d, i) => (
              <li
                key={d}
                aria-current={d === today ? 'date' : undefined}
                className={
                  'rounded-lg py-2 ' +
                  (activeDays.includes(d) ? 'bg-emerald-800 text-white' : 'bg-slate-100 text-slate-700') +
                  (d === today ? ' ring-2 ring-emerald-500' : '')
                }
              >
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][i]}
                <span className="block mt-1">
                  {activeDays.includes(d) ? (
                    <>
                      <Check size={16} className="mx-auto" />
                      <span className="sr-only">Đã học</span>
                    </>
                  ) : (
                    d.slice(-2)
                  )}
                </span>
              </li>
            ))}
          </ol>}
        </div>
      )}
      {hasHistory &&
        (count >= goals.items && minutes >= goals.minutes ? (
          <p className="font-medium text-emerald-800">Bạn đã đạt mục tiêu hôm nay!</p>
        ) : (
          showStreak && <Link href={href} className="study-back">
            {action} · Còn{' '}
            {count < goals.items ? goals.items - count + ' mục' : goals.minutes - minutes + ' phút'}
          </Link>
        ))}
      <details className="text-sm">
        <summary className="text-slate-600">
          <Settings2 className="inline mr-1" size={16} /> Điều chỉnh mục tiêu
        </summary>
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const values = new FormData(form);
            updateStudy((d) => {
              d.goals = {
                minutes: Number(values.get('minutes')),
                items: Number(values.get('items')),
                days: Number(values.get('days')),
              };
            });
            form.closest('details')?.removeAttribute('open');
          }}
        >
          <div className="grid grid-cols-3 gap-2">
            {(['minutes', 'items', 'days'] as const).map((k, i) => (
              <label key={k}>
                {['Phút/ngày', 'Mục/ngày', 'Ngày/tuần'][i]}
                <input
                  className="study-select mt-1"
                  name={k}
                  type="number"
                  min={1}
                  max={k === 'days' ? 7 : k === 'minutes' ? 1440 : 9999}
                  defaultValue={goals[k]}
                  required
                />
              </label>
            ))}
          </div>
          <p>
            Mỗi từ, thẻ hoặc câu chỉ tính một lần trong ngày. Thời gian chỉ tính khi bạn tương tác và trang
            đang hiển thị.
          </p>
          <button className="study-primary">Lưu mục tiêu</button>
        </form>
      </details>
    </section>
  );
}
