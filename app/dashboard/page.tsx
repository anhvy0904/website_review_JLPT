"use client";
import { reviewExam } from '@/lib/examCorrections';
import { revealActivity } from '@/components/activityScroll';
import StudyOverview from "@/components/StudyOverview";
import { Frog } from '@/components/Frog';
import { PondHeader } from '@/components/PondGreeting';

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { ExamAttempt, ExamDetail, ExamSurvey } from "@/lib/types";
import { getAllAttempts, getAllSurveys, deleteAttempt } from "@/lib/storage";
import { formatTime, formatDate } from "@/lib/utils";
import { scoreAttempt } from "@/lib/scoring";
import { StatsCharts, SectionStatItem } from "@/components/StatsCharts";
import { Compass, ArrowRight, AlertTriangle, Star, MessageSquare, Trash2 } from "lucide-react";

export default function DashboardPage() {
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [surveys, setSurveys] = useState<ExamSurvey[]>([]);
  const [examMap, setExamMap] = useState<Record<string, ExamDetail>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadedAttempts = getAllAttempts();
    setAttempts(loadedAttempts);
    setSurveys(getAllSurveys());

    // Fetch exam details for all attempts to compute detailed section and subtype stats
    const uniqueExamIds = Array.from(new Set(loadedAttempts.map((a) => a.examId)));
    Promise.all(
      uniqueExamIds.map((id) =>
        fetch(`/data/exams/${id}.json`)
          .then((res) => (res.ok ? res.json().then(reviewExam) : null))
          .catch(() => null)
      )
    )
      .then((examsList) => {
        const map: Record<string, ExamDetail> = {};
        examsList.forEach((e) => {
          if (e && e.id) map[e.id] = e;
        });
        setExamMap(map);
      })
      .finally(() => setLoading(false));
  }, []);

  const completedAttempts = attempts.filter((a) => a.status === "completed");

  // Compute Overall KPIs
  const stats = useMemo(() => {
    let totalQuestionsPracticed = 0;
    let totalCorrectAnswers = 0;
    let totalSeconds = 0;

    const sectionCounts = {
      vocabulary: { correct: 0, total: 0 },
      grammar: { correct: 0, total: 0 },
      reading: { correct: 0, total: 0 },
    };

    const subtypeErrors: Record<string, number> = {};

    completedAttempts.forEach((attempt) => {
      totalSeconds += attempt.elapsedSeconds || 0;
      const exam = examMap[attempt.examId];
      if (!exam) return;

      exam.questions.forEach((q) => {
        const userAns = attempt.answers[q.id];
        if (userAns) {
          totalQuestionsPracticed++;
          const isCorrect = userAns === q.correctOptionId;

          if (isCorrect) {
            totalCorrectAnswers++;
            if (sectionCounts[q.section]) sectionCounts[q.section].correct++;
          } else {
            const sub = q.subtype || "general";
            subtypeErrors[sub] = (subtypeErrors[sub] || 0) + 1;
          }

          if (sectionCounts[q.section]) sectionCounts[q.section].total++;
        }
      });
    });

    const averagePercent =
      totalQuestionsPracticed > 0
        ? Math.round((totalCorrectAnswers / totalQuestionsPracticed) * 1000) / 10
        : 0;

    // Weakest subtypes sorted by error count
    const weakSubtypes = Object.entries(subtypeErrors)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([subtype, errorCount]) => ({ subtype, errorCount }));

    return {
      totalCompleted: completedAttempts.length,
      totalQuestionsPracticed,
      totalCorrectAnswers,
      averagePercent,
      totalSeconds,
      sectionCounts,
      weakSubtypes,
    };
  }, [completedAttempts, examMap]);

  const jlptReadiness = useMemo(() => {
    const sec = stats.sectionCounts;
    const vocabScaled =
      sec.vocabulary.total > 0 ? Math.round((sec.vocabulary.correct / sec.vocabulary.total) * 30) : 0;
    const grammarScaled =
      sec.grammar.total > 0 ? Math.round((sec.grammar.correct / sec.grammar.total) * 30) : 0;
    const readingScaled =
      sec.reading.total > 0 ? Math.round((sec.reading.correct / sec.reading.total) * 60) : 0;
    const langScore = vocabScaled + grammarScaled;
    const totalScore = langScore + readingScaled;

    const isLangPass = langScore >= 19;
    const isReadingPass = readingScaled >= 19;
    const isOverallPass = totalScore >= 67 && isLangPass && isReadingPass;

    return {
      vocabScaled,
      grammarScaled,
      readingScaled,
      langScore,
      totalScore,
      isLangPass,
      isReadingPass,
      isOverallPass,
      hasData: stats.totalQuestionsPracticed > 0,
    };
  }, [stats]);

  // Prepare chart data
  const historyChartData = useMemo(() => {
    return completedAttempts
      .slice()
      .reverse()
      .map((att, idx) => {
        const exam = examMap[att.examId];
        let percent = 0;
        let scaledScore: number | undefined;
        let maxScaledScore: number | undefined;

        if (exam) {
          const res = scoreAttempt(exam, att);
          percent = res.scorePercent;
          scaledScore = res.jlptScore.totalScaledScore;
          maxScaledScore = res.jlptScore.maxTotalScore;
        }

        return {
          attemptNumber: idx + 1,
          title: att.examTitle || att.examId,
          percent,
          date: att.submittedAt ? att.submittedAt.split("T")[0] : "",
          scaledScore,
          maxScaledScore,
        };
      });
  }, [completedAttempts, examMap]);

  const sectionChartData: SectionStatItem[] = useMemo(() => {
    const sec = stats.sectionCounts;
    const vocabScaled =
      sec.vocabulary.total > 0 ? Math.round((sec.vocabulary.correct / sec.vocabulary.total) * 30) : 0;
    const grammarScaled =
      sec.grammar.total > 0 ? Math.round((sec.grammar.correct / sec.grammar.total) * 30) : 0;
    const readingScaled =
      sec.reading.total > 0 ? Math.round((sec.reading.correct / sec.reading.total) * 60) : 0;

    return [
      {
        name: "Từ vựng",
        percent:
          sec.vocabulary.total > 0
            ? Math.round((sec.vocabulary.correct / sec.vocabulary.total) * 100)
            : 0,
        correct: sec.vocabulary.correct,
        total: sec.vocabulary.total,
        scaledScore: vocabScaled,
        maxScaledScore: 30,
      },
      {
        name: "Ngữ pháp",
        percent:
          sec.grammar.total > 0 ? Math.round((sec.grammar.correct / sec.grammar.total) * 100) : 0,
        correct: sec.grammar.correct,
        total: sec.grammar.total,
        scaledScore: grammarScaled,
        maxScaledScore: 30,
      },
      {
        name: "Đọc hiểu",
        percent:
          sec.reading.total > 0 ? Math.round((sec.reading.correct / sec.reading.total) * 100) : 0,
        correct: sec.reading.correct,
        total: sec.reading.total,
        scaledScore: readingScaled,
        maxScaledScore: 60,
      },
    ];
  }, [stats]);

  // Survey averages
  const surveyAverages = useMemo(() => {
    if (surveys.length === 0) return null;
    const avgDiff = surveys.reduce((acc, s) => acc + s.difficultyRating, 0) / surveys.length;
    const avgUseful = surveys.reduce((acc, s) => acc + s.usefulnessRating, 0) / surveys.length;
    return {
      count: surveys.length,
      avgDifficulty: Math.round(avgDiff * 10) / 10,
      avgUsefulness: Math.round(avgUseful * 10) / 10,
    };
  }, [surveys]);

  const handleDeleteAttempt = (attemptId: string) => {
    if (confirm("Bạn có chắc muốn xóa lịch sử lượt làm này?")) {
      deleteAttempt(attemptId);
      setAttempts(getAllAttempts());
    }
  };

  return (
    <div className="study-page space-y-6">
      <PondHeader title="Tiến độ học tập" pose="cheer" />
      <StudyOverview variant="progress" />
      <details className="study-surface exam-details space-y-6" onToggle={e => { if (e.currentTarget.open) revealActivity(e.currentTarget); }}>
        <summary className="cursor-pointer font-extrabold text-emerald-950">Chi tiết luyện đề</summary>
        {loading && <p role="status">Đang tải kết quả luyện đề…</p>}
          <div className="grid grid-cols-1 min-[400px]:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-semibold text-slate-500">Đề hoàn thành</span>
              <div className="text-3xl font-extrabold text-slate-900">{stats.totalCompleted}</div>
              <p className="text-xs text-slate-400">bài làm đã nộp</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-semibold text-slate-500">Câu đã luyện</span>
              <div className="text-3xl font-extrabold text-slate-900">{stats.totalQuestionsPracticed}</div>
              <p className="text-xs text-slate-400">câu hỏi trắc nghiệm</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-semibold text-slate-500">Độ chính xác TB</span>
              <div className="text-3xl font-extrabold text-indigo-600">{stats.averagePercent}%</div>
              <p className="text-xs text-slate-400">tỉ lệ trả lời đúng</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-semibold text-slate-500">Thời gian làm đề</span>
              <div className="text-3xl font-extrabold text-slate-900">{formatTime(stats.totalSeconds)}</div>
              <p className="text-xs text-slate-400">phút:giây tích lũy</p>
            </div>
          </div>

          {/* JLPT Readiness Banner */}
          {jlptReadiness.hasData && (
            <div className="p-6 rounded-3xl bg-gradient-to-r from-[#E8F5E9] via-white to-emerald-50/40 border-2 border-[#A5D6A7] shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Frog pose="read" className="w-16" />
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base">
                      Ước Tính Năng Lực JLPT N3 Tích Lũy
                    </h3>
                    <p className="text-xs text-slate-500">
                      Tính dựa trên toàn bộ các câu hỏi trắc nghiệm đã hoàn thành
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-3xl font-black text-[#1B5E20]">
                    {jlptReadiness.totalScore}
                  </span>
                  <span className="text-xs font-bold text-slate-400">/ 120 điểm</span>
                  {jlptReadiness.isOverallPass ? (
                    <span className="ml-2 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500 text-white shadow-xs">
                      Đạt chuẩn JLPT
                    </span>
                  ) : (
                    <span className="ml-2 px-3 py-1 rounded-full text-xs font-bold bg-rose-500 text-white shadow-xs">
                      Cần rèn luyện thêm
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-emerald-100">
                <div className="p-3 rounded-xl bg-white/80 border border-[#A5D6A7]/50 text-xs">
                  <div className="text-slate-500 font-medium">Từ vựng (文字・語彙)</div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">
                    {jlptReadiness.vocabScaled} <span className="text-xs text-slate-400 font-normal">/ 30đ</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/80 border border-indigo-200/50 text-xs">
                  <div className="text-slate-500 font-medium">Ngữ pháp (文法)</div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">
                    {jlptReadiness.grammarScaled} <span className="text-xs text-slate-400 font-normal">/ 30đ</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/80 border border-purple-200/50 text-xs">
                  <div className="text-slate-500 font-medium">Đọc hiểu (読解)</div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">
                    {jlptReadiness.readingScaled} <span className="text-xs text-slate-400 font-normal">/ 60đ</span>
                  </div>
                </div>
              </div>
            </div>
          )}
          {completedAttempts.length > 0 && (
            <StatsCharts historyData={historyChartData} sectionData={sectionChartData} />
          )}

          {/* Weak Subtypes & Survey */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                  <h3 className="font-bold text-slate-900 text-base">Phân tích điểm yếu</h3>
                </div>
                <Link
                  href="/review"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                >
                  <span>Ôn lại câu sai</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {stats.weakSubtypes.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  Chưa ghi nhận câu sai nào. Hãy tiếp tục duy trì phong độ tốt!
                </p>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Các dạng bài bạn có số lần chọn nhầm nhiều nhất:
                  </p>
                  <div className="space-y-2">
                    {stats.weakSubtypes.map((w, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                      >
                        <span className="font-semibold text-slate-800 font-japanese">
                          {w.subtype}
                        </span>
                        <span className="font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200">
                          Sai {w.errorCount} lần
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <MessageSquare className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-base">Khảo sát cảm nhận đã gửi</h3>
              </div>

              {!surveyAverages ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  Bạn chưa gửi đánh giá nào sau khi làm đề thi.
                </p>
              ) : (
                <div className="space-y-4 pt-1">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Số lượt phản hồi:</span>
                      <strong className="text-slate-900">{surveyAverages.count} lượt</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Độ khó đề thi trung bình:</span>
                      <div className="flex items-center gap-1 font-bold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-500" />
                        <span>{surveyAverages.avgDifficulty} / 5</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Mức hữu ích của lời giải:</span>
                      <div className="flex items-center gap-1 font-bold text-emerald-600">
                        <Star className="w-3.5 h-3.5 fill-emerald-500" />
                        <span>{surveyAverages.avgUsefulness} / 5</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Lịch sử các lượt làm đề</h3>
            <p className="text-xs text-slate-500 mt-0.5">Danh sách các bài làm được lưu tại trình duyệt</p>
          </div>
        </div>

        {attempts.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm space-y-3">
            <Compass className="w-10 h-10 text-slate-300 mx-auto" />
            <p>Bạn chưa làm bài nào. Hãy chọn một đề để bắt đầu luyện tập!</p>
            <Link
              href="/exams"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
            >
              Xem kho đề thi
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Thời điểm</th>
                  <th className="py-3 px-4">Bộ đề</th>
                  <th className="py-3 px-4">Chế độ</th>
                  <th className="py-3 px-4">Điểm JLPT N3</th>
                  <th className="py-3 px-4">Độ chính xác</th>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attempts.map((att) => {
                  const exam = examMap[att.examId];
                  const res = exam && att.status === "completed" ? scoreAttempt(exam, att) : null;
                  const answeredCount = Object.keys(att.answers || {}).length;

                  return (
                    <tr key={att.attemptId} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap text-slate-500">
                        {formatDate(att.startedAt)}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {att.examTitle || att.examId}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {att.mode === "practice" ? "Luyện tập" : "Thi thử"}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {res ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-slate-900">
                              {res.jlptScore.totalScaledScore}/{res.jlptScore.maxTotalScore}đ
                            </span>
                            {res.jlptScore.isOverallPassed ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                Đạt
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                                Chưa đạt
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Đang làm dở</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">
                        {res ? `${res.scorePercent}% (${res.correctCount}/${res.totalQuestions})` : `${answeredCount} câu`}
                      </td>
                      <td className="py-3 px-4 font-mono">{formatTime(att.elapsedSeconds)}</td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {att.status === "completed" ? (
                          <Link
                            href={`/results/${att.attemptId}`}
                            className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800"
                          >
                            <span>Xem kết quả</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        ) : (
                          <Link
                            href={`/practice/${att.examId}?mode=${att.mode}`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800"
                          >
                            <span>Tiếp tục</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}

                        <button
                          onClick={() => handleDeleteAttempt(att.attemptId)}
                          className="p-1 text-slate-300 hover:text-rose-600 transition-colors"
                          title="Xóa lượt này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </details>
    </div>
  );
}

