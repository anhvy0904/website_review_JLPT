'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Moon, Pencil, Sun } from 'lucide-react';
import { useAccount } from './AccountProvider';
import { Frog, type Pose } from './Frog';
import { useCompanion } from './companionSettings';
import { studyLevel, studyPlan, type StudyData, type StudyLevel } from '@/lib/study';
import { StudyLevelPicker } from './StudyLevelPicker';

const reactions: [Pose, string][] = [
  ['cheer', 'やった！'], ['wink', 'いくよ！'], ['sing', 'ケロケロ♪'],
  ['love', '大好き！'], ['sleep', 'すやすや…'], ['think', 'えっ？'],
  ['read', '勉強しよう！'], ['wave', 'やっほー！'],
];

function LilyPad() {
  return (
    <svg className="lily-pad" aria-hidden viewBox="0 0 300 86" fill="none">
      <g stroke="#e6ffce" strokeWidth="2.5" strokeLinecap="round">
        <path d="M44 38C-17 52 19 75 114 77M197 77Q337 65 267 42M60 71L34 69M237 79L258 76" />
      </g>
      <path d="M37 41C29 57 65 72 156 71C252 70 287 50 255 36Z" fill="#236449" opacity=".53"/>
      <path d="M37 37C32 3 251 0 261 33Q269 49 218 58L183 45L200 62C126 75 33 59 37 37Z" fill="#73a945" stroke="#3e733d" strokeWidth="3"/>
      <path d="M38 36C32 4 251 0 261 32C264 44 251 46 218 53L173 43L197 57C139 67 45 56 38 36Z" fill="#a1ce56" stroke="#d7ee83" strokeWidth="3"/>
      <path d="M154 36L73 48M151 36L112 56M155 38L166 56M156 35L242 42M62 36L135 34" stroke="#83b343" strokeWidth="3"/>
      <ellipse cx="150" cy="35" rx="71" ry="15" fill="#4a7d37" opacity=".54"/>
      <path d="M59 41l10 2m135 5 7 2m19-15 12 1" stroke="#eefca4" strokeLinecap="round" strokeWidth="4"/>
    </svg>
  );
}

function PondFriend({ defaultPose, level, greeting }: { defaultPose: Pose; level?: StudyLevel; greeting?: string }) {
  const { settings } = useCompanion();
  const [reaction, setReaction] = useState<[Pose, string]>();
  const turn = useRef(0);
  const lastLevel = useRef(level);
  const [pose, speech] = reaction ?? [defaultPose, greeting];

  useEffect(() => {
    if (!level || lastLevel.current === level) return;
    lastLevel.current = level;
    setReaction(['wink', level + ' がんばろう！']);
  }, [level]);
  useEffect(() => {
    if (reaction) {
      const timer = window.setTimeout(() => setReaction(undefined), 3100);
      return () => window.clearTimeout(timer);
    }
    if (!settings.motion) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = window.setInterval(() => {
      if (!document.hidden && !reduced.matches) setReaction(reactions[Math.floor(Math.random() * reactions.length)]);
    }, 22000);
    return () => window.clearInterval(timer);
  }, [reaction, settings.motion]);

  return (
    <button className="pond-friend" type="button" title={`Chơi cùng ${settings.name}`}
      aria-label={`Chơi cùng ${settings.name}`} onClick={() => {
        const next = reactions[turn.current++ % reactions.length];
        setReaction(next[0] === pose ? reactions[turn.current++ % reactions.length] : next);
      }}>
      <LilyPad />
      <Frog key={pose} pose={pose} />
      {greeting && <span className="pond-speech" lang="ja" key={speech}>{speech}</span>}
    </button>
  );
}

export function PondHeader({ title, pose, children, level }: {
  title: string; pose: Pose; children?: ReactNode; level?: StudyLevel;
}) {
  return (
    <header className="pond pond-small">
      <div className="pond-copy">
        <h1>{title}</h1>
        {children}
      </div>
      <PondFriend defaultPose={pose} level={level} />
    </header>
  );
}

export default function PondGreeting({ data }: { data: StudyData }) {
  const { user } = useAccount();
  const { settings, customize } = useCompanion();
  const level = studyLevel(data);
  const { goals, count, minutes, streak } = studyPlan(data);
  const date = new Date();
  const hour = date.getHours();
  const night = hour >= 18 || hour < 5;
  const greeting = night ? 'こんばんは！' : hour < 11 ? 'おはよう！' : 'こんにちは！';
  const nickname = settings.nickname || user?.name;
  const achieved = count >= goals.items && minutes >= goals.minutes;
  const message = achieved ? 'Bạn đã đạt mục tiêu hôm nay rồi!' :
    user?.goal || (streak > 1 ? `Bạn đã học ${streak} ngày liên tiếp. Cùng giữ nhịp nhé!` :
      'Hôm nay mình cùng học tiếng Nhật nhé!');
  return (
    <header className="pond">
      <div className="pond-copy">
        <p className="pond-date">
          {night ? <Moon size={19} /> : <Sun size={21} />}
          {date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        <h1>Chào {nickname || 'bạn'}!</h1>
        <p className="pond-goal">{message}</p>
        <StudyLevelPicker level={level} />
        {level !== 'N3' && <p className="text-sm mt-2 font-bold">{level} chưa có bài riêng.</p>}
      </div>
      <PondFriend defaultPose={achieved ? 'cheer' : 'wave'} level={level} greeting={greeting} />
      <button type="button" className="pond-edit" onClick={customize} title="Tùy chỉnh bạn đồng hành"
        aria-label="Tùy chỉnh bạn đồng hành">
        <span>{settings.name}</span><Pencil size={14} />
      </button>
    </header>
  );
}
