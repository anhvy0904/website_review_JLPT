import chapters from '@/public/data/tango_n3.json';
import OnomatopoeiaStudy from '@/components/OnomatopoeiaStudy';
import { fromTango } from '@/lib/vocabulary';

export const metadata = { title: 'Tango N3 | Học cùng VuyAnh' };
export default function TangoPage() {
  return <OnomatopoeiaStudy course="tango" data={fromTango(chapters)} />;
}
