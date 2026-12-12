import Link from 'next/link';
export default function StudyBreak({
  position,
  total,
  onContinue,
}: {
  position: number;
  total: number;
  onContinue: () => void;
}) {
  return (
    <section className="study-surface space-y-4 text-center" role="status">
      <h2>
        Xong chặng {position / 10} · {position}/{total} mục
      </h2>
      <progress aria-label="Tiến độ toàn bài" max={total} value={position} className="w-full" />
      <div className="flex flex-wrap gap-2 justify-center">
        <button className="study-primary" onClick={onContinue}>
          Học tiếp {Math.min(total - position, 10)} mục
        </button>
        <Link className="study-secondary" href="/">
          Nghỉ tại đây
        </Link>
      </div>
    </section>
  );
}
