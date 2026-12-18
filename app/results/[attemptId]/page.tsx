"use client";

import { reviewExam } from '@/lib/examCorrections';
import React, { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ExamDetail, ExamAttempt, AttemptScoringResult } from "@/lib/types";
import { getAttempt, getSurvey } from "@/lib/storage";
import { scoreAttempt } from "@/lib/scoring";
import { formatTime } from "@/lib/utils";
import { AnswerExplanation } from "@/components/AnswerExplanation";
import { PassageViewer } from "@/components/PassageViewer";
import { SurveyModal } from "@/components/SurveyModal";
import { Frog } from '@/components/Frog';
import { FormattedQuestionText } from "@/components/FormattedQuestionText";
import confetti from "canvas-confetti";
import {
  Trophy,
  RotateCcw,
  BookOpen,
  ArrowRight,
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Flag,
  Share2,
  MessageSquare,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();
  const attemptId = params?.attemptId as string;

  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Review Filter
  const [filter, setFilter] = useState<"all" | "correct" | "incorrect" | "skipped" | "flagged">("all");
  const [showSurveyModal, setShowSurveyModal] = useState(false);
  const [hasSurveyed, setHasSurveyed] = useState(false);

  useEffect(() => {
    if (!attemptId) return;

    const loadedAttempt = getAttempt(attemptId);
    if (!loadedAttempt) {
      setError("Không tìm thấy kết quả của lượt làm bài này.");
      setLoading(false);
      return;
    }
    setAttempt(loadedAttempt);

    // Fetch exam data
    fetch(`/data/exams/${loadedAttempt.examId}.json`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Không thể tải thông tin đề");
        return reviewExam(await res.json());
      })
      .then((data: ExamDetail) => {
        setExam(data);

        // Check if survey already submitted
        const existingSurvey = getSurvey(attemptId);
        if (existingSurvey) {
          setHasSurveyed(true);
        } else {
          // Open survey modal after 1.5s
          setTimeout(() => setShowSurveyModal(true), 1500);
        }
      })
      .catch((err) => {
        console.error("Lỗi:", err);
        setError("Không thể nạp thông tin đề thi.");
      })
      .finally(() => setLoading(false));
  }, [attemptId]);

  // Scoring
  const scoring: AttemptScoringResult | null = useMemo(() => {
    if (!exam || !attempt) return null;
    return scoreAttempt(exam, attempt);
  }, [exam, attempt]);

  // Fire confetti on pass or high score (only when answers are verified)
  useEffect(() => {
    if (
      scoring &&
      !scoring.hasUnverifiedAnswers &&
      (scoring.jlptScore?.isOverallPassed || scoring.scorePercent >= 70)
    ) {
      try {
        confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 },
        });
      } catch {}
    }
  }, [scoring]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center text-slate-400">
        Đang tổng hợp kết quả bài thi...
      </div>
    );
  }

  if (error || !exam || !attempt || !scoring) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">Không tìm thấy kết quả</h2>
        <p className="text-sm text-slate-500">{error || "Dữ liệu kết quả không tồn tại."}</p>
        <Link
          href="/exams"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
        >
          <BookOpen className="w-4 h-4" />
          Về Kho đề thi
        </Link>
      </div>
    );
  }

  // Filter questions for review
  const filteredQuestionResults = scoring.questionResults.filter((qr) => {
    if (filter === "correct") return qr.isCorrect;
    if (filter === "incorrect") return !qr.isCorrect && !qr.isSkipped;
    if (filter === "skipped") return qr.isSkipped;
    if (filter === "flagged") return qr.isFlagged;
    return true;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Top Banner & Title */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/exams"
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors flex items-center gap-1"
          >
            <span>← Quay lại Kho đề</span>
          </Link>

          <div className="flex items-center gap-2">
            {!hasSurveyed && (
              <button
                onClick={() => setShowSurveyModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Đánh giá đề</span>
              </button>
            )}

            <Link
              href={`/practice/${exam.id}?mode=${attempt.mode}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Làm lại đề</span>
            </Link>
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Kết quả: {exam.title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Chế độ: <strong className="text-slate-700">{attempt.mode === "practice" ? "Luyện tập" : "Thi thử"}</strong> • Thời gian đã làm: <strong className="text-slate-700">{formatTime(scoring.elapsedSeconds)}</strong>
        </p>
      </div>

      {/* ========================================================================= */}
      {/* BẢNG ĐIỂM CHUẨN JLPT N3 (ESTIMATED SCALED SCORE REPORT CARD) */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-3xl border-2 border-[#A5D6A7] p-6 sm:p-8 shadow-sm space-y-7 relative overflow-hidden">
        {/* Decorative corner accent */}
        <div className="absolute top-0 right-0 w-36 h-36 bg-gradient-to-bl from-emerald-100/60 to-transparent rounded-bl-full pointer-events-none" />

        {/* Unverified Draft Notice if present */}
        {scoring.hasUnverifiedAnswers && (
          <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-sm flex items-start gap-3 relative z-10">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-900">Đề thi Bản nháp — Chưa xác minh đáp án</div>
              <div className="text-xs text-amber-800 mt-1 leading-relaxed">
                Đề thi này có {scoring.unverifiedCount} câu chưa có đáp án chính thức từ nguồn đề. Điểm số chỉ phản ánh các câu đã xác minh (nếu có).
              </div>
            </div>
          </div>
        )}

        {/* Header & Mascot */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-100/80 pb-5">
          <div className="flex items-center gap-3">
            <Frog pose={scoring.jlptScore.isOverallPassed ? 'cheer' : 'wink'} className="w-16" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#1B5E20] bg-[#E8F5E9] px-2.5 py-0.5 rounded-full border border-[#A5D6A7]">
                  Mô phỏng Thang điểm JLPT
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs text-slate-500 font-medium">Quy đổi trọng số chuẩn</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-1">
                Bảng Điểm Chuẩn JLPT N3
              </h2>
            </div>
          </div>

          {/* Pass/Fail Main Badge */}
          <div className="flex items-center">
            {scoring.hasUnverifiedAnswers ? (
              <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-amber-500 text-white font-extrabold text-sm sm:text-base shadow-sm ring-4 ring-amber-100">
                <AlertCircle className="w-5 h-5" />
                <span>CHƯA CHẤM ĐIỂM (CHƯA XÁC MINH ĐÁP ÁN)</span>
              </div>
            ) : scoring.jlptScore.isOverallPassed ? (
              <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm sm:text-base shadow-sm ring-4 ring-emerald-100">
                <CheckCircle2 className="w-5 h-5" />
                <span>ĐẠT (合格)</span>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-rose-500 text-white font-extrabold text-sm sm:text-base shadow-sm ring-4 ring-rose-100">
                <XCircle className="w-5 h-5" />
                <span>CHƯA ĐẠT (不合格)</span>
              </div>
            )}
          </div>
        </div>

        {/* Main Score Hero Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Total Scaled Score */}
          <div
            className={`lg:col-span-5 rounded-2xl p-6 flex flex-col justify-between border ${
              scoring.jlptScore.isOverallPassed
                ? "bg-gradient-to-br from-[#E8F5E9] via-emerald-50/50 to-white border-[#A5D6A7]"
                : "bg-gradient-to-br from-rose-50/50 via-slate-50 to-white border-rose-200"
            }`}
          >
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tổng điểm ước tính
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`text-5xl sm:text-6xl font-black tracking-tight ${
                    scoring.jlptScore.isOverallPassed ? "text-[#1B5E20]" : "text-rose-700"
                  }`}
                >
                  {scoring.jlptScore.totalScaledScore}
                </span>
                <span className="text-lg sm:text-xl font-bold text-slate-400">
                  / {scoring.jlptScore.maxTotalScore} điểm
                </span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-200/70 text-xs leading-relaxed space-y-1.5">
              {scoring.jlptScore.isOverallPassed ? (
                <p className="text-emerald-800 font-medium">
                  🎉 <strong>Xuất sắc!</strong> Bạn đã vượt ngưỡng điểm chuẩn (
                  {scoring.jlptScore.maxTotalScore === 120 ? ">= 67/120 điểm" : ">= 60%"}) và an toàn qua tất cả các mốc điểm liệt.
                </p>
              ) : (
                <div className="text-rose-800 font-medium space-y-1">
                  <p>
                    ⚠️ <strong>Chưa đạt yêu cầu:</strong>
                  </p>
                  <ul className="list-disc list-inside text-[11px] space-y-0.5 text-rose-700 font-normal">
                    {scoring.jlptScore.totalScaledScore <
                      Math.round(
                        scoring.jlptScore.maxTotalScore *
                          (scoring.jlptScore.maxTotalScore === 120 ? 67 / 120 : 0.6)
                      ) && (
                      <li>
                        Tổng điểm {scoring.jlptScore.totalScaledScore}đ chưa đạt ngưỡng sàn (
                        {scoring.jlptScore.maxTotalScore === 120 ? "67/120 điểm" : ">= 60%"}).
                      </li>
                    )}
                    {scoring.jlptScore.hasVocabulary &&
                      scoring.jlptScore.hasGrammar &&
                      !scoring.jlptScore.isLanguageKnowledgePassed && (
                        <li>
                          Kiến thức ngôn ngữ ({scoring.jlptScore.languageKnowledgeScore}/60đ) bị dưới điểm liệt 19đ.
                        </li>
                      )}
                    {scoring.jlptScore.hasReading && !scoring.jlptScore.isReadingPassed && (
                      <li>
                        Đọc hiểu ({scoring.jlptScore.readingScore}/60đ) bị dưới điểm liệt 19đ.
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Right: Language Knowledge & Reading Benchmarks with Red Line */}
          <div className="lg:col-span-7 flex flex-col justify-around gap-4 bg-slate-50/70 p-5 rounded-2xl border border-slate-200">
            {/* Combined Language Knowledge Benchmark */}
            {scoring.jlptScore.hasVocabulary && scoring.jlptScore.hasGrammar && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">
                      Kiến thức ngôn ngữ (Từ vựng + Ngữ pháp)
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        scoring.jlptScore.isLanguageKnowledgePassed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {scoring.jlptScore.isLanguageKnowledgePassed ? "✓ An toàn (>= 19đ)" : "⚠️ Liệt (< 19đ)"}
                    </span>
                  </div>
                  <span className="font-black text-slate-900 text-sm">
                    {scoring.jlptScore.languageKnowledgeScore} / 60 điểm
                  </span>
                </div>

                {/* Progress Bar with 19-pt red mark */}
                <div className="relative w-full bg-slate-200 h-3 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      scoring.jlptScore.isLanguageKnowledgePassed ? "bg-[#1B5E20]" : "bg-rose-500"
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, (scoring.jlptScore.languageKnowledgeScore / 60) * 100)
                      )}%`,
                    }}
                  />
                  {/* Red line benchmark at 19/60 (31.67%) */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-rose-600 shadow-sm z-10"
                    style={{ left: "31.67%" }}
                    title="Mốc điểm liệt JLPT: 19 điểm"
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>0đ</span>
                  <span className="text-rose-600 font-bold -ml-4">▲ 19đ (Điểm liệt)</span>
                  <span>60đ</span>
                </div>
              </div>
            )}

            {/* Reading Benchmark (if exam has reading) */}
            {scoring.jlptScore.hasReading && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">Đọc hiểu (読解)</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        scoring.jlptScore.isReadingPassed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {scoring.jlptScore.isReadingPassed ? "✓ An toàn (>= 19đ)" : "⚠️ Liệt (< 19đ)"}
                    </span>
                  </div>
                  <span className="font-black text-slate-900 text-sm">
                    {scoring.jlptScore.readingScore} / 60 điểm
                  </span>
                </div>

                {/* Progress Bar with 19-pt red mark */}
                <div className="relative w-full bg-slate-200 h-3 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      scoring.jlptScore.isReadingPassed ? "bg-indigo-600" : "bg-rose-500"
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, (scoring.jlptScore.readingScore / 60) * 100)
                      )}%`,
                    }}
                  />
                  {/* Red line benchmark at 19/60 (31.67%) */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-rose-600 shadow-sm z-10"
                    style={{ left: "31.67%" }}
                    title="Mốc điểm liệt JLPT: 19 điểm"
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>0đ</span>
                  <span className="text-rose-600 font-bold -ml-4">▲ 19đ (Điểm liệt)</span>
                  <span>60đ</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 3 Detailed Section Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {/* 1. Từ vựng */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              scoring.jlptScore.hasVocabulary
                ? "bg-white border-slate-200"
                : "bg-slate-50 border-dashed border-slate-200 opacity-60"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span className="font-japanese font-bold text-slate-800">1. Từ vựng (文字・語彙)</span>
              <span className="text-[11px] font-bold text-[#1B5E20] bg-[#E8F5E9] px-2 py-0.5 rounded">
                Thang 30đ
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {scoring.jlptScore.hasVocabulary ? scoring.jlptScore.vocabularyScore : 0}
              </span>
              <span className="text-xs text-slate-400 font-medium">/ 30 điểm</span>
            </div>
            {scoring.jlptScore.hasVocabulary ? (
              <div className="mt-2 text-[11px] text-slate-500 space-y-1">
                <div className="flex justify-between">
                  <span>
                    Đúng {scoring.sectionStats.vocabulary.correct} / {scoring.sectionStats.vocabulary.total} câu
                  </span>
                  <span className="font-bold text-slate-700">
                    {scoring.sectionStats.vocabulary.percent}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-[#1B5E20] h-full rounded-full"
                    style={{ width: `${scoring.sectionStats.vocabulary.percent}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-slate-400 italic">Không có trong đề này</p>
            )}
          </div>

          {/* 2. Ngữ pháp */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              scoring.jlptScore.hasGrammar
                ? "bg-white border-slate-200"
                : "bg-slate-50 border-dashed border-slate-200 opacity-60"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span className="font-japanese font-bold text-slate-800">2. Ngữ pháp (文法)</span>
              <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                Thang 30đ
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {scoring.jlptScore.hasGrammar ? scoring.jlptScore.grammarScore : 0}
              </span>
              <span className="text-xs text-slate-400 font-medium">/ 30 điểm</span>
            </div>
            {scoring.jlptScore.hasGrammar ? (
              <div className="mt-2 text-[11px] text-slate-500 space-y-1">
                <div className="flex justify-between">
                  <span>
                    Đúng {scoring.sectionStats.grammar.correct} / {scoring.sectionStats.grammar.total} câu
                  </span>
                  <span className="font-bold text-slate-700">{scoring.sectionStats.grammar.percent}%</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-indigo-600 h-full rounded-full"
                    style={{ width: `${scoring.sectionStats.grammar.percent}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-slate-400 italic">Không có trong đề này</p>
            )}
          </div>

          {/* 3. Đọc hiểu */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              scoring.jlptScore.hasReading
                ? "bg-white border-slate-200"
                : "bg-slate-50 border-dashed border-slate-200 opacity-60"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span className="font-japanese font-bold text-slate-800">3. Đọc hiểu (読解)</span>
              <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                Thang 60đ
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {scoring.jlptScore.hasReading ? scoring.jlptScore.readingScore : 0}
              </span>
              <span className="text-xs text-slate-400 font-medium">/ 60 điểm</span>
              {scoring.jlptScore.hasReading && scoring.jlptScore.readingScore < 19 && (
                <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                  Liệt &lt; 19đ
                </span>
              )}
            </div>
            {scoring.jlptScore.hasReading ? (
              <div className="mt-2 text-[11px] text-slate-500 space-y-1">
                <div className="flex justify-between">
                  <span>
                    Đúng {scoring.sectionStats.reading.correct} / {scoring.sectionStats.reading.total} câu
                  </span>
                  <span className="font-bold text-slate-700">{scoring.sectionStats.reading.percent}%</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-purple-600 h-full rounded-full"
                    style={{ width: `${scoring.sectionStats.reading.percent}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-slate-400 italic">Không có trong đề này</p>
            )}
          </div>
        </div>
      </div>

      {/* Score Summary Card (Raw Metrics & Detailed Counts) */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Main Percentage Circle / Badge */}
          <div className="md:col-span-5 flex flex-col items-center justify-center p-6 rounded-2xl bg-gradient-to-b from-indigo-50/60 to-slate-50 border border-indigo-100/60 text-center space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Tỷ lệ chính xác (Raw Score)
            </span>
            <div className="text-5xl sm:text-6xl font-extrabold text-indigo-600 tracking-tight">
              {scoring.scorePercent}%
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Đúng {scoring.correctCount} / {scoring.totalQuestions} câu hỏi
            </p>
          </div>

          {/* Detailed Metric Counters */}
          <div className="md:col-span-7 grid grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100 text-center space-y-1">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto" />
              <div className="text-2xl font-bold text-emerald-800">{scoring.correctCount}</div>
              <p className="text-[11px] text-emerald-600 font-semibold">Câu đúng</p>
            </div>

            <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-100 text-center space-y-1">
              <XCircle className="w-5 h-5 text-rose-600 mx-auto" />
              <div className="text-2xl font-bold text-rose-800">{scoring.incorrectCount}</div>
              <p className="text-[11px] text-rose-600 font-semibold">Câu sai</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
              <HelpCircle className="w-5 h-5 text-slate-400 mx-auto" />
              <div className="text-2xl font-bold text-slate-700">{scoring.skippedCount}</div>
              <p className="text-[11px] text-slate-500 font-semibold">Bỏ trống</p>
            </div>

            <div className="col-span-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>Đối chiếu thang điểm:</strong> Tỷ lệ đúng thô (% Raw Score) thể hiện tỷ lệ số câu đúng/tổng câu; trong khi <strong>Bảng Điểm Chuẩn JLPT N3</strong> phía trên đã quy đổi theo trọng số từng Mondai chuẩn kỳ thi thật.
              </span>
            </div>
          </div>
        </div>

        {/* Section Stats Breakdown */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Thống kê tỷ lệ chính xác từng phần
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { key: "vocabulary", label: "Chữ Hán & Từ vựng", stats: scoring.sectionStats.vocabulary },
              { key: "grammar", label: "Ngữ pháp", stats: scoring.sectionStats.grammar },
              { key: "reading", label: "Đọc hiểu", stats: scoring.sectionStats.reading },
            ].map((sec) => (
              <div key={sec.key} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>{sec.label}</span>
                  <span className="text-indigo-600 font-bold">{sec.stats.percent}%</span>
                </div>
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-indigo-600 h-full rounded-full transition-all"
                    style={{ width: `${sec.stats.percent}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-500">
                  Đúng {sec.stats.correct} / {sec.stats.total} câu
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Review Section */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Xem lại lời giải chi tiết</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Phân tích cặn kẽ từng câu hỏi, dịch nghĩa và giải thích cả các lựa chọn sai
            </p>
          </div>

          {/* Review Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
            {[
              { id: "all", label: `Tất cả (${scoring.totalQuestions})` },
              { id: "correct", label: `Đúng (${scoring.correctCount})` },
              { id: "incorrect", label: `Sai (${scoring.incorrectCount})` },
              { id: "skipped", label: `Bỏ trống (${scoring.skippedCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  filter === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* List of Questions with Explanation */}
        <div className="space-y-6">
          {filteredQuestionResults.length === 0 ? (
            <div className="py-12 text-center bg-white rounded-2xl border border-slate-200 p-6 text-slate-400 text-sm">
              Không có câu hỏi nào thuộc bộ lọc này
            </div>
          ) : (
            filteredQuestionResults.map((qr) => {
              const q = exam.questions.find((item) => item.id === qr.questionId);
              if (!q) return null;

              // Check if reading passage exists
              const passage = q.passageId ? exam.passages?.find((p) => p.id === q.passageId) : null;

              return (
                <div
                  key={q.id}
                  className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6"
                >
                  {/* Question header */}
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-base">
                        Câu {q.number || qr.number}
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {q.section}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {qr.correctOptionId == null || qr.correctOptionId === "" ? (
                        <span className="flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full border border-amber-300">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Chưa xác minh đáp án
                        </span>
                      ) : qr.isCorrect ? (
                        <span className="flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đúng
                        </span>
                      ) : qr.isSkipped ? (
                        <span className="flex items-center gap-1 text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200">
                          <HelpCircle className="w-3.5 h-3.5" />
                          Bỏ trống
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                          <XCircle className="w-3.5 h-3.5" />
                          Sai
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Passage if any */}
                  {passage && (
                    <div className="mb-4">
                      <PassageViewer passage={passage} />
                    </div>
                  )}

                  {/* Question text or Scanned Image (Requirement 3) */}
                  <div className="space-y-3">
                    {q.questionText && q.questionText.trim().length > 0 ? (
                      <p className="font-japanese text-slate-900 text-lg sm:text-xl font-medium leading-[1.8]">
                        <FormattedQuestionText text={q.questionText} />
                      </p>
                    ) : q.questionImagePath ? (
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between">
                          <span className="font-bold">Ảnh trang đề gốc (Bản nháp — Chưa nhập chữ)</span>
                          {q.sourcePage && (
                            <span className="text-[11px] font-mono text-amber-800">Trang PDF: {q.sourcePage}</span>
                          )}
                        </div>
                        <div className="p-2 rounded-2xl border border-slate-200 bg-slate-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={q.questionImagePath}
                            alt={`Ảnh đề gốc câu ${q.number}`}
                            className="max-h-[500px] w-auto mx-auto rounded-xl object-contain shadow-xs"
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Explanation Component */}
                  <AnswerExplanation
                    question={q}
                    selectedOptionId={qr.selectedOptionId}
                    examId={exam.id}
                    examTitle={exam.title}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Survey Modal */}
      <SurveyModal
        attemptId={attempt.attemptId}
        examId={exam.id}
        isOpen={showSurveyModal}
        onClose={() => setShowSurveyModal(false)}
        onSubmitted={() => setHasSurveyed(true)}
      />
    </div>
  );
}

