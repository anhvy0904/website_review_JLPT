import lessons from '@/public/data/learning/mimikara-n3.json';
import MimikaraIndex from '@/components/MimikaraIndex';

export const metadata = { title: 'Mimikara N3 | Học cùng VuyAnh' };

export default function MimikaraPage() {
  return <MimikaraIndex lessons={lessons.map(({ words, ...lesson }) => ({
    ...lesson, first: words[0].id, last: words[words.length - 1].id,
  }))} />;
}
