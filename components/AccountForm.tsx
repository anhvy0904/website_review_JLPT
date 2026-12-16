'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Frog } from './Frog';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { accountAction, changeAccount, useAccount } from './AccountProvider';

export function NameField({ initial }: { initial?: string }) {
  return <label className="block text-sm font-semibold">
    Tên hiển thị
    <input className="study-select mt-1.5 font-normal" name="name" autoComplete="nickname"
      defaultValue={initial} placeholder="Ví dụ, Minh Anh" maxLength={60} required />
  </label>;
}

export default function AccountForm({ register = false }: { register?: boolean }) {
  const { user, available } = useAccount();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (user) router.replace('/profile'); }, [router, user]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const email = String(values.get('email')).trim();
    const password = String(values.get('password'));
    const name = String(values.get('name') || '').trim();
    if (register && !name) return setError('Hãy nhập tên hiển thị.');
    if (password.trim().length < 10) return setError('Mật khẩu cần ít nhất 10 ký tự, bỏ qua khoảng trắng ở hai đầu.');
    if (register && password !== values.get('confirm')) return setError('Hai mật khẩu chưa khớp.');
    setError('');
    setBusy(true);
    try {
      await accountAction(register ? { action: 'register', email, password, name } : { action: 'login', email, password });
      changeAccount('/profile');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  if (user) return null;
  const caption = register ? 'Tạo tài khoản' : 'Đăng nhập';
  return <div className="study-page">
    <section className="study-surface mx-auto max-w-md shadow-sm sm:mt-8">
      <div className="mb-6">
        <Frog className="w-20 float-right" pose={register ? 'wave' : 'smile'} />
        <p className="eyebrow mb-2">Học cùng VuyAnh</p>
        <h1>{caption}</h1>
        <p className="mt-2 text-sm text-slate-600">{register
          ? 'Tạo hồ sơ riêng bằng email và mật khẩu của bạn.'
          : 'Mở hồ sơ và tiếp tục buổi học của bạn.'}</p>
      </div>
      <form className="space-y-4" onSubmit={submit}>
        {register && <NameField />}
        <label className="block text-sm font-semibold">Email
          <input className="study-select mt-1.5 font-normal" name="email" type="email" autoComplete="email"
            placeholder="ban@example.com" required maxLength={254} />
        </label>
        <div className="relative">
          <label className="block text-sm font-semibold">Mật khẩu
            <input className="study-select mt-1.5 pr-12 font-normal" name="password"
              type={visible ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'}
              placeholder="Ít nhất 10 ký tự" minLength={10} maxLength={128} required />
          </label>
          <button type="button" className="absolute bottom-0 right-0 grid w-12 place-items-center text-slate-500"
            aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        {register && <label className="block text-sm font-semibold">Xác nhận mật khẩu
          <input className="study-select mt-1.5 font-normal" type={visible ? 'text' : 'password'}
            name="confirm" autoComplete="new-password" minLength={10} maxLength={128} required />
        </label>}
        {!available && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Máy chủ chưa kết nối với Turso. Bạn có thể <Link href="/" className="underline">học ở chế độ khách</Link>.
        </p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button disabled={busy || !available} className="study-primary w-full disabled:opacity-60">
          {busy ? 'Đang xử lý…' : caption} <ArrowRight />
        </button>
      </form>
      <p className="mt-3 text-center text-sm">
        {register ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
        <Link className="study-back" href={register ? '/login' : '/register'}>{register ? 'Đăng nhập' : 'Đăng ký'}</Link>
      </p>
      <p className="mt-2 border-t pt-4 text-xs leading-relaxed text-slate-600">
        Hồ sơ được lưu trên máy chủ. Tiến độ học lưu riêng theo tài khoản trong trình duyệt này. Bài đã học ở chế độ khách vẫn ở chế độ khách.
      </p>
    </section>
  </div>;
}
