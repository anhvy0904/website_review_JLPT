'use client';
import { progressPercent } from '@/lib/study';
import { learnerStorage } from '@/lib/learnerStorage';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Search,
  Layers,
  Headphones,
  ListChecks,
  PenLine,
  LockKeyhole,
} from 'lucide-react';
import { vocabulary, type Course, type VocabBook } from '@/lib/vocabulary';

import OnomatopoeiaList from './OnomatopoeiaList';
import OnomatopoeiaPractice from './OnomatopoeiaPractice';
import OnomatopoeiaFlashcards from './OnomatopoeiaFlashcards';
import { revealActivity } from './activityScroll';
import StudyRing from './StudyRing';
import { useStudyData } from './useStudy';
import {
  lessonStatus,
  passedQuiz,
  unlockedCount,
  recordLesson,
  needsReview,
  resumable,
  tangoDictationHref,
  readStudy,
} from '@/lib/study';
import { makeActivities } from '@/lib/onomatopoeia';

const modes = [
  { id: 'list', label: 'Danh sách', hint: 'Xem từ, cách đọc và nghĩa', icon: BookOpen },
  { id: 'flashcards', label: 'Flashcard', hint: 'Lật thẻ hoặc xem tự động', icon: Layers },
  { id: 'quiz', label: 'Trắc nghiệm', hint: 'Chọn đáp án đúng', icon: ListChecks },
  { id: 'dictation', label: 'Chép chính tả', hint: 'Nghe rồi gõ lại', icon: Headphones },
  { id: 'exercise', label: 'Bài tập', hint: 'Điền từ vào câu', icon: PenLine },
] as const;
type Mode = (typeof modes)[number]['id'];
const normalize = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
const defaultChapters = [
  'Cảm xúc và thể trạng',
  'Hành động và thái độ',
  'Âm thanh và trạng thái',
  'Kiến thức bổ sung',
];

type Route = {
  section: string;
  mode: Mode | null;
  guided: boolean;
  review: boolean;
  target: string;
  reviewIds: string[];
};
const initial: Route = { section: '', mode: null, guided: false, review: false, target: '', reviewIds: [] };

export default function OnomatopoeiaStudy({ data, course = 'ono' }: { data: VocabBook; course?: Course }) {
  const { title: topic, path: base, prefix } = vocabulary[course];
  const chapters = data.chapters ?? defaultChapters;
  const study = useStudyData();
  const [route, setRoute] = useState(initial);
  const [legacy, setLegacy] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const lessons = useMemo(
    () =>
      data.sections.map((s, i) => {
        const [ja, vi] = s.title.split(' — ');
        const chapter = /^III[. ]/.test(ja) ? 2 : /^II[. ]/.test(ja) ? 1 : /^I[. ]/.test(ja) ? 0 : 3;
        const entries = data.entries.filter((e) => e.sectionId === s.id);
        return {
          id: s.id,
          key: course + ':' + s.id,
          number: i + 1,
          chapter: s.chapterIndex ?? chapter,
          entries,
          title: (vi?.replace(/^[^ (]+ \(([^)]+)\)$/, '$1') || ja.split(' · ').pop() || s.title).replace(
            / \(tr\.\d+\)$/,
            '',
          ),
          ja: s.subtitle ?? (vi ? ja.replace(/^[IVX]+(?:\.\d+)? · /, '') : ja.split(' · ')[0]),
        };
      }),
    [data, course],
  );
  function parseRoute() {
    const q = new URLSearchParams(window.location.search);
    const legacy = course === 'tango' && q.has('chapter') && q.has('unit');
    const section = legacy ? q.get('chapter') + '-' + q.get('unit') : q.get('lesson') || '';
    const lesson = lessons.find((s) => s.id === section) || (section === 'part-1' ? lessons[0] : null);
    if (!lesson) return initial;
    const target = q.get('target') || '';
    const wrongOnly = course === 'tango' && !target && q.get('wrong') === '1';
    const mode = legacy ? 'dictation' : modes.find((m) => m.id === q.get('mode'))?.id || null;
    const review = legacy ? !!target || wrongOnly : q.get('review') === '1' && !!mode && mode !== 'list';
    const saved = readStudy();
    let fixed = q.get('ids')?.split(',');
    if (wrongOnly && review && mode === 'dictation') {
      let old: Record<string, { wrong?: boolean }> = {};
      try { old = JSON.parse(learnerStorage.getItem('vuyanh-tango-n3-progress-v1') || '{}') || {}; } catch {}
      fixed = lesson.entries.filter(e => {
        const result = saved.items[prefix + e.id];
        return result ? result.correct === false : old[e.id + ':word']?.wrong || old[e.id + ':example']?.wrong;
      }).map(e => e.id);
    }
    const reviewIds = review
      ? lesson.entries
          .filter((e) => {
            const item = saved.items[prefix + e.id];
            return target ? e.id === target : fixed ? fixed.includes(e.id) : item && needsReview(item);
          })
          .map((e) => e.id)
      : [];
    if (legacy || (wrongOnly && mode === 'dictation')) {
      const href = tangoDictationHref(section, target) +
        (wrongOnly ? '&review=1&ids=' + encodeURIComponent(reviewIds.join(',')) : '');
      window.history.replaceState(window.history.state, '', href);
    }
    return { section: lesson.id, mode, guided: q.get('guided') === '1', review, target, reviewIds };
  }
  useEffect(() => {
    try {
      const old = JSON.parse(learnerStorage.getItem('jlptn3:v1:onomatopoeia-completed-lessons') || '[]');
      if (course === 'ono' && Array.isArray(old)) setLegacy(old);
    } catch {}
    const load = () => setRoute(parseRoute());
    load();
    window.addEventListener('popstate', load);
    return () => window.removeEventListener('popstate', load);
  }, [lessons]); // eslint-disable-line react-hooks/exhaustive-deps

  function go(section = '', mode: Mode | null = null, guided = false, review = false) {
    const q = new URLSearchParams();
    if (section) q.set('lesson', section);
    if (mode) q.set('mode', mode);
    if (guided) q.set('guided', '1');
    if (review) q.set('review', '1');
    window.history.pushState(null, '', base + (q.size ? '?' + q : ''));
    setRoute(parseRoute());
    if (!mode) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  const openCount = unlockedCount(study.data, lessons.map(l => l.key));
  const unlocked = lessons.slice(0, openCount);
  const current = unlocked.find(l => l.id === route.section);
  const passed = (l: (typeof lessons)[number]) => passedQuiz(study.data.lessons[l.key]);
  const completed = unlocked.filter(passed).length;
  const statusOf = (s: (typeof lessons)[number]) => lessonStatus(study.data, s.key, legacy.includes(s.id));
  const sessions = resumable(study.data, 0, []).filter(s => unlocked.some(l => s.id.startsWith(l.key + ':')));
  const active = unlocked.find(l => sessions[0]?.id.startsWith(l.key + ':'));
  const suggested = active || unlocked.find(l => !passed(l)) || unlocked[0];
  const activities = useMemo(() => {
    const entries = current?.entries || [];
    return {
      quiz: makeActivities(data, entries, 'quiz'),
      dictation: makeActivities(data, entries, 'dictation'),
      exercise: makeActivities(data, entries, 'exercise'),
    };
  }, [current, data]);
  useEffect(() => {
    if (study.ready && route.mode) return revealActivity('lesson-activity');
  }, [study.ready, route]);

  if (!study.ready)
    return (
      <p className="study-page" role="status">
        Đang tải bài học…
      </p>
    );
  if (!current)
    return (
      <div className="study-page space-y-5">
        <Link href="/learn" className="study-back">
          <ArrowLeft /> Học bài
        </Link>
        <header className="study-progress course-progress">
          <div>
            <p className="eyebrow">Lộ trình của bạn</p>
            <h1>{topic}</h1>
            <p className="mt-1 text-slate-600">
              <strong className="text-emerald-800">{completed}/{lessons.length} bài đã đạt</strong> · {data.entries.length} từ
            </p>
          </div>
          <StudyRing done={completed} total={lessons.length} unit="bài" />
          <p className="text-sm">
            {completed === lessons.length
              ? 'Bạn đã hoàn thành lộ trình! Hãy ôn lại những từ còn khó nhớ.'
              : 'Làm hết trắc nghiệm và đạt ít nhất 80% số từ để mở bài tiếp theo. Bạn có thể ôn lại từ sai.'}
          </p>
        </header>
        {route.section && <p role="status" className="rounded-xl bg-amber-50 p-3 text-amber-900">
          Bài này đang khóa. Hãy hoàn thành bài {openCount} trước.
        </p>}
        <section className="study-banner flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">{active ? 'Đang học' : 'Bài gợi ý'}</p>
            <h2>
              Bài {suggested.number} · {suggested.title}
            </h2>
          </div>
          {active ? (
            <a className="study-primary" href={sessions[0].href}>
              Học tiếp <ArrowRight />
            </a>
          ) : (
            <button
              className="study-primary"
              onClick={() => go(suggested.id, statusOf(suggested) === 'Cần ôn' ? null : 'list', true)}
            >
              {statusOf(suggested) === 'Cần ôn' ? 'Củng cố bài' : 'Bắt đầu học'} <ArrowRight />
            </button>
          )}
        </section>
        <label className="flex items-center gap-3 rounded-xl border bg-white px-4">
          <Search size={18} />
          <input
            className="min-w-0 flex-1 py-3"
            placeholder="Tìm số bài, chủ đề hoặc từ tiếng Nhật"
            type="search"
            aria-label="Tìm bài học"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="space-y-3">
          {chapters.map((name, idx) => {
            const group = lessons.filter((l) => l.chapter === idx);
            const term = normalize(query);
            const rows = group.filter((l) =>
              /^\d+$/.test(term)
                ? l.number === Number(term)
                : [l.title, l.ja, ...l.entries.map((e) => e.word)].some((x) => normalize(x).includes(term)),
            );
            if (!rows.length) return null;
            return (
              <details
                className="chapter"
                key={name + Boolean(term)}
                open={!!term || suggested.chapter === idx}
              >
                <summary>
                  <span>
                    <small className="eyebrow">
                      {course === 'ono' && idx === 3 ? 'Mở rộng' : 'Chương ' + (idx + 1)} ·{' '}
                      {group.filter(l => l.number <= openCount && passed(l)).length}/{group.length} bài đã nắm
                    </small>
                    {name}
                  </span>
                  <ChevronDown size={18} />
                </summary>
                <ol>
                  {rows.map((l) => {
                    const locked = l.number > openCount;
                    const state = statusOf(l);
                    const count = l.entries.filter(e => study.data.items[prefix + e.id]).length;
                    return (
                      <li key={l.id}>
                        <button className="lesson-row disabled:opacity-60 disabled:cursor-not-allowed" disabled={locked} onClick={() => go(l.id)}>
                          <span className="lesson-number">
                            {locked ? <LockKeyhole size={17} /> : passed(l) ? <CheckCircle2 /> : String(l.number).padStart(2, '0')}
                          </span>
                          <span className="min-w-0">
                            <strong>{l.title}</strong>
                            <small lang="ja" className="block font-japanese text-slate-500">
                              {l.ja}
                            </small>
                            <small className="block text-slate-600 mt-1">
                              {locked ? 'Khóa · Hoàn thành bài ' + (l.number - 1) : (
                                <>{count}/{l.entries.length} từ đã luyện · {progressPercent(count, l.entries.length)} · {state}</>
                              )}
                            </small>
                          </span>
                          {!locked && <ChevronRight size={17} />}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </details>
            );
          })}
          <p className="hidden only:block text-slate-600">
            Không tìm thấy bài phù hợp. Hãy thử từ khóa khác.
          </p>
        </div>
        {course === 'ono' && <footer className="border-t pt-4 text-sm text-slate-500">
          {data.sourceUrl ? <a href={data.sourceUrl}>{data.sourceName}</a> : data.sourceName} ·{' '}
          <a href="/data/learning/onomatopoeia/book-template.json" download className="underline">
            Tải mẫu dữ liệu sách
          </a>
        </footer>}
      </div>
    );

  const { section, guided, review, target, reviewIds } = route;
  const available = modes.filter((m) =>
    m.id === 'list' || m.id === 'flashcards' ? current.entries.length > 0 : activities[m.id].length > 0,
  );
  const mode = available.find((m) => m.id === route.mode)?.id || null;
  const canTest = activities.quiz.length > 0;
  const entries = review ? current.entries.filter((e) => reviewIds.includes(e.id)) : current.entries;
  const due = current.entries.filter((e) => {
    const item = study.data.items[prefix + e.id];
    return item && needsReview(item);
  });
  const next = unlocked[current.number];
  const practiced = current.entries.filter(e => study.data.items[prefix + e.id]).length;
  const score = study.data.lessons[current.key]?.accuracy;
  const resume = sessions.find((s) => s.id.startsWith(current.key + ':'));
  const lessonTitle = 'Bài ' + current.number + ' · ' + current.title;
  const assessment = study.data.lessons[current.key];
  const reviewed =
    review && mode && mode !== 'list' && mode !== 'flashcards'
      ? activities[mode].filter((q) => reviewIds.includes(q.entryId))
      : [];
  const emptyReview = review && (!entries.length || (mode !== 'flashcards' && !reviewed.length));
  const href =
    base +
    '?lesson=' +
    section +
    '&mode=' +
    mode +
    (guided ? '&guided=1' : '') +
    (review ? '&review=1' : '') +
    (target
      ? '&target=' + encodeURIComponent(target)
      : review
        ? '&ids=' + encodeURIComponent(reviewIds.join(','))
        : '');
  const finish = () => next ? go(next.id) : !passed(current!) && mode !== 'quiz' ? go(section, 'quiz') : go();
  function advance(skip = false) {
    if (mode === 'list') {
      if (!skip) recordLesson(current!.key, undefined, undefined, false, lessonTitle);
      go(section, 'flashcards', true);
    } else if (mode === 'flashcards' && canTest && !review) go(section, 'quiz', true);
    else finish();
  }
  const nextLabel =
    mode === 'list'
      ? 'Tiếp tục với flashcard'
      : mode === 'flashcards' && canTest && !review
        ? 'Kiểm tra kiến thức'
        : next
          ? 'Bài tiếp theo'
          : !passed(current) && mode !== 'quiz' ? 'Làm trắc nghiệm' : 'Về lộ trình';
  const endControls = (
    <div className="flex justify-center flex-wrap gap-2">
      <button
        className={guided && !due.length ? 'study-primary' : 'study-back'}
        onClick={() => (guided ? advance() : finish())}
      >
        {guided ? nextLabel : next ? 'Bài tiếp theo' : !passed(current) && mode !== 'quiz' ? 'Làm trắc nghiệm' : 'Về lộ trình'} <ArrowRight />
      </button>
    </div>
  );
  const props = { course, lessonId: current.key, lessonTitle, reviewMode: review, href, target, endControls };
  return (
    <div className="study-page lesson-page space-y-4">
      <div className="flex justify-between items-center gap-2 text-sm">
        <button className="study-back" onClick={() => go(mode ? section : '')}>
          <ArrowLeft />
          {mode ? 'Menu bài ' + current.number : 'Lộ trình'}
        </button>
        <span className="text-slate-600">
          {review ? 'Ôn ' + entries.length : current.entries.length} từ · {statusOf(current)}
        </span>
      </div>
      <header className="study-progress">
        <div>
          <h1>{lessonTitle}</h1>
          <p lang="ja" className="mt-1 text-slate-600 font-japanese">
            {current.ja}
          </p>
        </div>
        <StudyRing done={practiced} total={current.entries.length} unit="từ" />
        <div className="flex items-center flex-wrap gap-x-4 text-sm font-bold text-emerald-800">
          <span>Đã luyện {practiced}/{current.entries.length} từ</span>
          <span>Trắc nghiệm · {score === undefined ? 'Chưa hoàn thành' : progressPercent(score, 1)}</span>
          {passed(current) && <span>{next ? 'Đã mở bài ' + next.number : 'Đã hoàn thành khóa học'}</span>}
        </div>
      </header>
      {!mode ? (
        <>
          <section className="study-banner space-y-3">
            <p className="text-slate-700">
              {canTest
                ? 'Làm quen với từ, ôn thẻ rồi làm hết trắc nghiệm. Đạt ít nhất 80% số từ để mở bài tiếp theo.'
                : 'Xem nghĩa, lật thẻ và nghe chép từ trong bài bổ sung này.'}
            </p>
            {current.entries.length > 10 && (
              <p className="text-sm">Mỗi chặng tối đa 10 mục. Bạn có thể nghỉ và tiếp tục sau.</p>
            )}
            {assessment?.answers && (
              <p>
                Đã đạt {Object.values(assessment.answers).filter(Boolean).length}/{current.entries.length} từ.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {resume ? (
                <a className="study-primary" href={resume.href}>
                  Học tiếp {modes.find((m) => m.id === resume.mode)?.label} · {Math.min(resume.position + 1, resume.total)}/
                  {resume.total}
                </a>
              ) : (
                <button className="study-primary" onClick={() => go(section, 'list', true)}>
                  Học theo lộ trình
                </button>
              )}
              {resume && (
                <button className="study-back" onClick={() => go(section, 'list', true)}>
                  Học theo lộ trình
                </button>
              )}
            </div>
          </section>
          <h2>Chọn hoạt động</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {available.map((m) => (
              <button key={m.id} className="mode-choice lesson-choice" aria-label={m.label} onClick={() => go(section, m.id)}>
                <m.icon size={22} />
                <strong>{m.label}</strong>
                <span className="text-xs font-semibold text-slate-600">{m.hint}</span>
              </button>
            ))}
          </div>
          {due.length > 0 && (
            <button className="study-secondary" onClick={() => go(section, 'flashcards', false, true)}>
              Ôn {due.length} từ cần củng cố
            </button>
          )}
        </>
      ) : (
        <>
          <nav data-activity-controls aria-label="Chế độ học" className="mode-tabs">
            {available.map((m) => (
              <button
                key={m.id}
                aria-pressed={mode === m.id}
                onClick={() => go(section, m.id, guided && m.id !== 'dictation' && m.id !== 'exercise')}
              >
                <m.icon size={17} />
                {m.label}
              </button>
            ))}
          </nav>
          <div id="lesson-activity" className="space-y-3">
            {guided && (
              <div className="flex justify-between text-sm text-emerald-900 items-center gap-2">
                <strong>
                  {review
                    ? 'Củng cố'
                    : mode === 'list'
                      ? '1 · Làm quen'
                      : mode === 'flashcards'
                        ? '2 · Ghi nhớ'
                        : '3 · Kiểm tra'}
                </strong>
                {mode !== 'quiz' && <button onClick={() => advance(true)}>Bỏ qua</button>}
                <button onClick={() => go(section, mode)}>Học tự do</button>
              </div>
            )}
            {emptyReview ? (
              <div className="study-surface">
                Đã hết mục cần ôn.{' '}
                <button className="study-back" onClick={() => go(section)}>
                  Về bài {current.number}
                </button>
              </div>
            ) : mode === 'list' ? (
              <OnomatopoeiaList
                key={section}
                lessonId={current.key}
                dueIds={due.map((e) => e.id)}
                entries={entries}
              />
            ) : mode === 'flashcards' ? (
              <OnomatopoeiaFlashcards key={href} {...props} entries={entries} items={study.data.items} />
            ) : (
              <OnomatopoeiaPractice
                key={href}
                {...props}
                entries={current.entries}
                activities={review ? reviewed : activities[mode]}
                mode={mode}
              />
            )}
            {mode === 'list' && endControls}
          </div>
        </>
      )}
    </div>
  );
}
