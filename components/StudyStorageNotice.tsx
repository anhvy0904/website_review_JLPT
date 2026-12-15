"use client";
import { learnerStorage } from '@/lib/learnerStorage';
import { useEffect, useState } from 'react';
import { STUDY_KEY, validStudy } from '@/lib/study';

export default function StudyStorageNotice() {
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    const error=()=>setFailed(true);
    try { const raw=learnerStorage.getItem(STUDY_KEY);if(raw&&!validStudy(JSON.parse(raw)))error(); } catch { error(); }
    window.addEventListener('study-storage-error',error);
    return()=>window.removeEventListener('study-storage-error',error);
  },[]);
  return failed?<p role="alert" className="mx-auto max-w-5xl rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">Không đọc hoặc lưu được tiến độ chung. Dữ liệu đã lưu được giữ nguyên; kết quả mới có thể chỉ tồn tại trong phiên này.</p>:null;
}
