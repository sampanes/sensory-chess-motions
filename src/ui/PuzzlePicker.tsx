import type { ReactNode } from 'react';
import { HomeIcon, StarIcon } from './art.tsx';
import { sfx, wakeAudio } from './sound.ts';

export function PuzzlePicker({ sky, hero, levels, done, onPlay, onHome }: {
  sky: string;
  hero: ReactNode;
  levels: readonly { id: string; label: string; picture: ReactNode }[];
  done: readonly string[];
  onPlay: (index: number) => void;
  onHome: () => void;
}) {
  const next = levels.findIndex((level) => !done.includes(level.id));
  return (
    <div className="screen world" style={{ background: sky }}>
      <div className="topbar">
        <button className="round-btn" onClick={() => { sfx.tap(); onHome(); }} aria-label="Home">
          <HomeIcon className="icon" />
        </button>
        <div className="world-hero">{hero}</div>
        <div className="round-btn-spacer" />
      </div>
      <div className="level-grid">
        {levels.map((level, i) => {
          const finished = done.includes(level.id);
          return (
            <button
              key={level.id}
              className={`level-tile ${i === next ? 'suggest' : ''}`}
              onClick={() => { wakeAudio(); sfx.tap(); onPlay(i); }}
              aria-label={`${level.label}${finished ? ', done' : ''}`}
            >
              {level.picture}
              {finished && <StarIcon className="tile-star" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
