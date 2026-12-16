'use client';
import { learnerStorage } from '@/lib/learnerStorage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dayKey, emptyStudy, readStudy, saveStudySession, updateStudy, type StudySession } from '@/lib/study';

export function useStudyData() {
  const [data, setData] = useState(emptyStudy);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Refresh lesson menus and the review dashboard when a minute step expires.
    const now = Date.now();
    const due = Object.values(data.items).reduce((first, item) => {
      const at = item.flashcard?.dueAt;
      return at && at > now ? Math.min(first, at) : first;
    }, Infinity);
    if (!Number.isFinite(due)) return;
    const timer = window.setTimeout(() => setData(readStudy()), due - now);
    return () => window.clearTimeout(timer);
  }, [data]);
  useEffect(() => {
    const refresh = () => {
      setData(readStudy());
      setReady(true);
    };
    refresh();
    window.addEventListener('study-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('study-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return { data, ready };
}

export function useStudySession(session: Omit<StudySession, 'updatedAt'>, enabled = true) {
  // Opening, restoring or filtering a screen is not a learning action.
  const [activity, setActivity] = useState({ id: '', at: 0 });
  const lastInput = useRef(0);
  const touch = useCallback(() => {
    const now = Date.now();
    if (activity.id !== session.id || now - lastInput.current > 10000)
      setActivity({ id: session.id, at: now });
    lastInput.current = now;
  }, [session.id, activity.id]);
  useEffect(() => {
    setActivity({ id: '', at: 0 });
    lastInput.current = 0;
  }, [session.id]);
  const active = enabled && activity.id === session.id && session.total > 0;
  const serialized = JSON.stringify(session);
  useEffect(() => {
    if (active) saveStudySession(JSON.parse(serialized));
  }, [serialized, active, activity.at]);
  useEffect(() => {
    if (!active || session.finished) return;
    let start = Date.now();
    let visible = !document.hidden;
    const tick = () => {
      const now = Date.now();
      const seconds = Math.floor((Math.min(now, lastInput.current + 60000) - start) / 1000);
      start = now;
      if (!visible || seconds <= 0) return;
      updateStudy((data) => {
        const day = (data.days[dayKey()] ||= { seconds: 0, learned: [], reviewed: [] });
        day.seconds += Math.min(15, seconds);
      });
    };
    const visibility = () => {
      tick();
      visible = !document.hidden;
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', tick);
    const interval = window.setInterval(tick, 15000);
    return () => {
      tick();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', tick);
    };
  }, [active, session.finished, session.id]);
  return touch;
}

export function useSessionSnapshot<T>(
  key: string,
  snapshot: T,
  restore: (value: T) => void,
  valid: (value: unknown) => value is T,
) {
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const writable = useRef(true);
  useEffect(() => {
    writable.current = true;
    setError('');
    try {
      const raw = learnerStorage.getItem(key);
      if (raw) {
        const value: unknown = JSON.parse(raw);
        if (valid(value)) restore(value);
        else {
          writable.current = false;
          setError('Phiên cũ không tương thích; dữ liệu gốc vẫn được giữ.');
        }
      }
    } catch {
      writable.current = false;
      setError('Không đọc được phiên học đã lưu.');
    }
    setLoadedKey(key);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const serialized = JSON.stringify(snapshot);
  useEffect(() => {
    if (loadedKey !== key || !writable.current) return;
    try {
      learnerStorage.setItem(key, serialized);
    } catch {
      setError('Không lưu được phiên học trên thiết bị này.');
    }
  }, [key, serialized, loadedKey]);
  return { ready: loadedKey === key, error };
}
