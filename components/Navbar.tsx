'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, BookOpen, ClipboardList, RotateCcw, ChartNoAxesCombined } from 'lucide-react';
const links = [
  { href: '/', label: 'Trang chủ', icon: Home },
  { href: '/learn', label: 'Học bài', icon: BookOpen },
  { href: '/exams', label: 'Luyện đề', icon: ClipboardList },
  { href: '/review', label: 'Ôn tập', icon: RotateCcw },
  { href: '/dashboard', label: 'Tiến độ', icon: ChartNoAxesCombined },
];
export function Navbar() {
  const path = usePathname();
  const active = (href: string) =>
    href === '/'
      ? path === '/'
      : href === '/review'
        ? path.startsWith('/review') || path.startsWith('/flashcards')
        : href === '/exams'
          ? ['/exams', '/practice', '/results'].some((prefix) => path.startsWith(prefix))
          : path.startsWith(href);
  function items(mobile = false) {
    return links.map((link) => (
      <Link
        key={link.href}
        href={link.href}
        aria-current={active(link.href) ? 'page' : undefined}
        className={`${mobile ? 'flex-1 flex-col gap-1 px-1 text-xs' : 'gap-2 px-4 text-sm'} flex whitespace-nowrap min-h-12 items-center justify-center rounded-xl py-2 font-semibold ${active(link.href) ? 'bg-emerald-50 text-emerald-900' : 'text-slate-600 hover:bg-slate-50'}`}
      >
        <link.icon className="h-5 w-5" aria-hidden="true" />
        {link.label}
      </Link>
    ));
  }
  return (
    <>
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1 lg:py-3">
          <Link href="/" className="flex items-center gap-2 font-bold text-emerald-900">
            <img src="/images/mascot-frog.jpg" width={36} height={36} alt="" className="rounded-xl" />
            Học cùng VuyAnh
          </Link>
          <nav aria-label="Điều hướng chính" className="hidden lg:flex gap-1">
            {items()}
          </nav>
          <Link href="/guide" className="lg:hidden text-sm text-slate-600 p-3">
            Hướng dẫn
          </Link>
        </div>
      </header>
      <nav
        aria-label="Điều hướng trên điện thoại"
        className="mobile-nav fixed bottom-0 inset-x-0 z-40 flex border-t bg-white/95 px-2 pt-1 lg:hidden"
      >
        {items(true)}
      </nav>
    </>
  );
}
