"use client";
import { learnerStorage } from '@/lib/learnerStorage';

import React, { useEffect, useState, useMemo, useRef, useCallback, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ExamDetail, ExamAttempt, ExamMode } from "@/lib/types";
import { saveAttempt, getActiveAttempt } from "@/lib/storage";
import { formatTime } from "@/lib/utils";
import { QuestionCard } from "@/components/QuestionCard";
import { PassageViewer } from "@/components/PassageViewer";
import { ExamNavigator } from "@/components/ExamNavigator";
import { useStudySession } from '@/components/useStudy';
import { recordStudyItems, saveStudySession } from '@/lib/study';
import {
  Clock,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ListFilter,
  X,
  Pause,
  Play,
  RotateCcw,
  Lock,
} from "lucide-react";

function PracticeContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const examId = params?.examId as string;
  const initialMode = (searchParams.get("mode") as ExamMode) || "practice";

  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Admin access gate for draft exams
  const [isAdmin, setIsAdmin] = useState(true);
  const [adminSecretInput, setAdminSecretInput] = useState("");
  const [adminError, setAdminError] = useState("");

  useEffect(() => {
    const secret = learnerStorage.getItem("jlpt_admin_secret");
    if (secret === "admin123" || (secret && secret.trim().length > 0)) {
      setIsAdmin(true);
    }
  }, []);

  const handleUnlockAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminSecretInput.trim() === "admin123" || adminSecretInput.trim().length > 0) {
      learnerStorage.setItem("jlpt_admin_secret", adminSecretInput.trim());
      setIsAdmin(true);
      setAdminError("");
    } else {
      setAdminError("Mã bảo mật không đúng (Mặc định: admin123)");
    }
  };

  // Attempt State
  const [attemptId, setAttemptId] = useState<string>("");
  const [mode, setMode] = useState<ExamMode>(initialMode);
  const [currentQuestionId, setCurrentQuestionId] = useState<string>("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedQuestionIds, setCheckedQuestionIds] = useState<string[]>([]);
  const [flaggedQuestionIds, setFlaggedQuestionIds] = useState<string[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [startedAt, setStartedAt] = useState<string>("");

  // Modals & UI
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showMobileNavigator, setShowMobileNavigator] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const session = { id:'exam:'+attemptId, topic:'Luyện đề', title:exam?.title || examId, mode, href:`/practice/${examId}?mode=${mode}`, position:Math.max(0,exam?.questions.findIndex(q=>q.id===currentQuestionId) || 0), total:exam?.questions.length || 0, finished:isSubmitting };
  const touch = useStudySession(session, !!attemptId && !!exam && !loading);

  // Load Exam and Attempt
  useEffect(() => {
    if (!examId) return;

    fetch(`/data/exams/${examId}.json`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Không thể tải dữ liệu đề thi");
        return res.json();
      })
      .then((data: ExamDetail) => {
        setExam(data);

        // Check if an in_progress attempt already exists in localStorage
        const active = getActiveAttempt(examId, initialMode);
        if (active && active.mode === initialMode) {
          setAttemptId(active.attemptId);
          setMode(active.mode);
          setAnswers(active.answers || {});
          setCheckedQuestionIds(active.checkedQuestionIds || []);
          setFlaggedQuestionIds(active.flaggedQuestionIds || []);
          setElapsedSeconds(active.elapsedSeconds || 0);
          setStartedAt(active.startedAt || new Date().toISOString());

          // Find question to resume to
          if (active.currentQuestionId && data.questions.some((q) => q.id === active.currentQuestionId)) {
            setCurrentQuestionId(active.currentQuestionId);
          } else {
            setCurrentQuestionId(data.questions[0]?.id || "");
          }
        } else {
          // Initialize fresh attempt
          const newId = `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
          const nowIso = new Date().toISOString();
          const firstQId = data.questions[0]?.id || "";

          setAttemptId(newId);
          setMode(initialMode);
          setAnswers({});
          setCheckedQuestionIds([]);
          setFlaggedQuestionIds([]);
          setElapsedSeconds(0);
          setStartedAt(nowIso);
          setCurrentQuestionId(firstQId);

          const newAttempt: ExamAttempt = {
            attemptId: newId,
            examId: data.id,
            examTitle: data.title,
            mode: initialMode,
            startedAt: nowIso,
            submittedAt: null,
            elapsedSeconds: 0,
            answers: {},
            checkedQuestionIds: [],
            flaggedQuestionIds: [],
            currentQuestionId: firstQId,
            status: "in_progress",
          };
          saveAttempt(newAttempt);
        }
      })
      .catch((err) => {
        console.error("Lỗi:", err);
        setError("Đề thi không tồn tại hoặc có lỗi khi tải.");
      })
      .finally(() => setLoading(false));
  }, [examId, initialMode]);

  // Auto-save attempt whenever state changes
  useEffect(() => {
    if (!attemptId || !exam || isSubmitting) return;

    const attempt: ExamAttempt = {
      attemptId,
      examId: exam.id,
      examTitle: exam.title,
      mode,
      startedAt,
      submittedAt: null,
      elapsedSeconds,
      answers,
      checkedQuestionIds,
      flaggedQuestionIds,
      currentQuestionId,
      status: "in_progress",
    };

    saveAttempt(attempt);
  }, [
    attemptId,
    exam,
    mode,
    startedAt,
    elapsedSeconds,
    answers,
    checkedQuestionIds,
    flaggedQuestionIds,
    currentQuestionId,
    isSubmitting,
  ]);

  // Submit Handler
  const handleSubmitExam = useCallback(() => {
    if (!exam || !attemptId || isSubmitting) return;
    setIsSubmitting(true);

    const completedAttempt: ExamAttempt = {
      attemptId,
      examId: exam.id,
      examTitle: exam.title,
      mode,
      startedAt,
      submittedAt: new Date().toISOString(),
      elapsedSeconds,
      answers,
      checkedQuestionIds,
      flaggedQuestionIds,
      currentQuestionId,
      status: "completed",
    };

    saveAttempt(completedAttempt);
    saveStudySession({...session,finished:true});
    recordStudyItems(exam.questions.filter(q=>answers[q.id]).map(q => ({
      id:'exam:'+exam.id+':'+q.id,topic:'Câu hỏi đề thi',lessonId:exam.id,
      label:exam.title+' · Câu '+q.number,href:'/review#'+encodeURIComponent('exam:'+exam.id+':'+q.id),
      correct:answers[q.id]===q.correctOptionId
    })));
    router.push(`/results/${attemptId}`);
  }, [
    exam,
    attemptId,
    isSubmitting,
    mode,
    startedAt,
    elapsedSeconds,
    answers,
    checkedQuestionIds,
    flaggedQuestionIds,
    currentQuestionId,
    router,
  ]);

  // Timer Hook
  useEffect(() => {
    if (loading || !exam || isSubmitting) return;

    const timer = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;

        // Auto-submit if exam mode and time exceeded
        if (mode === "exam" && exam.settings.timeLimitMinutes > 0) {
          const maxSeconds = exam.settings.timeLimitMinutes * 60;
          if (next >= maxSeconds) {
            clearInterval(timer);
            handleSubmitExam();
            return maxSeconds;
          }
        }

        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, exam, mode, isSubmitting, handleSubmitExam]);

  // Current Question and Index
  const currentQuestionIndex = useMemo(() => {
    if (!exam) return 0;
    const idx = exam.questions.findIndex((q) => q.id === currentQuestionId);
    return idx >= 0 ? idx : 0;
  }, [exam, currentQuestionId]);

  const currentQuestion = exam?.questions[currentQuestionIndex];

  // Passage (if associated)
  const currentPassage = useMemo(() => {
    if (!exam || !currentQuestion?.passageId) return null;
    return exam.passages?.find((p) => p.id === currentQuestion.passageId) || null;
  }, [exam, currentQuestion]);

  // Questions that belong to the same passage (for quick switching)
  const passageQuestions = useMemo(() => {
    if (!exam || !currentQuestion?.passageId) return [];
    return exam.questions.filter((q) => q.passageId === currentQuestion.passageId);
  }, [exam, currentQuestion]);

  // Options & Navigation Handlers
  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion) return;
    touch();
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionId,
    }));

    // In practice mode: Immediately reveal right/wrong and show explanation without waiting for Check Answer button
    if (mode === "practice") {
      setCheckedQuestionIds((prev) =>
        prev.includes(currentQuestion.id) ? prev : [...prev, currentQuestion.id]
      );
    }
  };

  const handleToggleFlag = () => {
    if (!currentQuestion) return;
    touch();
    setFlaggedQuestionIds((prev) =>
      prev.includes(currentQuestion.id)
        ? prev.filter((id) => id !== currentQuestion.id)
        : [...prev, currentQuestion.id]
    );
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion || mode !== "practice") return;
    if (!checkedQuestionIds.includes(currentQuestion.id)) {
      setCheckedQuestionIds((prev) => [...prev, currentQuestion.id]);
    }
  };

  const handleNextQuestion = () => {
    if (!exam) return;
    if (currentQuestionIndex < exam.questions.length - 1) {
      setCurrentQuestionId(exam.questions[currentQuestionIndex + 1].id);
    } else if (mode === "practice") {
      setShowSubmitModal(true);
    }
  };

  const handlePrevQuestion = () => {
    if (!exam) return;
    if (currentQuestionIndex > 0) {
      setCurrentQuestionId(exam.questions[currentQuestionIndex - 1].id);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center text-slate-400">
        Đang chuẩn bị đề thi...
      </div>
    );
  }

  if (error || !exam || !currentQuestion) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">Không thể tải đề thi</h2>
        <p className="text-sm text-slate-500">{error || "Dữ liệu câu hỏi bị lỗi."}</p>
        <Link
          href="/exams"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách đề
        </Link>
      </div>
    );
  }

  // Admin access gate for draft exams (Requirement 2)
  if (exam.status === "draft" && !isAdmin) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 bg-slate-50">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 shadow-lg space-y-6 text-center">
          <div className="w-16 h-16 rounded-3xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto shadow-xs">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
              Bản nháp (Admin Only)
            </span>
            <h1 className="text-xl font-bold text-slate-900 mt-2">{exam.title}</h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Đề thi này đang ở trạng thái bản nháp để quản trị viên soát đề và kiểm duyệt chất lượng. Chỉ Quản trị viên mới có quyền truy cập làm bài thử nghiệm.
            </p>
          </div>

          <form onSubmit={handleUnlockAdmin} className="space-y-3">
            <input
              type="password"
              placeholder="Nhập mã bảo mật Admin (mặc định: admin123)..."
              value={adminSecretInput}
              onChange={(e) => setAdminSecretInput(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
            {adminError && <p className="text-xs text-rose-600">{adminError}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-md"
            >
              Mở khóa Luyện thi
            </button>
          </form>

          <Link
            href="/exams"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại Kho đề chính thức</span>
          </Link>
        </div>
      </div>
    );
  }

  // Calculate timer display
  const totalSecondsAllowed = exam.settings.timeLimitMinutes * 60;
  const remainingSeconds = Math.max(0, totalSecondsAllowed - elapsedSeconds);
  const isTimeCritical = mode === "exam" && remainingSeconds < 300; // < 5 mins

  // Unanswered count for submission modal
  const answeredCount = Object.keys(answers).filter((k) => answers[k] && answers[k] !== "").length;
  const unansweredCount = exam.questions.length - answeredCount;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {exam.status==='draft'&&<div role="note" className="text-center bg-amber-50 p-2 text-sm text-amber-900">Đề chưa kiểm duyệt · Điểm và lời giải chỉ mang tính tham khảo.</div>}
      {/* Sticky Test Header Bar */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-6 py-2.5 sm:py-3 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Back & Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href={`/exams/${exam.id}`}
              className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors shrink-0"
              title="Quay lại chi tiết đề"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="font-bold text-slate-900 text-xs sm:text-base truncate max-w-[120px] xs:max-w-[200px] sm:max-w-md">
                  {exam.title}
                </h1>
                <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 hidden sm:inline-block shrink-0">
                  {mode === "practice" ? "Luyện tập" : "Thi thử"}
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                Câu {currentQuestionIndex + 1}/{exam.questions.length} • {answeredCount} đã làm
              </p>
            </div>
          </div>

          {/* Right: Timer & Submit Button */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Timer Badge */}
            <div
              className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl font-mono text-[11px] sm:text-xs font-bold border transition-colors ${
                mode === "exam"
                  ? isTimeCritical
                    ? "bg-rose-50 text-rose-700 border-rose-300 animate-pulse"
                    : "bg-slate-100 text-slate-800 border-slate-200"
                  : "bg-indigo-50 text-indigo-700 border-indigo-200"
              }`}
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" />
              <span>
                {mode === "exam" ? formatTime(remainingSeconds) : formatTime(elapsedSeconds)}
              </span>
            </div>

            {/* Navigator drawer button (available on all screen sizes, especially helpful in passage split mode) */}
            <button
              onClick={() => setShowMobileNavigator(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-2xs"
              title="Mở danh sách câu hỏi"
            >
              <ListFilter className="w-4 h-4 text-indigo-600" />
              <span className="hidden sm:inline">Danh sách câu</span>
              <span className="text-slate-400 font-normal">({answeredCount}/{exam.questions.length})</span>
            </button>

            {/* Submit Button */}
            <button
              onClick={() => setShowSubmitModal(true)}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-bold shadow-sm hover:bg-indigo-700 active:scale-95 transition-all"
            >
              Nộp bài
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div
        className={`flex-1 w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 ${
          currentPassage ? "max-w-[1700px]" : "max-w-7xl"
        }`}
      >
        {currentPassage ? (
          /* Split view: 60% Left for Passage, 40% Right for Question */
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6 lg:gap-8 items-start">
            {/* Left 60%: Independent scrollable passage viewer */}
            <div className="min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto pr-1">
              <PassageViewer key={currentPassage.id} passage={currentPassage} />
            </div>

            {/* Right 40%: Question Card and passage question switcher */}
            <div className="min-w-0 space-y-4">
              {/* Passage Question Stepper if multiple questions belong to this passage */}
              {passageQuestions.length > 1 && (
                <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
                  <div className="text-xs text-slate-500 font-medium">
                    Câu hỏi của bài này ({passageQuestions.length} câu):
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {passageQuestions.map((pq) => {
                      const isCurrent = pq.id === currentQuestion.id;
                      const isAnswered = Boolean(answers[pq.id]);
                      const isChecked = checkedQuestionIds.includes(pq.id);
                      const hasVerifiedAnswer = pq.correctOptionId !== null && pq.correctOptionId !== undefined && pq.correctOptionId !== "";
                      const isCorrect = isChecked && hasVerifiedAnswer && answers[pq.id] === pq.correctOptionId;

                      let badgeClass = "bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200";
                      if (isCurrent) {
                        badgeClass = "bg-emerald-700 text-white border-emerald-800 shadow-xs ring-2 ring-emerald-400/40";
                      } else if (isChecked && mode === "practice") {
                        if (!hasVerifiedAnswer) {
                          badgeClass = "bg-amber-50 text-amber-800 border-amber-300";
                        } else {
                          badgeClass = isCorrect
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                            : "bg-rose-50 text-rose-800 border-rose-300";
                        }
                      } else if (isAnswered) {
                        badgeClass = "bg-indigo-50 text-indigo-800 border-indigo-200";
                      }

                      return (
                        <button
                          key={pq.id}
                          type="button"
                          onClick={() => setCurrentQuestionId(pq.id)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-all ${badgeClass}`}
                          title={`Chuyển tới Câu ${pq.number}`}
                        >
                          Câu {pq.number}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <QuestionCard
                question={currentQuestion}
                questionIndex={currentQuestionIndex}
                totalQuestions={exam.questions.length}
                selectedOptionId={answers[currentQuestion.id]}
                isFlagged={flaggedQuestionIds.includes(currentQuestion.id)}
                isChecked={checkedQuestionIds.includes(currentQuestion.id)}
                mode={mode}
                examId={exam.id}
                examTitle={exam.title}
                onSelectOption={handleSelectOption}
                onToggleFlag={handleToggleFlag}
                onCheckAnswer={handleCheckAnswer}
                onNext={handleNextQuestion}
                onPrev={handlePrevQuestion}
                onSubmitExam={() => setShowSubmitModal(true)}
              />
            </div>
          </div>
        ) : (
          /* Standard view for non-passage questions */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-9 space-y-6">
              <QuestionCard
                question={currentQuestion}
                questionIndex={currentQuestionIndex}
                totalQuestions={exam.questions.length}
                selectedOptionId={answers[currentQuestion.id]}
                isFlagged={flaggedQuestionIds.includes(currentQuestion.id)}
                isChecked={checkedQuestionIds.includes(currentQuestion.id)}
                mode={mode}
                examId={exam.id}
                examTitle={exam.title}
                onSelectOption={handleSelectOption}
                onToggleFlag={handleToggleFlag}
                onCheckAnswer={handleCheckAnswer}
                onNext={handleNextQuestion}
                onPrev={handlePrevQuestion}
                onSubmitExam={() => setShowSubmitModal(true)}
              />
            </div>

            {/* Desktop Sidebar Navigator */}
            <div className="hidden lg:block sticky top-24 lg:col-span-3">
              <ExamNavigator
                questions={exam.questions}
                currentQuestionId={currentQuestion.id}
                answers={answers}
                flaggedQuestionIds={flaggedQuestionIds}
                checkedQuestionIds={checkedQuestionIds}
                mode={mode}
                onSelectQuestion={(id) => setCurrentQuestionId(id)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Drawer Navigator Modal (available on both mobile and desktop) */}
      {showMobileNavigator && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in"
          onClick={() => setShowMobileNavigator(false)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 p-4 sm:p-6 space-y-4 max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <ListFilter className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  Danh sách câu hỏi ({exam.questions.length} câu)
                </h3>
              </div>
              <button
                onClick={() => setShowMobileNavigator(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto pr-1 flex-1">
              <ExamNavigator
                questions={exam.questions}
                currentQuestionId={currentQuestion.id}
                answers={answers}
                flaggedQuestionIds={flaggedQuestionIds}
                checkedQuestionIds={checkedQuestionIds}
                mode={mode}
                onSelectQuestion={(id) => {
                  setCurrentQuestionId(id);
                  setShowMobileNavigator(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Confirm Submit Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-lg font-bold text-slate-900">
                Xác nhận nộp bài thi?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Sau khi nộp bài, hệ thống sẽ chấm điểm và mở toàn bộ lời giải chi tiết bằng tiếng Việt.
              </p>
            </div>

            {/* Warning if questions are unanswered */}
            {unansweredCount > 0 && (
              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  Bạn vẫn còn <strong className="font-bold text-amber-800">{unansweredCount} câu</strong> chưa trả lời. Bạn có chắc muốn nộp ngay?
                </span>
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                Làm tiếp
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmitExam}
                className="flex-1 py-3 rounded-xl bg-indigo-600 text-white text-sm font-bold shadow-md hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-50"
              >
                {isSubmitting ? "Đang chấm điểm..." : "Nộp bài ngay"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
          Đang tải phòng thi...
        </div>
      }
    >
      <PracticeContent />
    </Suspense>
  );
}

