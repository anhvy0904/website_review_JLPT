"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { ExamIndexItem, ExamAttempt } from "@/lib/types";
import { getAllAttempts } from "@/lib/storage";
import { PondHeader } from '@/components/PondGreeting';
import {Search,BookOpen,Clock,ArrowRight} from "lucide-react";

export default function ExamsPage() {
  const [exams, setExams] = useState<ExamIndexItem[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSection, setSelectedSection] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("published");
  const [selectedSort, setSelectedSort] = useState<string>("default");

  useEffect(() => {
    fetch("/data/exams/index.json")
      .then((res) => res.json())
      .then((data) => setExams(Array.isArray(data) ? data : []))
      .catch((err) => console.error("Lỗi fetch kho đề:", err))
      .finally(() => setLoading(false));

    setAttempts(getAllAttempts());
  }, []);

  // Filtered and sorted exams
  const filteredExams = useMemo(() => {
    return exams.filter((exam) => {
      // Status filter
      if (selectedStatus !== "all" && exam.status !== selectedStatus) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = exam.title.toLowerCase().includes(q);
        const matchDesc = exam.description.toLowerCase().includes(q);
        const matchTags = exam.tags?.some((t) => t.toLowerCase().includes(q));
        if (!matchTitle && !matchDesc && !matchTags) return false;
      }

      // Section filter
      if(selectedSection==="kanji") return exam.id.includes("kanji");
      if (selectedSection !== "all") {
        const count = exam.sectionCounts?.[selectedSection as keyof typeof exam.sectionCounts] || 0;
        if (count === 0) return false;
      }

      return true;
    }).sort((a, b) => {
      if (selectedSort === "questions-desc") return b.questionCount - a.questionCount;
      if (selectedSort === "time-asc") return a.timeLimitMinutes - b.timeLimitMinutes;
      if (selectedSort === "time-desc") return b.timeLimitMinutes - a.timeLimitMinutes;
      return 0;
    });
  }, [exams, searchQuery, selectedSection, selectedStatus, selectedSort]);

  // Determine user status for an exam
  const getExamUserStatus = (examId: string) => {
    const examAttempts = attempts.filter((a) => a.examId === examId);
    if (examAttempts.some((a) => a.status === "in_progress" && (Object.keys(a.answers).length || a.flaggedQuestionIds?.length))) {
      return { status: "in_progress", label: "Đang làm dở", color: "bg-blue-100 text-blue-800 border-blue-200" };
    }
    const completed = examAttempts.filter((a) => a.status === "completed");
    if (completed.length > 0) {
      return { status: "completed", label: `Đã làm (${completed.length} lần)`, color: "bg-emerald-100 text-emerald-800 border-emerald-200" };
    }
    return { status: "new", label: "Chưa làm", color: "bg-slate-100 text-slate-700 border-slate-200" };
  };

  return (
    <div className="study-page space-y-5">
      <PondHeader title="Luyện đề N3" pose="think" />
      <p className="text-slate-600">Chọn đề tổng hợp hoặc luyện riêng Kanji. Các đề hiện chưa có phần nghe.</p>
      <section className="study-surface space-y-3" aria-label="Tìm và lọc đề">
        <div className="flex flex-wrap gap-2 text-sm">
          {['published','draft','all'].map((status,i)=><button key={status} aria-pressed={selectedStatus===status}
            className={selectedStatus===status?'study-primary':'study-secondary'} onClick={()=>setSelectedStatus(status)}>
            {['Đã xuất bản','Bản nháp','Tất cả'][i]} ({exams.filter(e=>status==='all'||e.status===status).length})
          </button>)}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <label className="relative col-span-2">
            <Search size={18} className="absolute left-3 top-3.5 text-slate-500"/>
            <input type="search" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} className="study-select !pl-10" aria-label="Tìm đề thi" placeholder="Tìm tên đề, năm hoặc chủ đề"/>
          </label>
          <select className="study-select" aria-label="Dạng đề" value={selectedSection} onChange={e=>setSelectedSection(e.target.value)}>
            <option value="all">Mọi dạng đề</option><option value="kanji">Riêng Kanji</option>
            <option value="vocabulary">Có từ vựng</option><option value="grammar">Có ngữ pháp</option><option value="reading">Có đọc hiểu</option>
          </select>
          <select aria-label="Sắp xếp" className="study-select" value={selectedSort} onChange={e=>setSelectedSort(e.target.value)}>
            <option value="default">Mặc định</option><option value="questions-desc">Nhiều câu nhất</option>
            <option value="time-asc">Ngắn nhất</option><option value="time-desc">Dài nhất</option>
          </select>
        </div>
      </section>
      {/* Exam Grid */}
      {loading ? (
        <div className="py-20 text-center text-slate-400 text-sm">Đang tải danh sách đề thi...</div>
      ) : filteredExams.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-3xl border border-slate-200 p-8 space-y-3">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">Không tìm thấy đề thi phù hợp</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Thử thay đổi từ khóa tìm kiếm hoặc chọn bộ lọc kỹ năng khác.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredExams.map((exam) => {
            const userStatus = getExamUserStatus(exam.id);

            return (
              <div
                key={exam.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-500 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#E8F5E9] text-[#1B5E20] border border-[#A5D6A7]">
                        {exam.id.includes('kanji')?'Chuyên đề Kanji':'Đề tổng hợp'}
                      </span>
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${exam.status==='draft'?'bg-amber-50 text-amber-900 border-amber-300':userStatus.color}`}>
                      {exam.status==='draft'?'Chưa kiểm duyệt':userStatus.label}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-base text-slate-900 leading-snug line-clamp-2">
                      {exam.title.replace(/\s*\([^)]*\)\s*$/,'')}
                    </h3>
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                      {exam.status==='draft'?'Đáp án và lời giải đang được rà soát.':exam.id.includes('kanji')?'Luyện đọc hoặc viết chữ Hán.':'Từ vựng, ngữ pháp và đọc hiểu.'}
                    </p>
                  </div>

                  {/* Badges breakdown */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs text-slate-600">
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-medium">
                      {exam.questionCount} câu
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-medium flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {exam.timeLimitMinutes} phút
                    </span>
                    {exam.sectionCounts?.vocabulary > 0 && (
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                        Từ vựng: {exam.sectionCounts.vocabulary}
                      </span>
                    )}
                    {exam.sectionCounts?.grammar > 0 && (
                      <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700">
                        Ngữ pháp: {exam.sectionCounts.grammar}
                      </span>
                    )}
                    {exam.sectionCounts?.reading > 0 && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                        Đọc hiểu: {exam.sectionCounts.reading}
                      </span>
                    )}
                  </div>

                </div>
                {/* Card actions */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Link
                    href={`/practice/${exam.id}?mode=practice`}
                    className="flex-1 text-center py-3 px-3 rounded-xl bg-[#E8F5E9] text-[#1B5E20] hover:bg-[#A5D6A7]/50 text-xs font-bold transition-colors border border-[#A5D6A7]/60"
                  >
                    Luyện tập
                  </Link>

                  <Link
                    href={`/practice/${exam.id}?mode=exam`}
                    className="flex-1 text-center py-3 px-3 rounded-xl bg-[#1B5E20] text-white hover:bg-[#2E7D32] text-xs font-bold transition-colors shadow-xs"
                  >
                    Thi thử
                  </Link>

                  <Link
                    href={`/exams/${exam.id}`}
                    className="p-2 rounded-xl text-slate-400 hover:text-[#1B5E20] hover:bg-[#E8F5E9] transition-colors"
                    title="Xem chi tiết đề"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
