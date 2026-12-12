"use client";
import { useEffect, useRef, useState } from 'react';
import { dayKey, emptyStudy, readStudy, saveStudySession, updateStudy, type StudySession } from '@/lib/study';

export function useStudyData() {
  const [data, setData] = useState(emptyStudy);
  const [ready, setReady] = useState(false);
  useEffect(() => { const refresh = () => { setData(readStudy()); setReady(true); }; refresh(); window.addEventListener('study-updated', refresh); window.addEventListener('storage', refresh); return () => { window.removeEventListener('study-updated', refresh); window.removeEventListener('storage', refresh); }; }, []);
  return { data, ready };
}

export function useStudySession(session: Omit<StudySession, 'updatedAt'>, enabled = true) {
  const latest = useRef(session); latest.current = session;
  const serialized = JSON.stringify(session);
  useEffect(() => { if (enabled) saveStudySession(session); }, [serialized, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!enabled) return;
    let lastInput = Date.now(); let lastTick = Date.now();
    const activity = () => { lastInput = Date.now(); };
    const tick = () => {
      const now = Date.now(); const seconds = Math.min(15, Math.floor((now-lastTick)/1000)); lastTick = now;
      if (document.hidden || now-lastInput > 60000 || latest.current.finished || seconds <= 0) return;
      updateStudy(data => { const day = data.days[dayKey()] ||= { seconds: 0, learned: [], reviewed: [] }; day.seconds += seconds; });
    };
    window.addEventListener('pointerdown', activity); window.addEventListener('keydown', activity); window.addEventListener('scroll', activity, { passive: true });
    const interval = window.setInterval(tick, 15000);
    return () => { tick(); clearInterval(interval); window.removeEventListener('pointerdown', activity); window.removeEventListener('keydown', activity); window.removeEventListener('scroll', activity); };
  }, [enabled, session.id]);
}

export function useSessionSnapshot<T>(key: string, snapshot: T, restore: (value: T) => void, valid: (value: unknown) => value is T) {
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const writable = useRef(true);
  useEffect(() => {
    writable.current = true; setError('');
    try { const raw = localStorage.getItem(key); if (raw) { const value: unknown = JSON.parse(raw); if (valid(value)) restore(value); else { writable.current = false; setError('Phiên cũ không tương thích; dữ liệu gốc vẫn được giữ.'); } } }
    catch { writable.current = false; setError('Không đọc được phiên học đã lưu.'); }
    setLoadedKey(key);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const serialized = JSON.stringify(snapshot);
  useEffect(() => { if (loadedKey !== key || !writable.current) return; try { localStorage.setItem(key, serialized); } catch { setError('Không lưu được phiên học trên thiết bị này.'); } }, [key, serialized, loadedKey]);
  return { ready: loadedKey === key, error };
}
