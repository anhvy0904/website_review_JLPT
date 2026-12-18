"use client";

import { revealActivity } from './activityScroll';
import React, { useState } from "react";
import { usePathname } from 'next/navigation';
import { useSessionSnapshot, useStudySession } from './useStudy';
import { Frog } from './Frog';
import { recordLesson, recordStudyItem } from '@/lib/study';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  Star,
  RotateCcw,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import {
  recordQuizAttempt,
  toggleWrongQuizSaved,
  getLearningProgress,
} from "@/lib/learningStorage";

export interface LearningQuizItem {
  id: string;
  formId?: string;
  topicId?: string;
  promptJa: string;
  promptVi: string;
  options: Array<{ id: string; text: string }>;
  correctOptionId: string;
  explanationVi: string;
  distractorReasonsVi?: Record<string, string>;
}

interface Props {
  module: "verb-forms" | "keigo";
  quizzes: LearningQuizItem[];
  title?: string;
  onFinish?: () => void;
  className?: string;
}

export function LearningQuizPlayer(props: Props) {
  const [target,setTarget]=useState<string|null>(null);
  React.useEffect(()=>{setTarget(new URLSearchParams(window.location.search).get('target')||'')},[]);
  if(target===null) return null;
  const review=props.quizzes.find(q=>q.id===target);
  return <QuizSession {...props} key={review?.id||'full'} quizzes={review?[review]:props.quizzes}
    target={review?.id} onFinish={review?undefined:props.onFinish}/>;
}

function QuizSession({
  target,
  module,
  quizzes,
  title = "Bài Luyện Tập Tương Tác",
  onFinish,
  className = "",
}: Props & {target?:string}) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const currentQ = quizzes[currentIdx] || null;
  const pathname = usePathname();
  const lesson = pathname.split('/')[3] || 'all';
  const lessonId = `grammar:${module}:${lesson}`;
  const href = pathname + (target?'?target='+encodeURIComponent(target):'')+'#practice';
  const scope=lessonId+(target?':'+target:'');
  const snapshot = { currentIdx, selectedOptionId, isAnswered, score, isFinished, isSaved, ids: quizzes.map(q => q.id) };
  const persisted = useSessionSnapshot('jlptn3:v2:session:' + scope, snapshot, s => {
    if(target) return;
    setCurrentIdx(s.currentIdx); setSelectedOptionId(s.selectedOptionId); setIsAnswered(s.isAnswered); setScore(s.score); setIsFinished(s.isFinished); setIsSaved(s.isSaved);
  }, (value): value is typeof snapshot => {
    const s = value as typeof snapshot;
    return !!s && JSON.stringify(s.ids) === JSON.stringify(snapshot.ids) && Number.isInteger(s.currentIdx) && s.currentIdx >= 0 && s.currentIdx < quizzes.length && typeof s.isAnswered === 'boolean' && typeof s.isFinished === 'boolean' && typeof s.score === 'number' && (s.selectedOptionId === null || typeof s.selectedOptionId === 'string');
  });
  const touch = useStudySession({id: scope + ':quiz', topic:'Ngữ pháp', title, mode:'quiz', href, position:currentIdx, total:quizzes.length, finished:isFinished || (!!target&&isAnswered)}, persisted.ready && quizzes.length > 0);

  React.useEffect(() => {
    if (persisted.ready && window.location.hash === '#practice') return revealActivity('practice');
  }, [persisted.ready]);
  if (!persisted.ready) return <p role="status">Đang khôi phục bài luyện tập…</p>;

  if (!currentQ || quizzes.length === 0) {
    return (
      <div className="bg-white p-8 rounded-3xl border border-slate-200 text-center text-slate-500 text-xs">
        Chưa có câu hỏi luyện tập cho chủ đề này.
      </div>
    );
  }

  const handleSelectOption = (optionId: string) => {
    if (isAnswered) return;

    touch();
    setSelectedOptionId(optionId);
    setIsAnswered(true);

    const isCorrect = String(optionId) === String(currentQ.correctOptionId);
    recordStudyItem({id:'grammar:'+currentQ.id,topic:'Ngữ pháp',lessonId,label:currentQ.promptJa,href:pathname+'?target='+encodeURIComponent(currentQ.id)+'#practice',correct:isCorrect});
    if (isCorrect) {
      setScore((prev) => prev + 1);
    }

    recordQuizAttempt({
      quizId: currentQ.id,
      module,
      formId: currentQ.formId,
      topicId: currentQ.topicId,
      selectedOptionId: optionId,
      isCorrect,
      timestamp: new Date().toISOString(),
    });

    const progress = getLearningProgress();
    setIsSaved(progress.savedWrongQuizIds.includes(currentQ.id));
  };

  const handleToggleSave = () => {
    const saved = toggleWrongQuizSaved(currentQ.id);
    setIsSaved(saved);
  };

  const handleNext = () => {
    revealActivity("practice");
    touch();
    if (currentIdx + 1 < quizzes.length) {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOptionId(null);
      setIsAnswered(false);
      setIsSaved(false);
    } else {
      setIsFinished(true);
      if(!target)recordLesson(lessonId,undefined,undefined,false,title);
      if (onFinish) onFinish();
    }
  };

  const handleRestart = () => {
    revealActivity("practice");
    touch();
    setCurrentIdx(0);
    setSelectedOptionId(null);
    setIsAnswered(false);
    setScore(0);
    setIsFinished(false);
    setIsSaved(false);
  };

  // Result Summary Screen
  if (isFinished) {
    const percent = Math.round((score / quizzes.length) * 100);

    return (
      <div id="practice" className={`bg-white rounded-3xl border border-slate-200/90 p-8 text-center space-y-6 ${className}`}>
        <Frog pose={percent >= 80 ? 'cheer' : 'wink'} className="w-24 mx-auto" />

        <div className="space-y-2">
          <h3 className="text-2xl font-extrabold text-slate-900">
            Hoàn Thành Bài Luyện Tập!
          </h3>
          <p className="text-xs text-slate-500">
            Bạn đã hoàn thành toàn bộ {quizzes.length} câu hỏi thực hành.
          </p>
        </div>

        <div className="max-w-xs mx-auto p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
          <div className="text-3xl font-extrabold text-emerald-600">
            {score} / {quizzes.length}
          </div>
          <span className="text-xs font-semibold text-slate-600 block">
            Độ chính xác: <b>{percent}%</b>
          </span>
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden mt-2">
            <div
              className={`h-full rounded-full transition-all ${
                percent >= 80 ? "bg-emerald-500" : percent >= 50 ? "bg-amber-500" : "bg-rose-500"
              }`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleRestart}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-100 flex items-center gap-2 active:scale-95 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Luyện tập lại</span>
          </button>
        </div>
      </div>
    );
  }

  const isCurrentCorrect = selectedOptionId === currentQ.correctOptionId;

  return (
    <div id="practice" className={`bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6 ${className}`}>
      {persisted.error && <p role="alert">{persisted.error}</p>}
      {/* Top Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <span>
            Câu <b>{currentIdx + 1}</b> / {quizzes.length}
          </span>
          <button
            type="button"
            onClick={handleToggleSave}
            className={`p-1.5 rounded-lg border transition-all ${
              isSaved
                ? "bg-amber-50 border-amber-300 text-amber-600"
                : "border-slate-200 text-slate-400 hover:text-slate-600"
            }`}
            title="Lưu vào sổ tay câu cần ôn lại"
          >
            <Star className={`w-3.5 h-3.5 ${isSaved ? "fill-amber-400" : ""}`} />
          </button>
        </div>
      </div>

      {/* Question Prompt */}
      <div className="space-y-2">
        <div className="text-lg sm:text-xl font-bold text-slate-900 font-japanese leading-relaxed">
          {currentQ.promptJa}
        </div>
        <p className="text-xs sm:text-sm text-slate-600 leading-normal">
          Dịch nghĩa: <i>{currentQ.promptVi}</i>
        </p>
      </div>

      {/* 4 Multiple Choice Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {currentQ.options.map((opt) => {
          const isSelected = selectedOptionId === opt.id;
          const isCorrectChoice = opt.id === currentQ.correctOptionId;

          let btnClass = "bg-white border-slate-200 text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/20";

          if (isAnswered) {
            if (isCorrectChoice) {
              btnClass = "bg-emerald-50 border-emerald-400 text-emerald-900 font-bold shadow-sm";
            } else if (isSelected) {
              btnClass = "bg-rose-50 border-rose-300 text-rose-900";
            } else {
              btnClass = "bg-slate-50 border-slate-200 text-slate-400 opacity-60";
            }
          }

          return (
            <button
              key={opt.id}
              type="button"
              disabled={isAnswered}
              onClick={() => handleSelectOption(opt.id)}
              className={`p-4 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 text-xs sm:text-sm ${btnClass}`}
            >
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-xs shrink-0">
                  {opt.id}
                </span>
                <span className="font-japanese font-semibold">{opt.text}</span>
              </div>

              {isAnswered && (
                <div>
                  {isCorrectChoice && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  {isSelected && !isCorrectChoice && <XCircle className="w-4 h-4 text-rose-600" />}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Explanation Card (shows after answer) */}
      {isAnswered && (
        <div
          className={`p-5 rounded-2xl border text-xs space-y-3.5 transition-all animate-fadeIn ${
            isCurrentCorrect
              ? "bg-emerald-50/60 border-emerald-200 text-emerald-950"
              : "bg-rose-50/60 border-rose-200 text-rose-950"
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-sm">
            <Frog pose={isCurrentCorrect ? 'cheer' : 'think'} className="w-14" />
            {isCurrentCorrect ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700">Chính xác!</span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-rose-600" />
                <span className="text-rose-700">Chưa chính xác!</span>
              </>
            )}
          </div>

          <div className="space-y-1">
            <span className="font-bold text-slate-900 block">Giải thích chi tiết:</span>
            <p className="leading-relaxed text-slate-700">{currentQ.explanationVi}</p>
          </div>

          {/* Distractor Reasons for all options */}
          {currentQ.distractorReasonsVi && (
            <div className="space-y-1.5 pt-2 border-t border-slate-200/60 text-[11px]">
              <span className="font-bold text-slate-800 block">Phân tích từng lựa chọn:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.entries(currentQ.distractorReasonsVi).map(([optId, reason]) => (
                  <div key={optId} className="p-2 rounded-xl bg-white/80 border border-slate-200/60">
                    <b className="text-slate-900">[{optId}]:</b> {reason}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Next Button */}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-100 flex items-center gap-1.5 transition-all"
            >
              <span>{currentIdx + 1 < quizzes.length ? "Câu tiếp theo" : "Xem kết quả"}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
