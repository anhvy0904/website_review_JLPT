import { dayKey, isStudyDay, studiedCount, type StudyData, type StudyDay } from './study';

export function intensity(day?: StudyDay) {
  if (!day || !isStudyDay(day)) return 0;
  const amount = Math.max(day.seconds / 60, studiedCount(day));
  return amount >= 30 ? 4 : amount >= 15 ? 3 : amount >= 5 ? 2 : 1;
}

// Use local calendar dates, including when a clock change makes a day shorter or longer.
export function calendarDays(days: StudyData['days'], today: string, year?: number) {
  const end = year ? `${year}-12-31` : today;
  const cursor = new Date(end + 'T12:00:00');
  if (year) cursor.setMonth(0, 1);
  else cursor.setDate(cursor.getDate() - 364);
  const offset = (cursor.getDay() + 6) % 7;
  const cells = [];
  let count = 0;
  for (let key = dayKey(cursor); key <= end; key = dayKey(cursor)) {
    const shade = intensity(days[key]);
    if (shade) count++;
    const index: number = offset + cells.length;
    cells.push({
      key,
      shade,
      week: Math.floor(index / 7),
      weekday: index % 7,
      month: cursor.getMonth() + 1,
      monthStart: cursor.getDate() === 1,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return { cells, count, weeks: cells[cells.length - 1].week + 1 };
}
