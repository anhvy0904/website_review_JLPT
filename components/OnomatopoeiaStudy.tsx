"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import OnomatopoeiaList from './OnomatopoeiaList';
import OnomatopoeiaPractice from './OnomatopoeiaPractice';
import OnomatopoeiaFlashcards from './OnomatopoeiaFlashcards';
import { useStudyData } from './useStudy';
import { lessonStatus, recordLesson, needsReview, MASTERY_THRESHOLD } from '@/lib/study';
import { makeActivities, type OnomatopoeiaBook, type PracticeMode } from '@/lib/onomatopoeia';
const modes = [{id:'list',label:'Danh sách'},{id:'flashcards',label:'Flashcard'},{id:'quiz',label:'Trắc nghiệm'},{id:'dictation',label:'Chép chính tả'},{id:'exercise',label:'Bài tập'}] as const;
type Mode = typeof modes[number]['id'];
type Data = OnomatopoeiaBook & { lockedCount?: number };
export default function OnomatopoeiaStudy({ data }: {data: Data}) {
  const [section,setSection] = useState<string|null>(null);
  const [mode,setMode] = useState<Mode|null>(null);
  const [guided,setGuided] = useState(false);
  const [reviewOnly,setReviewOnly] = useState(false);
  const [reviewIds,setReviewIds] = useState<string[]>([]);
  const [legacy,setLegacy] = useState<string[]>([]);
  const [ready,setReady] = useState(false);
  const study = useStudyData();
  useEffect(()=>{
    try { const saved=JSON.parse(localStorage.getItem('jlptn3:v1:onomatopoeia-completed-lessons')||'[]'); if(Array.isArray(saved))setLegacy(saved.filter(x=>typeof x==='string')); } catch {}
    const load=()=>{const q=new URLSearchParams(window.location.search);const id=q.get('lesson');const m=q.get('mode'); setSection(data.sections.some(s=>s.id===id)?id:null);setMode(modes.some(x=>x.id===m)?m as Mode:null);setGuided(q.get('guided')==='1');setReviewOnly(q.get('review')==='1');};
    load();setReady(true);window.addEventListener('popstate',load);return()=>window.removeEventListener('popstate',load);
  },[data.sections]);
  useEffect(()=>{
    if(!study.ready || !reviewOnly || !section)return;
    let ids=Object.values(study.data.items).filter(i=>i.lessonId==='ono:'+section && needsReview(i)).map(i=>i.id.replace('ono:',''));
    // Keep an unfinished review queue stable even after some words are corrected.
    try { const saved=JSON.parse(localStorage.getItem('jlptn3:v2:session:ono:'+section+':'+mode+':review')||'null');if(saved&&!saved.finished&&Array.isArray(saved.queue))ids=saved.queue.map((q:{id:string;entryId?:string})=>q.entryId||q.id); }catch{}
    setReviewIds(ids);
  },[section,mode,reviewOnly,study.ready]);
  function navigate(id:string|null,m:Mode|null=null,g=false,r=false){ setSection(id);setMode(m);setGuided(g);setReviewOnly(r);const q=new URLSearchParams();if(id)q.set('lesson',id);if(m)q.set('mode',m);if(g)q.set('guided','1');if(r)q.set('review','1');window.history.pushState(null,'','/learn/onomatopoeia'+(q.size?'?'+q:'')); }
  const current=data.sections.find(s=>s.id===section); const number=data.sections.findIndex(s=>s.id===section)+1;
  const allEntries=data.entries.filter(e=>e.sectionId===section);
  const entries=reviewOnly?allEntries.filter(e=>reviewIds.includes(e.id)):allEntries;
  const lessonId='ono:'+section;
  const status=lessonStatus(study.data,lessonId,legacy.includes(section||''));
  const suggested=data.sections.find(s=>lessonStatus(study.data,'ono:'+s.id,legacy.includes(s.id))!=='Đã nắm')?.id;
  const next=data.sections[number];
  function step(){if(mode==='list'){recordLesson(lessonId);navigate(section,'flashcards',true);}else if(mode==='flashcards')navigate(section,'quiz',true);else navigate(section,'flashcards',true,true);}
  if(!ready)return <div className="study-page" role="status">Đang tải bài học…</div>;
  return <div className="study-page space-y-5">
    <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-2 text-sm text-slate-600"><Link href="/learn">Học bài</Link><span>/</span><button onClick={()=>navigate(null)}>Tượng hình – tượng thanh</button>{current&&<><span>/</span><button onClick={()=>navigate(section)}>Bài {number}</button>{mode&&<><span>/</span><span>{modes.find(m=>m.id===mode)?.label}</span></>}</>}</nav>
    <header><h1>{current?`Bài ${number} · ${current.title}`:'Tượng hình – tượng thanh'}</h1><p className="mt-2 text-slate-600">{current?`${allEntries.length} từ · ${status}`:`Học cách diễn tả âm thanh, chuyển động và cảm xúc. ${data.sections.length} bài · ${data.entries.length} từ.`}</p></header>
    {!current?<><p className="text-sm text-slate-600">Học theo gợi ý hoặc chọn bất kỳ bài nào. Tiến độ được lưu trên trình duyệt này.</p><ol className="divide-y rounded-2xl border bg-white">{data.sections.map((s,i)=>{const label=lessonStatus(study.data,'ono:'+s.id,legacy.includes(s.id));return <li key={s.id} className={`p-5 flex flex-wrap items-center justify-between gap-4 ${s.id===suggested?'bg-emerald-50':''}`}><div><h2>Bài {i+1} · {s.title}</h2><p className="text-sm mt-1 text-slate-600">{data.entries.filter(e=>e.sectionId===s.id).length} từ · {label}{s.id===suggested?' · Gợi ý học tiếp':''}</p></div><button className="study-secondary" onClick={()=>navigate(s.id)}>Vào bài học</button></li>})}</ol><p className="text-sm text-slate-500">“Đã nắm” cần kiểm tra đủ nội dung và đạt ít nhất {MASTERY_THRESHOLD*100}%. Đây là kết quả hiện tại, không đảm bảo ghi nhớ lâu dài.</p></>:!mode?<>
      <section className="study-surface space-y-4"><h2>Bắt đầu từ đâu?</h2><p className="text-slate-600">Làm quen từ, ôn flashcard, kiểm tra rồi củng cố phần còn yếu. Bạn có thể bỏ qua bước bất kỳ.</p><div className="flex flex-wrap gap-3"><button className="study-primary" onClick={()=>navigate(section,'list',true)}>Bắt đầu bài học</button><button className="study-secondary" onClick={()=>navigate(section,'quiz')}>Kiểm tra nhanh</button></div></section>
      <section><h2 className="mb-3">Tự chọn hoạt động</h2><div className="flex flex-wrap gap-3">{modes.map(m=><button key={m.id} className="study-secondary" onClick={()=>navigate(section,m.id)}>{m.label}</button>)}</div></section>
      <button className="text-emerald-800 underline min-h-11" onClick={()=>navigate(section,'flashcards',false,true)}>Ôn riêng từ cần củng cố</button>
    </>:<>
      <nav aria-label="Chế độ học" className="flex gap-2 overflow-x-auto pb-2">{modes.map(m=><button key={m.id} aria-pressed={m.id===mode} className={`${m.id===mode?'study-primary':'study-secondary'} whitespace-nowrap shrink-0`} onClick={()=>navigate(section,m.id,guided,false)}>{m.label}</button>)}</nav>
      {guided&&<div className="flex flex-wrap items-center justify-between gap-3 text-sm"><span>Học theo hướng dẫn · {reviewOnly?'Củng cố':mode==='list'?'Làm quen':mode==='flashcards'?'Ghi nhớ':'Kiểm tra'}</span><div className="flex gap-3"><button className="underline" onClick={step}>Bỏ qua bước</button><button className="underline" onClick={()=>navigate(section,mode)}>Học tự do</button></div></div>}
      {reviewOnly&&!entries.length?<p className="study-surface">Không có từ cần ôn trong bài này. Bạn có thể luyện toàn bài bằng thanh chế độ bên trên.</p>:mode==='list'?<OnomatopoeiaList lessonId={lessonId} lessonTitle={`Bài ${number} · ${current.title}`} key={section} data={{...data,entries,sourceTotal:data.entries.length,lockedCount:data.lockedCount||0}}/>:mode==='flashcards'?<OnomatopoeiaFlashcards key={lessonId+':'+reviewOnly} entries={entries} lessonId={lessonId} reviewMode={reviewOnly} lessonTitle={`Bài ${number} · ${current.title}`} onComplete={()=>recordLesson(lessonId)}/>:<OnomatopoeiaPractice key={lessonId+mode+reviewOnly} totalEntries={allEntries.length} activities={makeActivities(data,entries,mode as PracticeMode)} mode={mode as PracticeMode} lessonId={lessonId} reviewMode={reviewOnly} lessonTitle={`Bài ${number} · ${current.title}`} />}
      {guided&&<button className="study-primary" onClick={step}>{mode==='list'?'Tiếp tục với flashcard':mode==='flashcards'&&!reviewOnly?'Tiếp tục kiểm tra':'Ôn phần còn yếu'}</button>}
      {next&&<button className="study-secondary ml-2" onClick={()=>navigate(next.id)}>Học bài tiếp theo</button>}
    </>}
    {!mode&&<footer className="pt-6 border-t text-sm text-slate-500">Nguồn: {data.sourceUrl?<a href={data.sourceUrl} className="underline">{data.sourceName}</a>:data.sourceName}. <a href="/data/learning/onomatopoeia/book-template.json" download className="underline">Tải mẫu dữ liệu sách</a></footer>}
  </div>;
}
