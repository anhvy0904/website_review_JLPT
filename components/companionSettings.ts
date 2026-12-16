'use client';

import { createContext, useContext } from 'react';
import { learnerStorage } from '@/lib/learnerStorage';

export const accessories = { sprout: 'Mầm non', flower: 'Hoa đào', orange: 'Quả quýt' };
export type Accessory = keyof typeof accessories;
export type CompanionSettings = {
  name: string;
  nickname: string;
  accessory: Accessory;
  motion: boolean;
};
export const defaults: CompanionSettings = { name: 'Ếch Sen', nickname: '', accessory: 'sprout', motion: true };
export const companionKey = 'jlpt:companion:v1';

export function readCompanion(): CompanionSettings {
  try {
    const saved = JSON.parse(learnerStorage.getItem(companionKey) || 'null');
    if (!saved) return defaults;
    return {
      name: typeof saved.name === 'string' && saved.name.trim() ? saved.name.trim().slice(0, 18) : defaults.name,
      nickname: typeof saved.nickname === 'string' ? saved.nickname.trim().slice(0, 24) : '',
      accessory: saved.accessory === 'flower' || saved.accessory === 'orange' ? saved.accessory : 'sprout',
      motion: saved.motion !== false,
    };
  } catch {
    return defaults;
  }
}

export const CompanionContext = createContext<{ settings: CompanionSettings; customize: () => void }>({
  settings: defaults, customize: () => {},
});
export const useCompanion = () => useContext(CompanionContext);
