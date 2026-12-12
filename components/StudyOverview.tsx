"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStudyData } from './useStudy';
import { dayKey, needsReview, lessonStatus, type StudyItem, type StudySession } from '@/lib/study';
import { getAllAttempts, getAllFlashcards, isCardDueToday } from '@/lib/storage';
import { getLearningProgress } from '@/lib/learningStorage';
import { learningCatalog } from '@/lib/learningCatalog';
import { gradeSchema, gradeTotal } from '@/lib/translation-grading';

const modeNames: Record<string,string> = { list:'Danh sách',quiz:'Trắc nghiệm',flashcards:'Flashcard',dictation:'Chép chính tả',exercise:'Bài tập',word:'Nghe–gõ từ',example:'Nghe–gõ câu','vi-ja':'Việt → Nhật','ja-vi':'Nhật → Việt',practice:'Luyện tập',exam:'Thi thử' };
export default function StudyOverview({ variant='home' }: {variant?:'home'|'review'|'progress'}) {
  const {data,ready}=useStudyData();
  const [legacyReviews,setLegacyReviews]=useState<StudyItem[]>([]);
  const [examSessions,setExamSessions]=useState<StudySession[]>([]);
  const [cardIds,setCardIds]=useState<string[]>([]);
  const [filter,setFilter]=useState('Tất cả');
  const [storageError,setStorageError]=useState(false);
  useEffect(()=>{
    const error=()=>setStorageError(true);window.addEventListener('study-storage-error',error);
    const attempts=getAllAttempts();
    setCardIds(getAllFlashcards().map(c=>'card:'+c.id));
    setExamSessions(attempts.filter(a=>a.status==='in_progress').map(a=>({id:'exam:'+a.attemptId,topic:'Luyện đề',title:a.examTitle||a.examId,mode:a.mode,href:`/practice/${a.examId}?mode=${a.mode}`,position:Object.keys(a.answers).length,total:0,updatedAt:a.startedAt})));
    const old:StudyItem[]=getAllFlashcards().filter(c=>isCardDueToday(c)||c.state==='learning').map(c=>({id:'card:'+c.id,topic:'Flashcard cá nhân',lessonId:c.examId||'cards',label:c.word,href:'/flashcards',correct:false,due:c.dueDate,streak:0,updatedAt:c.lastReviewed||c.addedAt}));
    const progress=getLearningProgress();
    for(const id of progress.savedWrongQuizIds){const q=[...progress.quizHistory].reverse().find(q=>q.quizId===id);if(q)old.push({id:'grammar:'+id,topic:'Ngữ pháp',lessonId:q.formId||q.topicId||q.module,label:`Câu cần ôn · ${q.formId||q.topicId||q.module}`,href:`/learn/${q.module}/${q.formId||q.topicId||''}`,correct:false,due:dayKey(),streak:0,updatedAt:q.timestamp});}
    let cancelled=false;
    async function loadLegacy(){
      try { for(let index=0;index<localStorage.length;index++){
        const key=localStorage.key(index);if(!key?.startsWith('vuyanh-translation-v2:'))continue;
        try{
          const [,lesson,direction]=key.split(':');const saved=JSON.parse(localStorage.getItem(key)||'null');
          if(!Array.isArray(saved?.rows))continue;
          saved.rows.forEach((row:{grade?:unknown},i:number)=>{const grade=gradeSchema.safeParse(row?.grade);if(grade.success&&gradeTotal(grade.data)<8)old.push({id:`translation:${lesson}:${direction}:${i}`,topic:'Luyện dịch',lessonId:'translation:'+lesson,label:lesson+' · Câu '+(i+1),href:`/learn/translation?lesson=${encodeURIComponent(lesson)}&direction=${direction}&sentence=${i}`,correct:false,due:dayKey(),streak:0,updatedAt:''});});
        }catch{/* Preserve invalid original worksheets. */}
      }
      } catch { setStorageError(true); }
      try{
        const raw=JSON.parse(localStorage.getItem('vuyanh-tango-n3-progress-v1')||'{}');
        if(Object.values(raw).some((v:any)=>v?.wrong)){
          const custom=localStorage.getItem('vuyanh-tango-n3-custom-data-v1');const chapters=custom?JSON.parse(custom):await fetch('/data/tango_n3.json').then(r=>r.json());
          for(const chapter of chapters)for(const unit of chapter.units)for(const word of unit.words){const m=raw[word.id+':word']?.wrong?'word':raw[word.id+':example']?.wrong?'example':null;if(m)old.push({id:'tango:'+word.id,topic:'Tango N3',lessonId:`tango:${chapter.chapterId}:${unit.unitId}`,label:word.kanji,href:`/learn/tango?chapter=${chapter.chapterId}&unit=${unit.unitId}&mode=${m}`,correct:false,due:dayKey(),streak:0,updatedAt:raw[word.id+':'+m].lastStudied});}
        }
        const exams=await Promise.all(Array.from(new Set(attempts.filter(a=>a.status==='completed').map(a=>a.examId))).map(async id=>{try{const r=await fetch(`/data/exams/${id}.json`);return r.ok?await r.json():null;}catch{return null;}}));
        const seen=new Set<string>();
        for(const attempt of [...attempts].filter(a=>a.status==='completed').sort((a,b)=>(b.submittedAt||b.startedAt).localeCompare(a.submittedAt||a.startedAt))){const exam=exams.find(e=>e?.id===attempt.examId);if(!exam)continue;for(const q of exam.questions){const key='exam:'+attempt.examId+':'+q.id;if(seen.has(key)||!attempt.answers[q.id])continue;seen.add(key);if(attempt.answers[q.id]!==q.correctOptionId)old.push({id:key,topic:'Câu hỏi sai',lessonId:attempt.examId,label:`${exam.title} · ${q.id}`,href:'/review#exam-review',correct:false,due:dayKey(),streak:0,updatedAt:attempt.submittedAt||attempt.startedAt});}}
      }catch{/* Legacy source is optional; never modify unreadable originals. */}
      if(!cancelled)setLegacyReviews(old);
    }
    void loadLegacy();return()=>{cancelled=true;window.removeEventListener('study-storage-error',error);};
  },[]);
  const sessions=[...Object.values(data.sessions).filter(s=>!s.finished && (s.id!=='personal:flashcards'||cardIds.length>0)),...examSessions.filter(s=>!data.sessions[s.id])].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  const reviews=Array.from(new Map([...legacyReviews,...Object.values(data.items)].map(i=>[i.id,i])).values()).filter(i=>needsReview(i)&&(!i.id.startsWith('card:')||cardIds.includes(i.id)));
  const today=data.days[dayKey()];
  const topics=Array.from(new Set(reviews.map(i=>i.topic)));
  const visible=reviews.filter(i=>filter==='Tất cả'||i.topic===filter);
  if(!ready)return <p role="status" className="p-4">Đang đọc tiến độ trên thiết bị…</p>;
  const resume=<section className="study-surface space-y-4"><h2>{sessions.length?'Tiếp tục học':'Bắt đầu hành trình học tiếng Nhật'}</h2>{sessions.length?<><p className="text-sm text-emerald-800">{sessions[0].topic} · {modeNames[sessions[0].mode]||sessions[0].mode}</p><h3 className="font-bold text-xl">{sessions[0].title}</h3><p className="text-slate-600">Vị trí đã lưu: {sessions[0].total?Math.min(sessions[0].position+1,sessions[0].total):sessions[0].position}{sessions[0].total?`/${sessions[0].total}`:' câu trả lời'} · {new Date(sessions[0].updatedAt).toLocaleString('vi-VN')}</p><Link className="study-primary inline-flex" href={sessions[0].href}>Tiếp tục học</Link>{sessions.length>1&&<details><summary className="cursor-pointer text-sm">Các phiên khác ({sessions.length-1})</summary><ul className="mt-3 space-y-3">{sessions.slice(1).map(s=><li key={s.id}><Link href={s.href} className="text-emerald-800 underline">{s.topic} · {s.title} · {modeNames[s.mode]||s.mode}</Link></li>)}</ul></details>}</>:<><p className="text-slate-600">Thử một bài tượng hình – tượng thanh ngắn: có nghĩa, ví dụ và flashcard để làm quen từng bước.</p><div className="flex flex-wrap gap-3"><Link href="/learn/onomatopoeia?lesson=part-1&mode=list&guided=1" className="study-primary inline-flex">Bắt đầu học</Link><Link href="/learn" className="study-secondary">Khám phá nội dung</Link></div></>}</section>;
  return <div className="space-y-6">
    {storageError&&<p role="alert">Không lưu được dữ liệu trên trình duyệt này. Giữ trang mở để tránh mất phiên hiện tại.</p>}
    {variant!=='review'&&resume}
    {variant==='home'&&<section className="study-surface"><h2>Ôn tập hôm nay</h2><p className="my-3 text-slate-600">{reviews.length?`${reviews.length} nội dung chưa nhớ hoặc đến hạn ôn.`:'Chưa có nội dung cần ôn được ghi nhận. Bạn có thể tiếp tục học bài mới.'}</p><Link className="study-secondary" href="/review">{reviews.length?'Bắt đầu ôn tập':'Xem khu vực ôn tập'}</Link></section>}
    {variant!=='review'&&<section><h2>{variant==='home'?'Kết quả hôm nay':'Hoạt động học tập'}</h2><div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">{[[`${Math.floor((today?.seconds||0)/60)} phút`,'Hoạt động hôm nay'],[today?.learned.length||0,'Nội dung mới'],[today?.reviewed.length||0,'Nội dung đã ôn'],[Object.keys(data.days).length,'Ngày có hoạt động']].map(([value,label])=><div key={label} className="study-surface"><strong className="block text-2xl">{value}</strong><span className="text-sm text-slate-600">{label}</span></div>)}</div><p className="mt-3 text-sm text-slate-500">Hoạt động được ghi từ phiên bản mới; không suy đoán thời gian của lịch sử cũ. Chỉ tính lúc trang hiển thị và có tương tác gần đây.</p></section>}
    {variant==='home'&&<section><h2 className="mb-4">Khám phá nội dung học</h2><div className="grid sm:grid-cols-2 gap-4">{learningCatalog.map(c=><Link className="study-surface" key={c.href} href={c.href}><h3 className="font-bold">{c.title}</h3><p className="mt-2 text-slate-600">{c.description}</p><p className="mt-2 text-sm text-slate-500">Mục tiêu: {c.goal}</p></Link>)}</div></section>}
    {variant==='review'&&<section className="space-y-4"><h2>Ôn tập từ các bài học</h2><p className="text-slate-600">Từ chưa nhớ, câu sai và nội dung đến hạn. Mỗi mục đưa bạn về hoạt động học gốc.</p><Link href="/flashcards" className="study-secondary">Ôn và quản lý bộ flashcard cá nhân</Link><div className="flex flex-wrap gap-2">{['Tất cả',...topics].map(t=><button key={t} aria-pressed={filter===t} className={filter===t?'study-primary':'study-secondary'} onClick={()=>setFilter(t)}>{t}</button>)}</div>{visible.length?<ul className="divide-y border rounded-2xl bg-white">{visible.map(i=><li key={i.id} className="p-4 flex flex-wrap gap-3 justify-between"><div><p className="font-semibold">{i.label}</p><p className="text-sm text-slate-500">{i.topic} · {i.correct===true?'Đến hạn ôn':'Cần củng cố'}</p></div><Link href={i.href} className="study-secondary">Ôn nội dung này</Link></li>)}</ul>:<p className="study-surface">Không có nội dung cần ôn trong nhóm này.</p>}</section>}
    {variant==='progress'&&<><section className="study-surface"><h2>Mức độ nắm bài</h2><p className="text-sm text-slate-600 mt-2">Đã học và đã nắm được tính riêng; tự đánh giá flashcard không thay thế kiểm tra.</p>{Object.values(data.lessons).length?<ul className="divide-y mt-4">{Object.values(data.lessons).map(l=><li key={l.id} className="py-3 flex justify-between gap-3"><span>{Object.values(data.sessions).find(s=>s.id.startsWith(l.id+':'))?.title||l.id}</span><span>{lessonStatus(data,l.id)}{l.accuracy!==undefined?` · ${Math.round(l.accuracy*100)}%`:''}</span></li>)}</ul>:<p className="mt-3">Chưa có bài kiểm tra trong phiên bản mới. Tiến độ cũ vẫn ở các báo cáo bên dưới.</p>}</section><section className="study-surface"><h2>Hoạt động theo ngày</h2>{Object.keys(data.days).length?<ul className="mt-3 divide-y">{Object.entries(data.days).sort(([a],[b])=>b.localeCompare(a)).slice(0,14).map(([day,d])=><li key={day} className="py-3 flex flex-wrap justify-between gap-3"><span>{day}</span><span>{Math.floor(d.seconds/60)} phút · {d.learned.length} nội dung mới · {d.reviewed.length} đã ôn</span></li>)}</ul>:<p className="mt-3">Chưa có hoạt động được ghi nhận.</p>}</section><Link href="/review" className="study-secondary">Ôn {reviews.length} nội dung cần củng cố</Link></>}
  </div>;
}
