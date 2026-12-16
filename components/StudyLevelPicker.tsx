'use client';

import { studyLevels, updateStudy, type StudyLevel } from '@/lib/study';

export function StudyLevelPicker({ level }: { level: StudyLevel }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm font-semibold text-slate-600">Cấp độ</span>
      <div role="group" aria-label="Cấp độ JLPT" className="level-switch">
        {studyLevels.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === level}
            onClick={() => {
              if (value !== level) updateStudy((data) => { data.level = value; });
            }}
          >
            {value}
          </button>
        ))}
      </div>
    </div>
  );
}
