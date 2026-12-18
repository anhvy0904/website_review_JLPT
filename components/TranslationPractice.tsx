"use client";
import { learnerStorage } from '@/lib/learnerStorage';
import { revealActivity } from './activityScroll';
import { useStudySession } from "./useStudy";
import { Frog } from './Frog';
import { recordStudyItem } from "@/lib/study";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Clock3, ArrowLeft, Pause, Play } from "lucide-react";
import { translationLessons } from "@/lib/translation-lessons";
import TranslationLessonImporter from "@/components/TranslationLessonImporter";
import { CUSTOM_LESSONS_KEY, parseLessonImport, readCustomLessons, type CustomTranslationLesson } from "@/lib/translation-import";

import { gradeSchema, gradeTotal, type TranslationDirection, type TranslationGrade } from "@/lib/translation-grading";

type SentenceWork = { answer: string; grade?: TranslationGrade; revealed?: boolean };
type Lesson = (typeof translationLessons)[number];
const button = "inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const primaryButton = `${button} !bg-emerald-800 !text-white hover:!bg-emerald-900`;

function JapaneseSentence({ text, furigana }: { text: string; furigana: boolean }) {
  return <>{text.split(/(\[[^\[\]|]+\|[^\[\]|]+\])/g).map((part, index) => {
    const match = part.match(/^\[([^|]+)\|([^\]]+)\]$/);
    if (!match) return <span key={index}>{part}</span>;
    return furigana ? <ruby key={index}>{match[1]}<rp>（</rp><rt className="text-[0.55em] font-normal text-emerald-700">{match[2]}</rt><rp>）</rp></ruby> : <span key={index}>{match[1]}</span>;
  })}</>;
}

function showSentence(index: number, focus = false) {
  if (focus) document.getElementById('sentence-input-' + index)?.focus({ preventScroll: true });
  return revealActivity('sentence-' + index);
}

function SentenceCard({ index, lesson, direction, furigana, work, update, onStart, onPause, ready }: {
  index: number; lesson: Lesson; direction: TranslationDirection; furigana: boolean;
  work: SentenceWork; update: (work: SentenceWork) => void; onStart: () => void; onPause: () => void; ready: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const toJapanese = direction === "vi-ja";
  async function grade() {
    if (!work.answer.trim() || busy) return;
    onPause();
    setBusy(true);
    setError("");
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 28000);
    try {
      const response = await fetch("/api/ai/translation", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ lessonId: lesson.id, sentenceIndex: index, direction, answer: work.answer,
          ...(!translationLessons.some((item) => item.id === lesson.id) ? { customLesson: lesson } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Không thể chấm câu này.");
      const result = gradeSchema.safeParse(data.grade);
      if (!result.success) throw new Error("Kết quả chấm chưa hợp lệ. Hãy thử lại.");
      if (!controller.signal.aborted) update({ ...work, grade: result.data, revealed: true });
    } catch (err) {
      setError(controller.signal.aborted ? "Yêu cầu đã hết thời gian chờ. Bạn có thể thử chấm lại." : err instanceof Error ? err.message : "Không thể kết nối AI.");
    } finally {
      window.clearTimeout(timeout);
      setBusy(false);
    }
  }
  return <article id={`sentence-${index}`} className="activity-surface rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby={`sentence-title-${index}`}>
    <div className="flex items-center justify-between gap-4"><h3 id={`sentence-title-${index}`} className="font-bold text-emerald-900">Câu {index + 1} <span className="font-normal text-slate-500">/ {lesson.sentences.length}</span></h3><span className="text-sm font-semibold text-emerald-800">{work.grade ? `${gradeTotal(work.grade)}/10 điểm` : work.revealed ? "Đã xem mẫu · Chưa chấm" : "Chưa chấm"}</span></div>
    <div lang={toJapanese ? "vi" : "ja"} className={`mt-2 rounded-xl bg-emerald-50 p-3 text-lg leading-relaxed text-slate-800 ${toJapanese ? "" : "font-japanese"}`}>
      {toJapanese ? lesson.translation[index] : <JapaneseSentence text={lesson.sentences[index]} furigana={furigana} />}
    </div>
    <label htmlFor={`sentence-input-${index}`} className="mb-2 mt-4 block text-sm font-semibold text-slate-700">Bản dịch {toJapanese ? "tiếng Nhật" : "tiếng Việt"} của bạn</label>
    <textarea id={`sentence-input-${index}`} lang={toJapanese ? "ja" : "vi"} maxLength={1500} disabled={!ready || busy} value={work.answer}
      onChange={(event) => { update({ answer: event.target.value }); setError(""); onStart(); }}
      placeholder={toJapanese ? "Nhập câu tiếng Nhật tại đây…" : "Nhập câu tiếng Việt tại đây…"}
      className={`min-h-28 w-full resize-y rounded-xl border border-slate-300 p-4 text-lg leading-8 focus:outline-emerald-700 disabled:bg-slate-50 ${toJapanese ? "font-japanese" : ""}`} />
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button className={primaryButton} disabled={!ready || busy || !work.answer.trim()} onClick={grade}>{busy ? "Đang chấm…" : work.grade ? "Chấm lại câu này" : "Chấm câu này"}</button>
      <button className={button} disabled={!ready || busy} aria-expanded={!!work.revealed} aria-controls={`sentence-result-${index}`} onClick={() => { onPause(); update({ ...work, revealed: !work.revealed }); }}>{work.revealed ? "Ẩn đối chiếu" : "So sánh với đáp án"}</button>
      <span className="text-sm text-slate-500">{work.answer.length}/1.500 ký tự</span>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    <div id={`sentence-result-${index}`} hidden={!work.revealed} className="mt-5 space-y-4 border-t border-slate-200 pt-5">
      {work.grade && <div className="rounded-xl bg-emerald-50 p-4" role="status">
        <h4 className="flex items-center gap-2 font-bold text-emerald-950">
          <Frog className="w-12" pose={gradeTotal(work.grade) >= 8 ? 'cheer' : 'read'} />
          Đánh giá câu {index + 1}: {gradeTotal(work.grade)}/10
        </h4>
        <p className="mt-2 text-sm text-emerald-800">Đúng ý: {work.grade.meaning}/6 · Ngữ pháp: {work.grade.grammar}/2 · Tự nhiên: {work.grade.naturalness}/2</p>
        <p className="mt-3 whitespace-pre-wrap leading-7 text-slate-700">{work.grade.feedback}</p>
        <p className="mt-3 text-sm font-semibold text-emerald-900">Gợi ý sửa câu của bạn</p>
        <p lang={toJapanese ? "ja" : "vi"} className="mt-1 whitespace-pre-wrap text-lg leading-8">{work.grade.correction}</p>
      </div>}
      <div><h4 className="text-sm font-semibold text-slate-600">Đáp án tham khảo · Có thể có cách dịch đúng khác</h4><p lang={toJapanese ? "ja" : "vi"} className="mt-2 text-lg leading-[2.4]">{toJapanese ? <JapaneseSentence text={lesson.sentences[index]} furigana={furigana} /> : lesson.translation[index]}</p></div>
      {index < lesson.sentences.length - 1 && <button className={button} onClick={() => showSentence(index + 1, true)}>Tiếp tục câu {index + 2}</button>}
    </div>
  </article>;
}

function LessonWorksheet({ lesson, direction, furigana, hints, next, hasNext }: {
  lesson: Lesson; direction: TranslationDirection; furigana: boolean; hints: boolean; next: () => void; hasNext: boolean;
}) {
  const [rows, setRows] = useState<SentenceWork[]>(() => lesson.sentences.map(() => ({ answer: "" })));
  const [legacyDraft, setLegacyDraft] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const timerStart = useRef<number | null>(null);
  const canSave = useRef(true);
  const timeBeforeStart = useRef(0);
  const storageKey = `vuyanh-translation-v2:${lesson.id}:${direction}`;

  useEffect(() => {
    try {
      const saved = JSON.parse(learnerStorage.getItem(storageKey) || "null");
      if (saved && !Array.isArray(saved.rows)) throw new Error('Invalid worksheet');
      if (saved && Array.isArray(saved.rows)) {
        setRows(lesson.sentences.map((_, index) => {
          const row = saved.rows[index];
          if (!row || typeof row.answer !== "string") return { answer: "" };
          const grade = gradeSchema.safeParse(row.grade);
          return { answer: row.answer.slice(0, 1500), revealed: row.revealed === true, ...(grade.success ? { grade: grade.data } : {}) };
        }));
      }
      const legacy = JSON.parse(learnerStorage.getItem(`vuyanh-translation-v1:${lesson.id}`) || "null");
      if (legacy && typeof legacy.draft === "string") setLegacyDraft(legacy.draft);
      if (saved && typeof saved.elapsed === "number" && Number.isFinite(saved.elapsed) && saved.elapsed >= 0) setElapsed(saved.elapsed);
    } catch { canSave.current=false; setStorageError(true); }
    setReady(true);
  }, [storageKey, lesson]);

  useEffect(() => {
    if (!ready || !canSave.current) return;
    try {
      learnerStorage.setItem(storageKey, JSON.stringify({ rows, elapsed }));
      setStorageError(false);
    } catch { setStorageError(true); }
  }, [rows, elapsed, ready, storageKey]);

  function pause() {
    if (timerStart.current !== null) {
      setElapsed(timeBeforeStart.current + Date.now() - timerStart.current);
      timerStart.current = null;
    }
    setRunning(false);
  }

  function start() {
    if (timerStart.current !== null || !ready) return;
    timeBeforeStart.current = elapsed;
    timerStart.current = Date.now();
    setRunning(true);
  }

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      if (timerStart.current !== null) setElapsed(timeBeforeStart.current + Date.now() - timerStart.current);
    }, 250);
    const onHide = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [running]);

  const [focusedSentence,setFocusedSentence] = useState(0);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const n = Number(q.get('sentence'));
    if (ready && q.has('sentence') && q.get('lesson') === lesson.id && q.get('direction') === direction &&
        Number.isInteger(n) && n >= 0 && n < lesson.sentences.length) {
      setFocusedSentence(n);
      return showSentence(n, true);
    }
  }, [ready, lesson, direction]);
  const touch=useStudySession({id:'translation:'+lesson.id+':'+direction,topic:'Luyện dịch',title:lesson.title,mode:direction,href:'/learn/translation?lesson='+lesson.id+'&direction='+direction+'&sentence='+focusedSentence,position:focusedSentence,total:rows.length,finished:rows.length>0 && rows.every(row=>!!row.grade)},ready);
  const seconds = Math.floor(elapsed / 1000);
  const time = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return <>
    <div className="flex items-center justify-between flex-wrap gap-2 text-sm">
      <span className="inline-flex items-center gap-2"><Clock3 size={16}/><span role="timer" aria-label="Thời gian dịch">{time}</span></span>
      <button className="study-back" disabled={!ready} onClick={running?pause:()=>{touch();start()}}>
        {running?<Pause/>:<Play/>}{running?"Tạm dừng":"Bấm giờ"}
      </button>
      <button className="text-slate-600 underline" disabled={!ready} onClick={()=>{pause();setElapsed(0)}}>Đặt lại giờ</button>
    </div>
    <section id="translation-hints" hidden={!hints} className={`${hints ? "grid" : "hidden"} gap-6 md:grid-cols-2`}>
      <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6"><h3 className="mb-4 text-lg font-bold text-emerald-950">Từ vựng gợi ý</h3><div className="grid gap-3 sm:grid-cols-2">{lesson.vocabulary.map(([word, reading, meaning]) => <div key={word} className="rounded-xl bg-emerald-50/70 p-4"><p lang="ja" className="font-japanese text-xl font-semibold text-emerald-950">{word}</p><p lang="ja" className="mt-1 text-sm text-emerald-700">{reading}</p><p className="mt-2 text-sm leading-relaxed text-slate-700">{meaning}</p></div>)}</div></div>
      <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6"><h3 className="mb-4 text-lg font-bold text-emerald-950">Ngữ pháp trọng tâm</h3><div className="space-y-3">{lesson.grammar.map(([pattern, usage]) => <div key={pattern} className="rounded-xl border border-slate-200 p-4"><p lang="ja" className="font-japanese text-lg font-semibold text-emerald-900">{pattern}</p><p className="mt-1 text-sm leading-relaxed text-slate-600">{usage}</p></div>)}</div></div>
    </section>

    <section className="space-y-2" aria-label="Dịch từng câu">
      <details className="text-sm text-slate-700">
        <summary>{rows.filter(row=>row.grade).length}/{rows.length} câu đã chấm
          {rows.some(row=>row.grade) && ' · Trung bình '+(rows.reduce((sum,row)=>sum+(row.grade?gradeTotal(row.grade):0),0)/rows.filter(row=>row.grade).length).toFixed(1)+'/10'} · Cách chấm</summary>
        <p className="mt-2">AI chấm theo ý nghĩa (6 điểm), ngữ pháp (2 điểm) và độ tự nhiên (2 điểm). Điểm chỉ mang tính tham khảo. Bản nháp tự lưu theo từng chiều dịch.</p>
        <p lang="ja" className="mt-2">{lesson.japaneseTitle}</p>
      </details>
      {storageError && <p role="alert">Không lưu được trên trình duyệt này. Hãy sao chép bản dịch trước khi rời trang.</p>}
      {legacyDraft && <details className="rounded-xl border border-amber-200 bg-amber-50 p-4"><summary className="cursor-pointer font-semibold text-amber-900">Bản nháp cả bài từ phiên bản trước (Nhật → Việt)</summary><p className="mt-3 whitespace-pre-wrap leading-7">{legacyDraft}</p><p className="mt-2 text-sm text-slate-600">Bạn có thể sao chép từng câu sang các ô bên dưới. Bản gốc vẫn được giữ nguyên.</p></details>}
      {lesson.sentences.map((_, index) => <SentenceCard key={index} index={index} lesson={lesson} direction={direction} furigana={furigana} work={rows[index]} ready={ready}
        onStart={start} onPause={pause} update={(work) => {touch();setFocusedSentence(index); if(work.grade && work.grade!==rows[index].grade)recordStudyItem({id:'translation:'+lesson.id+':'+direction+':'+index,topic:'Luyện dịch',lessonId:'translation:'+lesson.id,label:lesson.title+' · Câu '+(index+1),href:'/learn/translation?lesson='+lesson.id+'&direction='+direction+'&sentence='+index,correct:gradeTotal(work.grade)>=8});setRows((current) => current.map((row, position) => position === index ? work : row));}} />)}
    </section>

    <details className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-7">
      <summary className="cursor-pointer text-lg font-bold text-emerald-950">Ghi chú cách ngắt câu & chọn từ của bài</summary>
      <ul className="mt-4 list-disc space-y-3 pl-5 text-base leading-7 text-slate-700">{lesson.explanations.map((explanation) => <li key={explanation}>{explanation}</li>)}</ul>
    </details>
    <div className="flex flex-wrap items-center justify-between gap-4"><p className="text-sm text-slate-500">{hasNext ? "Đổi bài vẫn giữ bản nháp và thời gian của bài hiện tại." : "Chủ đề này có một bài. Chọn “Tất cả” để luyện thêm."}</p><button className={primaryButton} disabled={!hasNext} onClick={() => { pause(); next(); }}>Bài tiếp theo</button></div>
  </>;
}

export default function TranslationPractice() {
  const [customLessons, setCustomLessons] = useState<CustomTranslationLesson[]>([]);
  const [importsReady, setImportsReady] = useState(false);
  const [storageWarning, setStorageWarning] = useState("");
  useEffect(() => {
    try {
      setCustomLessons(readCustomLessons(learnerStorage.getItem(CUSTOM_LESSONS_KEY), translationLessons.map((item) => item.id)));
      setImportsReady(true);
    } catch {
      setStorageWarning("Không đọc được kho bài tự thêm. Dữ liệu gốc được giữ nguyên. Hãy kiểm tra quyền lưu dữ liệu của trình duyệt hoặc dùng trình duyệt khác để nhập bản JSON đã sao lưu.");
    }
  }, []);
  const lessons: Lesson[] = [...translationLessons, ...customLessons];
  const topics = ["Tất cả", ...Array.from(new Set(lessons.map((item) => item.topic)))];
  const [direction, setDirection] = useState<TranslationDirection>("vi-ja");
  const [topic, setTopic] = useState("Tất cả");
  const [lessonId, setLessonId] = useState(translationLessons[0].id);
  const [furigana, setFurigana] = useState(false);
  const [hints, setHints] = useState(false);
  useEffect(()=>{const q=new URLSearchParams(window.location.search);if(q.get('lesson'))setLessonId(q.get('lesson')!);if(q.get('direction')==='ja-vi'||q.get('direction')==='vi-ja')setDirection(q.get('direction') as TranslationDirection);},[]);
  const filtered = lessons.filter((lesson) => topic === "Tất cả" || lesson.topic === topic);
  const lesson = filtered.find((item) => item.id === lessonId) || filtered[0];

  function importLessons(incoming: CustomTranslationLesson[]) {
    if (!importsReady) throw new Error("Chưa đọc xong kho bài tự thêm.");
    // Re-read before saving so importing in another tab cannot silently lose lessons.
    const existing = readCustomLessons(learnerStorage.getItem(CUSTOM_LESSONS_KEY), translationLessons.map((item) => item.id));
    const validated = parseLessonImport(JSON.stringify(incoming), [...translationLessons, ...existing].map((item) => item.id));
    if (existing.length + validated.length > 100) throw new Error("Kho cá nhân tối đa 100 bài. Hãy giữ bản JSON sao lưu để sử dụng ở trình duyệt khác.");
    const updated = [...existing, ...validated];
    try { learnerStorage.setItem(CUSTOM_LESSONS_KEY, JSON.stringify(updated)); }
    catch { throw new Error("Chưa lưu được bài: trình duyệt chặn lưu trữ hoặc đã đầy. Hãy giữ lại JSON, kiểm tra bộ nhớ rồi thử lại."); }
    setCustomLessons(updated);
    setTopic("Tất cả");
    setLessonId(validated[0].id);
  }

  return <div className="study-page lesson-page space-y-2">
    <header className="flex flex-wrap items-center gap-4"><Link href="/learn" className="study-back"><ArrowLeft/>Học bài</Link><h1>Luyện dịch</h1></header>
    <div className="flex flex-wrap gap-2" aria-label="Chiều dịch">
      <button className={direction === "vi-ja" ? primaryButton : button} aria-pressed={direction === "vi-ja"} onClick={() => { setDirection("vi-ja"); showSentence(0); }}>Việt → Nhật</button>
      <button className={direction === "ja-vi" ? primaryButton : button} aria-pressed={direction === "ja-vi"} onClick={() => { setDirection("ja-vi"); showSentence(0); }}>Nhật → Việt</button>
    </div>
    <section className="grid sm:grid-cols-2 gap-2" aria-label="Chọn bài học">
      <select className="study-select" aria-label="Chủ đề" value={topic} onChange={e=>{
        setTopic(e.target.value);
        showSentence(0);
        setLessonId(lessons.find(l=>e.target.value==="Tất cả"||l.topic===e.target.value)!.id);
      }}>{topics.map(t=><option key={t} value={t}>{t==='Tất cả'?'Tất cả chủ đề':t}</option>)}</select>
      <select className="study-select" aria-label="Danh sách bài đọc" id="lesson-select" value={lesson.id} onChange={e=>{setLessonId(e.target.value);showSentence(0)}}>
        {filtered.map((l,i)=><option value={l.id} key={l.id}>{i+1}. {l.title}</option>)}
      </select>
    </section>
    <div className="flex gap-5 text-sm">
      <button className="study-back" aria-pressed={furigana} onClick={()=>setFurigana(!furigana)}>{furigana?"Tắt":"Bật"} Furigana</button>
      <button className="study-back" aria-expanded={hints} aria-controls="translation-hints" onClick={()=>{setHints(!hints);if(!hints) revealActivity('translation-hints')}}>{hints?"Ẩn":"Hiện"} gợi ý</button>
    </div>
    <LessonWorksheet key={lesson.id+direction} lesson={lesson} direction={direction} furigana={furigana} hints={hints}
      hasNext={filtered.length>1} next={()=>{setLessonId(filtered[(filtered.indexOf(lesson)+1)%filtered.length].id);showSentence(0)}}/>
    <TranslationLessonImporter existingIds={lessons.map((item) => item.id)} customLessons={customLessons} ready={importsReady} storageWarning={storageWarning} onImport={importLessons} />
  </div>;
}
