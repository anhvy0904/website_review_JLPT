'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen, ChartNoAxesCombined, ChevronRight, CircleHelp, ClipboardList,
  House, Layers3, LogIn, Menu, PanelLeftClose, PanelLeftOpen, RotateCcw, Sprout, UserPlus, X,
} from 'lucide-react';
import { useAccount } from './AccountProvider';
import { useCompanion } from './companionSettings';
import { Frog } from './Frog';

const links = [
  { href: '/', label: 'Trang chủ', icon: House },
  { href: '/learn', label: 'Học bài', icon: BookOpen },
  { href: '/flashcards', label: 'Flashcard', icon: Layers3 },
  { href: '/exams', label: 'Luyện đề', icon: ClipboardList },
  { href: '/review', label: 'Ôn tập', icon: RotateCcw },
  { href: '/dashboard', label: 'Tiến độ', icon: ChartNoAxesCombined },
];
const preference = 'jlpt:sidebar-collapsed';

export function Avatar({ name }: { name: string }) {
  return <span className="learner-avatar" aria-hidden>{Array.from(name)[0]?.toUpperCase()}</span>;
}

export function Navbar({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { user } = useAccount();
  const { customize } = useCompanion();
  const drawer = useRef<HTMLDialogElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try { setCollapsed(localStorage.getItem(preference) === '1'); } catch {}
    const desktop = window.matchMedia('(min-width: 1024px)');
    const resize = () => { if (desktop.matches) drawer.current?.close(); };
    desktop.addEventListener('change', resize);
    return () => desktop.removeEventListener('change', resize);
  }, []);
  useEffect(() => { drawer.current?.close(); }, [path]);

  function toggle() {
    setCollapsed(!collapsed);
    try { localStorage.setItem(preference, collapsed ? '0' : '1'); } catch {}
  }
  function active(href: string) {
    return path === href || (href !== '/' && path.startsWith(href + '/')) ||
      (href === '/exams' && /^\/(practice|results)\//.test(path));
  }
  function item({ href, label, icon: Icon }: typeof links[number]) {
    return (
      <Link href={href} key={href} aria-label={label} title={label}
        className="sidebar-item" aria-current={active(href) ? 'page' : undefined}
        onClick={() => drawer.current?.close()}>
        <Icon size={20} aria-hidden />
        <span>{label}</span>
      </Link>
    );
  }
  function sidebar(mobile: boolean) {
    const caption = collapsed ? 'Mở rộng thanh bên' : 'Thu gọn';
    const CollapseIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
    return <>
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="Học cùng VuyAnh" className="sidebar-brand" onClick={() => drawer.current?.close()}>
          <Frog className="brand-frog" />
          <span>Học cùng VuyAnh<small>JLPT · N3 · N2 · N1</small></span>
        </Link>
        {mobile && <button aria-label="Đóng menu" className="p-2" onClick={() => drawer.current?.close()}><X /></button>}
      </div>
      <nav aria-label="Điều hướng chính" className="my-6 space-y-1">
        {links.map(item)}
      </nav>
      <div className="mt-auto space-y-1">
        <button type="button" className="sidebar-item" title="Bạn đồng hành" aria-label="Bạn đồng hành"
          onClick={() => { drawer.current?.close(); customize(); }}>
          <Sprout size={20} aria-hidden /><span>Bạn đồng hành</span>
        </button>
        {item({ href: '/guide', label: 'Hướng dẫn', icon: CircleHelp })}
        {!mobile && <button className="sidebar-item" onClick={toggle} title={caption} aria-label={caption}>
          <CollapseIcon size={20} aria-hidden /><span>{caption}</span>
        </button>}
        <div className="sidebar-account">
          {user ? (
            <Link className="sidebar-item" href="/profile" aria-label="Hồ sơ của tôi" title="Hồ sơ của tôi"
              onClick={() => drawer.current?.close()} aria-current={active('/profile') ? 'page' : undefined}>
              <Avatar name={user.name} />
              <span className="min-w-0 flex-1"><strong className="block truncate">{user.name}</strong>
                <small className="block font-normal">Hồ sơ của tôi</small></span>
              <ChevronRight size={16} aria-hidden />
            </Link>
          ) : <>
            {item({ href: '/login', label: 'Đăng nhập', icon: LogIn })}
            {item({ href: '/register', label: 'Đăng ký', icon: UserPlus })}
          </>}
        </div>
      </div>
    </>;
  }
  return (
    <div className={collapsed ? 'app-frame compact' : 'app-frame'}>
      <aside className="sidebar hidden lg:flex">{sidebar(false)}</aside>
      <header className="flex items-center gap-2 border-b bg-white p-2 lg:hidden">
        <button className="p-2.5" aria-label="Mở menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
          <Menu size={22} />
        </button>
        <Link href="/" className="flex items-center gap-1 font-extrabold text-emerald-900">
          <Frog className="w-8" />Học cùng VuyAnh
        </Link>
        <Link href={user ? '/profile' : '/login'} className="ml-auto px-2 py-1 text-sm font-semibold text-emerald-800"
          aria-label={user ? 'Hồ sơ của tôi' : 'Đăng nhập'}>
          {user ? <Avatar name={user.name} /> : 'Đăng nhập'}
        </Link>
      </header>
      <dialog ref={drawer} aria-label="Menu học tập" className="sidebar-drawer"
        onClick={e => { if (e.target === e.currentTarget) drawer.current?.close(); }}>
        <div className="sidebar flex">{sidebar(true)}</div>
      </dialog>
      {children}
    </div>
  );
}
