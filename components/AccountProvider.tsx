'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Profile } from '@/lib/accounts';
import { selectLearner } from '@/lib/learnerStorage';

type Account = { user: Profile | null; available: boolean };
const AccountContext = createContext<Account & { update: (user: Profile) => void }>({
  user: null, available: false, update: () => {},
});
export const useAccount = () => useContext(AccountContext);

const changeKey = 'jlpt:identity-changed';
export async function accountAction(body: object): Promise<Profile | null> {
  const response = await fetch('/api/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-JLPT-Client': 'web' },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = await response?.json().catch(() => null);
  if (!response?.ok || !data) throw new Error(data?.error || 'Không kết nối được máy chủ. Hãy thử lại.');
  return data.user;
}

export function changeAccount(href: string) {
  try { localStorage.setItem(changeKey, String(Date.now())); } catch { /* Recheck on focus. */ }
  window.location.replace(href);
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let identity: string | undefined;
    let initial = true;
    async function check() {
      try {
        const res = await fetch('/api/account', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
        if (!res.ok) throw new Error();
        const data: Account = await res.json();
        if (!active) return;
        if (initial) {
          initial = false;
          identity = data.user?.id;
          selectLearner(identity);
          setAccount(data);
        } else if (data.user?.id !== identity) {
          window.location.reload();
        }
      } catch {
        if (active && initial) setFailed(true);
      }
    }
    function changed(event: StorageEvent) {
      if (event.key === changeKey) window.location.reload();
    }
    function refresh() {
      if (!initial && !document.hidden) void check();
    }
    void check();
    window.addEventListener('storage', changed);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 5 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('storage', changed);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  // Do not mount any study effect until the server has selected the identity.
  if (!account) return (
    <div className="m-auto p-6 text-center text-emerald-900" role="status">
      <img src="/images/mascot-frog.jpg" width="58" height="58" className="mx-auto mb-4 rounded-2xl" alt="" />
      {failed ? <>
        <p className="mb-4">Chưa xác định được phiên đăng nhập. Hãy kiểm tra kết nối.</p>
        <button className="study-primary" onClick={() => window.location.reload()}>Thử lại</button>
      </> : 'Đang mở góc học tập…'}
    </div>
  );
  return (
    <AccountContext.Provider value={{ ...account, update: user => setAccount({ ...account, user }) }}>
      {children}
    </AccountContext.Provider>
  );
}
