import StudyOverview from '@/components/StudyOverview';
import { learningCatalog } from '@/lib/learningCatalog';

export default function HomePage() {
  return (
    <div className="study-page home-page">
      <StudyOverview catalog={learningCatalog} />
    </div>
  );
}
