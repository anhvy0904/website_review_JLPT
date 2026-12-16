'use client';

import { useCompanion, type Accessory } from './companionSettings';

export type Pose = 'smile' | 'wave' | 'cheer' | 'wink' | 'sleep' | 'sing' | 'think' | 'read' | 'listen' | 'love';

const skin = '#a6d967';
const ink = '#314627';

function Ornament({ kind }: { kind: Accessory }) {
  return (
    <g className="frog-sprout" strokeWidth="3.5">
      {kind === 'flower' ? (
        <g transform="translate(102 25)">
          <path fill="#ffadba" d="M-9-10C-9-26 10-27 10-10C25-15 30 3 15 6C25 19 7 28 0 15C-8 28-24 18-15 6C-31 1-23-16-9-10Z" />
          <circle r="7" fill="#ffdb62" />
        </g>
      ) : kind === 'orange' ? (
        <>
          <path fill="#ffb03d" d="M78 29C76 7 120 6 121 27Q122 43 101 43Q79 43 78 29Z" />
          <path fill="#649f4c" d="M100 15Q103 1 122 6Q115 20 100 15Z" />
          <path d="M86 26l4-4" stroke="#fff7b0" />
        </>
      ) : (
        <>
          <path d="M101 47Q104 31 95 22" fill="none" />
          <path fill="#77bd4a" d="M101 31Q81 37 73 12Q99 6 101 31Z" />
          <path fill="#95d84f" d="M101 32Q101 8 132 6Q130 31 101 32Z" />
          <path d="M101 31L90 23M102 31L115 19" strokeWidth="2.4" />
        </>
      )}
    </g>
  );
}

function Eyes({ pose }: { pose: Pose }) {
  return [61, 139].map((x, i) => (
    <g transform={`translate(${x} 65)`} key={x}>
      {pose === 'sleep' || pose === 'listen' ? (
        <path d="M-10 0Q-1 11 10 0" fill="none" />
      ) : pose === 'cheer' || pose === 'sing' || (pose === 'wink' && i === 1) ? (
        <path d="M-10 4Q0-11 10 4" fill="none" />
      ) : pose === 'love' ? (
        <path fill="#ff7583" strokeWidth="3" d="M0 12C-26-5-7-19 0-9C8-20 26-4 0 12Z" />
      ) : (
        <g className="frog-eye" stroke="none">
          <ellipse rx="9.7" ry="11.4" fill="#23351f" />
          <circle cx="-3" cy="-4" r="3" fill="#ffffef" />
        </g>
      )}
    </g>
  ));
}

function Mouth({ pose }: { pose: Pose }) {
  if (pose === 'sing') return <>
    <path fill="#633730" d="M65 95C63 62 136 64 135 96C134 118 123 133 100 132Q67 131 65 95Z" />
    <path stroke="none" fill="#ff9290" d="M73 114Q99 96 127 115Q119 130 100 130Q82 130 73 114Z" />
  </>;
  if (pose === 'sleep' || pose === 'think') return <ellipse cx="100" cy="88" rx="6" ry="5" fill="#864337" />;
  if (pose === 'wave' || pose === 'cheer' || pose === 'love') return <>
    <path fill="#7d4133" d="M82 81Q100 86 118 81Q117 104 100 104Q83 104 82 81Z" />
    <path d="M87 95Q100 88 113 95Q109 102 100 102Q91 102 87 95Z" fill="#ff9290" stroke="none" />
  </>;
  return <path fill="none" d="M85 83Q87 95 100 86Q113 95 115 83" />;
}

// The silhouette, face landmarks, palette and ornaments are shared by every pose.
export function Frog({ pose = 'smile', accessory, className = '' }: {
  pose?: Pose; accessory?: Accessory; className?: string;
}) {
  const { settings } = useCompanion();
  const handsUp = pose === 'cheer' || pose === 'sing';
  return (
    <svg aria-hidden="true" viewBox="0 0 200 180" className={`frog frog-${pose} ${className}`}
      stroke={ink} fill={skin} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      <g className="frog-body">
        <path d="M35 84C27 39 68 21 84 48Q99 44 116 48C136 20 175 41 166 84C191 112 183 145 161 155C140 166 60 167 38 155C12 140 15 108 35 84Z" />
        <path fill="#82be55" stroke="none" d="M23 119C39 162 148 156 170 111Q176 99 162 85Q168 63 160 50Q171 61 163 85C190 116 176 147 155 155C122 165 62 164 40 154Q23 145 23 119Z" />
        <path fill="#f8f8c4" stroke="none" d="M52 154C56 97 143 98 148 154Q102 166 52 154Z" />
        <g fill="#76b64b" stroke="none">
          <circle cx="38" cy="111" r="5"/><circle cx="46" cy="103" r="3"/>
          <circle cx="162" cy="111" r="5"/><circle cx="153" cy="104" r="3"/>
        </g>
        <path d="M44 152C36 163 46 170 58 168Q70 167 73 158M155 152C164 163 154 170 142 168Q130 167 127 158" />
        <path stroke="#dbf69e" strokeWidth="5" fill="none" d="M44 58Q47 50 55 48M128 49Q135 44 143 47" />
        {pose === 'listen' && (
          <g strokeWidth="4">
            <path fill="none" d="M27 90C22-5 178-5 173 90" strokeWidth="13" />
            <path fill="none" d="M27 90C22-5 178-5 173 90" stroke="#ffc764" strokeWidth="6" />
            {[14, 162].map(x => <rect key={x} x={x} y="72" width="24" height="43" rx="11" fill="#ffbb54" />)}
          </g>
        )}
        <Ornament kind={accessory ?? settings.accessory} />
        <Eyes pose={pose} />
        <g fill="#ffad91" stroke="none">
          <ellipse cx="48" cy="87" rx="11" ry="6.5"/><ellipse cx="152" cy="87" rx="11" ry="6.5"/>
        </g>
        <Mouth pose={pose} />
        {pose === 'read' && (
          <g strokeWidth="3.5">
            <path d="M49 110Q80 108 100 122Q127 108 151 110L145 157Q124 155 100 166Q76 155 55 157Z" fill="#ffd479"/>
            <path d="M55 104Q82 105 100 117Q123 104 145 104L139 150Q117 151 100 160Q80 151 61 150Z" fill="#fffde7"/>
            <path d="M100 117V160M69 119L88 124M69 130L87 135M114 127L133 120M114 138L132 132" fill="none" strokeWidth="2.5" />
          </g>
        )}
        {pose === 'wave' || handsUp || pose === 'wink' ? (
          <path className="frog-wave" d="M41 109C20 110 20 87 9 94C-4 103 14 135 39 135" />
        ) : (
          <path d={pose === 'think' ? 'M44 113Q61 86 78 97Q94 112 56 129' : 'M45 115C78 116 79 143 59 140Q46 138 40 129'} />
        )}
        {handsUp ? <path d="M159 109C181 110 180 87 191 94C204 103 186 135 161 135" />
          : <path d="M155 115C122 116 121 143 141 140Q154 138 160 129" />}
      </g>
      {pose === 'wave' && <path className="frog-accent" d="M9 78l-4-7M20 76l2-9" fill="none" strokeWidth="3.5" />}
      {pose === 'sleep' && <path className="frog-accent" strokeWidth="3" fill="none" d="M163 43h10l-10 10h10M174 22h16l-16 15h16" />}
      {pose === 'think' && <path className="frog-accent" d="M169 33q1-10 11-8c12 3 5 14-3 15v6m0 8v1" fill="none" />}
      {(pose === 'sing' || pose === 'listen') && (
        <g className="frog-accent" strokeWidth="3" fill="#f9bb4e">
          <path d="M169 52V30l19-5v19M169 52a6 5-15 1 1-12 2a6 5-15 1 1 12-2M188 44a6 5-15 1 1-12 2a6 5-15 1 1 12-2" />
          <path d="M24 43V22l9 5M24 43a6 5-15 1 1-12 1a6 5-15 1 1 12-1"/>
        </g>
      )}
      {(pose === 'cheer' || pose === 'wink') && (
        <path className="frog-accent" fill="#ffcc4f" strokeWidth="2.6" d="M174 15Q174 31 187 32Q175 35 174 49Q170 34 161 33Q172 31 174 15ZM23 42Q23 55 33 56Q24 57 23 69Q20 57 12 56Q22 53 23 42Z" />
      )}
    </svg>
  );
}
