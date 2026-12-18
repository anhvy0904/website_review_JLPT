"use client";
import { reviewExam } from '@/lib/examCorrections';
import StudyOverview from "@/components/StudyOverview";
import { PondHeader } from '@/components/PondGreeting';
import { readStudy, needsReview, recordStudyItem } from '@/lib/study';

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { ExamDetail, ExamQuestion } from "@/lib/types";
import { getAllAttempts, getBookmarkedQuestions, toggleBookmarkQuestion } from "@/lib/storage";
import { AnswerExplanation } from "@/components/AnswerExplanation";
import { PassageViewer } from "@/components/PassageViewer";
import { FormattedQuestionText } from "@/components/FormattedQuestionText";
import {
  RotateCcw,
  BookOpen,
  Filter,
  CheckCircle2,
  XCircle,
  Flag,
  Trash2,
  ArrowRight,
  Eye,
  EyeOff,
  Sparkles,
} from "lucide-react";

interface ReviewItem {
  question: ExamQuestion;
  examTitle: string;
  examId: string;
  sourceType: "wrong" | "flagged" | "due";
  userAnswer?: string;
}

export default function ReviewPage() {
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSection, setSelectedSection] = useState<string>("all");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [drillAnswers, setDrillAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    const attempts = getAllAttempts();
    const bookmarks = new Set(getBookmarkedQuestions());

    // Gather unique exams
    const examIds = Array.from(new Set(attempts.map((a) => a.examId)));

    Promise.all(
      examIds.map((id) =>
        fetch(`/data/exams/${id}.json`)
          .then((res) => (res.ok ? res.json().then(reviewExam) : null))
          .catch(() => null)
      )
    )
      .then((examsList: (ExamDetail | null)[]) => {
        const examMap: Record<string, ExamDetail> = {};
        examsList.forEach((e) => {
          if (e && e.id) examMap[e.id] = e;
        });

        const itemsMap: Record<string, ReviewItem> = {};

        const study=readStudy();
        const latest=new Set<string>();
        for (const att of attempts.filter(a=>a.status==='completed').sort((a,b)=>
          (b.submittedAt||b.startedAt).localeCompare(a.submittedAt||a.startedAt))) {
          const exam=examMap[att.examId];
          if (!exam) continue;
          for (const q of exam.questions) {
            const key='exam:'+exam.id+':'+q.id;
            if(latest.has(key))continue;
            const userAnswer=att.answers[q.id];
            const pinned=att.flaggedQuestionIds?.includes(q.id)||bookmarks.has(q.id);
            const result=study.items[key];
            if(!userAnswer&&!pinned&&!result)continue;
            latest.add(key);
            const due=result ? needsReview(result) : userAnswer&&userAnswer!==q.correctOptionId;
            if(!pinned&&!due&&window.location.hash!=='#'+key) continue;
            itemsMap[key]={question:q,examTitle:exam.title,examId:exam.id,userAnswer,
              sourceType:due||!pinned?(result?.correct?'due':'wrong'):'flagged'};
          }
        }
        setReviewItems(Object.values(itemsMap));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(()=>{
    if(loading)return;
    const seek=()=>{
      if(!window.location.hash.startsWith('#exam'))return;
      setSelectedSection('all');
      requestAnimationFrame(()=>document.getElementById(window.location.hash.slice(1).replace(/%3A/gi,":"))?.scrollIntoView());
    };
    seek();
    window.addEventListener('hashchange',seek);
    return ()=>window.removeEventListener('hashchange',seek);
  },[loading]);

  // Filter items
  const filteredItems = useMemo(() => {
    return reviewItems.filter((item) => {
      if (selectedSection !== "all" && item.question.section !== selectedSection) {
        return false;
      }
      return true;
    });
  }, [reviewItems, selectedSection]);

  const toggleReveal = (qId: string) => {
    setRevealedIds((prev) => ({
      ...prev,
      [qId]: !prev[qId],
    }));
  };

  const handleSelectDrillOption = (item:ReviewItem, optId:string) => {
    const qId='exam:'+item.examId+':'+item.question.id;
    recordStudyItem({id:qId,topic:'Câu hỏi đề thi',lessonId:item.examId,label:item.examTitle+' · Câu '+item.question.number,
      href:'/review#'+encodeURIComponent(qId),correct:optId===item.question.correctOptionId});
    setDrillAnswers((prev) => ({
      ...prev,
      [qId]: optId,
    }));
    // Auto reveal explanation when answered
    setRevealedIds((prev) => ({
      ...prev,
      [qId]: true,
    }));
  };

  const handleRemoveBookmark = (item:ReviewItem) => {
    if(getBookmarkedQuestions().includes(item.question.id)) toggleBookmarkQuestion(item.question.id);
    setReviewItems(prev=>prev.filter(i=>i!==item));
  };

  return (
    <div className="study-page space-y-8">
      <PondHeader title="Ôn tập" pose="wink" />
      <StudyOverview variant="review" /><div id="exam-review" className="scroll-mt-8" />

      {(loading||reviewItems.length>0)&&<>
      <h2>Ôn câu hỏi đề thi và câu đã ghim</h2>
      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: `Tất cả (${reviewItems.length})` },
            { id: "vocabulary", label: "Từ vựng" },
            { id: "grammar", label: "Ngữ pháp" },
            { id: "reading", label: "Đọc hiểu" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedSection(tab.id)} aria-pressed={selectedSection===tab.id}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                selectedSection === tab.id
                  ? "bg-emerald-800 text-white shadow-sm"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-slate-500">
          Đang hiển thị {filteredItems.length} câu
        </span>
      </div>

      {/* Review List */}
      {loading ? (
        <div className="py-20 text-center text-slate-400 text-sm">Đang tải danh sách câu hỏi...</div>
      ) : filteredItems.length === 0 ? (
        <p className="text-sm text-slate-600">Không có câu hỏi đề thi thuộc nhóm này.</p>
      ) : (
        <div className="space-y-6">
          {filteredItems.map(item => {
            const { question, examTitle, sourceType } = item;
            const key='exam:'+item.examId+':'+question.id;
            const isRevealed = Boolean(revealedIds[key]);
            const selectedOpt = drillAnswers[key];

            return (
              <div
                key={key} id={key}
                className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6"
              >
                {/* Meta header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-base">
                      Câu {question.number}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {question.section==='vocabulary'?'Từ vựng':question.section==='reading'?'Đọc hiểu':'Ngữ pháp'}
                    </span>
                    <span className="text-xs text-slate-400 font-normal hidden sm:inline-block">
                      • {examTitle}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {selectedOpt===question.correctOptionId?<span className="text-sm text-emerald-800">Đã trả lời đúng</span>:sourceType==='due'?<span className="text-sm">Đến hạn ôn</span>:sourceType === "wrong" ? (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                        <XCircle className="w-3.5 h-3.5" />
                        Từng làm sai
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                        <Flag className="w-3.5 h-3.5 fill-amber-500" />
                        Đã ghim
                      </span>
                    )}

                    <button
                      onClick={() => handleRemoveBookmark(item)}
                      className="p-1.5 text-slate-300 hover:text-rose-600 rounded-lg hover:bg-slate-50 transition-colors"
                      title="Ẩn khỏi lượt này và bỏ ghim nếu có"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Question Text */}
                <div>
                  <p className="font-japanese text-slate-900 text-xl font-medium leading-[1.8]">
                    <FormattedQuestionText text={question.questionText} />
                  </p>
                </div>

                {/* Options drill */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Làm lại câu hỏi này:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {question.options.map((opt) => {
                      const isChosen = selectedOpt === opt.id;
                      const isCorrect = isRevealed && opt.id === question.correctOptionId;
                      const isWrongChoice = isRevealed && isChosen && !isCorrect;

                      let style = "border-slate-200 hover:border-indigo-300 bg-slate-50/50 text-slate-800";
                      if (isCorrect) {
                        style = "border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold ring-1 ring-emerald-500";
                      } else if (isWrongChoice) {
                        style = "border-rose-400 bg-rose-50 text-rose-950 ring-1 ring-rose-400";
                      } else if (isChosen) {
                        style = "border-indigo-600 bg-indigo-50 text-indigo-900";
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectDrillOption(item, opt.id)}
                          className={`p-3.5 rounded-xl border text-left text-sm flex items-center gap-3 transition-all ${style}`}
                        >
                          <span className="w-6 h-6 rounded-lg bg-white border border-slate-300 text-xs font-bold flex items-center justify-center shrink-0">
                            {opt.id}
                          </span>
                          <span className="font-japanese text-base">{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Toggle show/hide explanation */}
                <div className="pt-2">
                  <button
                    onClick={() => toggleReveal(key)}
                    className="inline-flex items-center gap-2 text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors"
                  >
                    {isRevealed ? (
                      <>
                        <EyeOff className="w-4 h-4" />
                        <span>Thu gọn lời giải chi tiết</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        <span>Xem lời giải chi tiết & bản dịch</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Render AnswerExplanation if revealed */}
                {isRevealed && (
                  <div className="pt-2">
                    <AnswerExplanation
                      question={question}
                      selectedOptionId={selectedOpt || item.userAnswer}
                      examId={item.examId}
                      examTitle={item.examTitle}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      </>}
    </div>
  );
}
