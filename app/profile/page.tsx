'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, CalendarDays, LogOut, Save, Target } from 'lucide-react';
import { accountAction, changeAccount, useAccount } from '@/components/AccountProvider';
import { NameField } from '@/components/AccountForm';
import { Avatar } from '@/components/Navbar';
import { useStudyData } from '@/components/useStudy';
import { studyLevel, studyPlan } from '@/lib/study';
import { StudyLevelPicker } from '@/components/StudyLevelPicker';

export default function ProfilePage() {
  const { user, update } = useAccount();
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const { data } = useStudyData();
  const { minutes, goals, activeDays } = studyPlan(data);
  useEffect(() => { if (!user) router.replace('/login'); }, [router, user]);
  if (!user) return null;
  const { id, name, email, goal, createdAt } = user;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const nextName = String(values.get('name')).trim();
    if (!nextName) return setError('Hãy nhập tên hiển thị.');
    setError('');
    setSaved(false);
    setBusy('save');
    try {
      const profile = await accountAction({ action: 'edit', id, name: nextName, goal: values.get('goal') });
      if (profile) {
        update(profile);
        setSaved(true);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy('');
    }
  }

  async function logout() {
    setBusy('logout');
    setSaved(false);
    setError('');
    try {
      await accountAction({ action: 'logout' });
      changeAccount('/');
    } catch (err) {
      setError((err as Error).message);
      setBusy('');
    }
  }

  return <div className="study-page space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1>Hồ sơ của tôi</h1>
      <button className="study-secondary text-sm" onClick={logout} disabled={!!busy}>
        <LogOut size={17} />{busy === 'logout' ? 'Đang thoát…' : 'Đăng xuất'}
      </button>
    </div>
    <div className="study-banner flex items-center gap-4">
      <div className="[&>span]:h-16 [&>span]:w-16 [&>span]:bg-emerald-800 [&>span]:text-2xl [&>span]:text-white">
        <Avatar name={name} />
      </div>
      <div className="min-w-0">
        <h2 className="break-words">{name}</h2>
        <p className="text-slate-600">{email}</p>
        <p className="mt-2 flex items-center gap-2 text-sm"><CalendarDays size={16} />
          Tham gia ngày {new Date(createdAt).toLocaleDateString('vi-VN')}
        </p>
      </div>
    </div>
    <div className="grid items-start gap-5 md:grid-cols-[1.2fr_1fr]">
      <form key={name + ':' + goal} onSubmit={save} onChange={() => setSaved(false)}
        className="study-surface space-y-4">
        <h2>Thông tin cá nhân</h2>
        <NameField initial={name} />
        <label className="block text-sm font-semibold">Mục tiêu học tập
          <textarea name="goal" className="study-select mt-1.5 font-normal" defaultValue={goal}
            rows={3} maxLength={160} placeholder="Ví dụ, đạt JLPT N3 vào tháng 7" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {saved && <p role="status" className="text-sm text-emerald-800">Đã lưu hồ sơ.</p>}
        <button className="study-primary" disabled={!!busy}>
          <Save /> {busy === 'save' ? 'Đang lưu…' : 'Lưu thay đổi'}
        </button>
      </form>
      <section className="study-surface space-y-4">
        <h2 className="flex items-center gap-2"><Target size={21} className="text-emerald-700" />Việc học của bạn</h2>
        <StudyLevelPicker level={studyLevel(data)} />
        <p>Hôm nay · <strong>{minutes}/{goals.minutes} phút</strong></p>
        <p>Tuần này · <strong>{activeDays.length}/{goals.days} ngày học</strong></p>
        <Link href="/dashboard" className="study-back">Xem tiến độ <ArrowRight /></Link>
        <p className="border-t pt-4 text-sm text-slate-600">
          Tên và mục tiêu cá nhân theo bạn khi đăng nhập trên thiết bị khác. Cấp độ, bài làm, thẻ và lịch học chỉ lưu trong trình duyệt này.
        </p>
      </section>
    </div>
  </div>;
}
