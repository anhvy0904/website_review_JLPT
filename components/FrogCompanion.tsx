'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Frog } from './Frog';
import { accessories, CompanionContext, companionKey, readCompanion, type Accessory } from './companionSettings';
import { learnerStorage } from '@/lib/learnerStorage';
import { useAccount } from './AccountProvider';

export default function FrogCompanion({ children }: { children: ReactNode }) {
  // AccountProvider has already selected the learner before this component mounts.
  const { user } = useAccount();
  const [settings, setSettings] = useState(readCompanion);
  const [draft, setDraft] = useState(settings);
  const [error, setError] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const refresh = (e: StorageEvent) => {
      if (!e.key || e.key.endsWith(companionKey)) setSettings(readCompanion());
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);
  function customize() {
    setDraft(settings);
    setError(false);
    modal.current?.showModal();
  }

  return (
    <CompanionContext.Provider value={{ settings, customize }}>
      <div className="companion-root" data-motion={settings.motion}>
        {children}
        <dialog ref={modal} className="companion-dialog" aria-labelledby="companion-heading"
          onClick={e => { if (e.target === e.currentTarget) modal.current?.close(); }}>
          <form className="space-y-4 p-6" onSubmit={e => {
            e.preventDefault();
            const updated = { ...draft, name: draft.name.trim(), nickname: draft.nickname.trim() };
            try {
              learnerStorage.setItem(companionKey, JSON.stringify(updated));
              setSettings(updated);
              modal.current?.close();
            } catch { setError(true); }
          }}>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold" id="companion-heading">Bạn đồng hành</h2>
              <button type="button" className="p-2" aria-label="Đóng" onClick={() => modal.current?.close()}><X size={20}/></button>
            </div>
            <label className="block text-sm font-bold">Ếch gọi bạn là gì?
              <input className="study-select mt-1 font-medium" placeholder={user?.name || 'Biệt danh của bạn'}
                maxLength={24} value={draft.nickname} onChange={e => setDraft({ ...draft, nickname: e.target.value })} />
            </label>
            <label className="block text-sm font-bold">Tên của ếch
              <input className="study-select mt-1 font-medium" required maxLength={18} value={draft.name}
                onChange={e => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <fieldset>
              <legend className="text-sm font-bold mb-2">Phụ kiện</legend>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(accessories) as Accessory[]).map(key => (
                  <button type="button" key={key} className="ornament-choice" aria-pressed={key === draft.accessory}
                    onClick={() => setDraft({ ...draft, accessory: key })}>
                    <Frog accessory={key} pose={key === draft.accessory ? 'wink' : 'smile'} />
                    {accessories[key]}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="flex gap-2 items-center text-sm font-bold">
              <input type="checkbox" className="accent-green-700 w-4 h-4" checked={draft.motion}
                onChange={e => setDraft({ ...draft, motion: e.target.checked })} />
              Cho phép ếch chuyển động
            </label>
            {error && <p role="alert" className="text-red-800">Trình duyệt không lưu được tùy chọn này.</p>}
            <button className="study-primary w-full" disabled={!draft.name.trim()}>Lưu trên trình duyệt này</button>
          </form>
        </dialog>
      </div>
    </CompanionContext.Provider>
  );
}
