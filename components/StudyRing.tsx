import { progressPercent } from '@/lib/study';
import { Frog } from './Frog';

type Props = { done: number; total: number; unit: 'bài' | 'từ' };

export default function StudyRing({ done, total, unit }: Props) {
  const course = unit === 'bài';
  const percent = progressPercent(done, total);
  const fraction = total ? done / total : 0;

  return (
    <div
      className={course ? 'study-ring course-ring' : 'study-ring'}
      role="progressbar"
      aria-label={course ? 'Tiến độ khóa học' : 'Số từ đã luyện'}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={`${percent} · ${done}/${total} ${unit}`}
    >
      <svg className="study-ring-track" viewBox="0 0 100 100" aria-hidden="true" strokeWidth="8">
        <circle cx="50" cy="50" r="45" fill="#fffef9" stroke="#dcead6" />
        {fraction > 0 && (
          <circle
            cx="50" cy="50" r="45" fill="none" stroke="currentColor"
            transform="rotate(-90 50 50)" pathLength="100" strokeDasharray="100"
            strokeDashoffset={100 * (1 - fraction)} strokeLinecap="round"
          />
        )}
      </svg>
      {course && <Frog pose={fraction === 1 ? 'cheer' : fraction > 0 ? 'read' : 'wave'} />}
      <strong>{percent}</strong>
    </div>
  );
}
