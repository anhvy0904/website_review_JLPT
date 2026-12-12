import StudyOverview from '@/components/StudyOverview';
import { learningCatalog, firstLesson } from '@/lib/learningCatalog';

export default function HomePage() {
  return (
    <div className="study-page">
      <StudyOverview catalog={learningCatalog} firstLesson={firstLesson} />
    </div>
  );
}
