import { learningCatalog } from '@/lib/learningCatalog';
import { LearningHub } from '@/components/LearningCards';
export const metadata = { title: 'Học bài | Học cùng VuyAnh' };
export default function LearningHubPage() {
  return <LearningHub catalog={learningCatalog} />;
}
