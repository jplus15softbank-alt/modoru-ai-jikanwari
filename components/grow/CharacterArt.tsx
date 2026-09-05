import type { CharacterStage } from '@/lib/grow/leveling';

type Palette = {
  cape: string;
  capeShade: string;
  trim: string;
  hood: string;
  face: string;
};

const PALETTES: Record<CharacterStage, Palette> = {
  1: {
    cape: '#cfd9d2',
    capeShade: '#b6c4bb',
    trim: '#e3ded3',
    hood: '#a9bcb2',
    face: '#fbf6ee',
  },
  2: {
    cape: '#79b8a1',
    capeShade: '#5c9d87',
    trim: '#f0b8a6',
    hood: '#4f8f7a',
    face: '#fbf6ee',
  },
  3: {
    cape: '#4f8f9e',
    capeShade: '#3d7383',
    trim: '#f2c565',
    hood: '#33606e',
    face: '#fdf8f0',
  },
};

type Props = {
  stage: CharacterStage;
  className?: string;
  /** レベルアップ演出中は少し大きく弾ませる。 */
  celebrating?: boolean;
};

/**
 * 相棒キャラクター「モド」。3段階とも同じ骨格で、
 * 装いと持ち物だけが増えていくことで成長が伝わるようにしている。
 */
export function CharacterArt({ stage, className, celebrating = false }: Props) {
  const palette = PALETTES[stage];
  const scale = stage === 1 ? 0.9 : stage === 2 ? 0.97 : 1.03;

  return (
    <svg
      viewBox="0 0 200 220"
      className={className}
      aria-label={`相棒のすがた（第${stage}段階）`}
    >
      <title>{`相棒のすがた（第${stage}段階）`}</title>

      {stage === 3 && (
        <circle cx="100" cy="104" r="82" fill="#f2c565" opacity="0.14" />
      )}
      {stage >= 2 && (
        <circle cx="100" cy="106" r="68" fill="#79b8a1" opacity="0.12" />
      )}

      <ellipse cx="100" cy="198" rx="42" ry="8" fill="#1b272d" opacity="0.1" />

      <g
        className={
          celebrating ? 'grow-character grow-character-cheer' : 'grow-character'
        }
        transform={`translate(100 112) scale(${scale}) translate(-100 -112)`}
      >
        {/* マント */}
        <path
          d="M100 84 C74 84 60 110 57 152 C55 174 74 186 100 186 C126 186 145 174 143 152 C140 110 126 84 100 84 Z"
          fill={palette.cape}
        />
        <path
          d="M100 84 C87 84 78 110 76 152 C75 174 85 186 100 186 C100 152 100 118 100 84 Z"
          fill={palette.capeShade}
          opacity="0.35"
        />
        <path
          d="M60 160 C74 172 126 172 140 160 C142 172 128 186 100 186 C72 186 58 172 60 160 Z"
          fill={palette.trim}
          opacity="0.85"
        />

        {/* 腕 */}
        <ellipse cx="61" cy="140" rx="9" ry="14" fill={palette.capeShade} />
        <ellipse cx="139" cy="140" rx="9" ry="14" fill={palette.capeShade} />

        {/* 顔 */}
        <circle cx="100" cy="74" r="31" fill={palette.face} />
        <path
          d="M69 72 C69 50 82 38 100 38 C118 38 131 50 131 72 C122 62 112 58 100 58 C88 58 78 62 69 72 Z"
          fill={palette.hood}
        />
        <ellipse cx="89" cy="78" rx="4.2" ry="5.4" fill="#28353b" />
        <ellipse cx="111" cy="78" rx="4.2" ry="5.4" fill="#28353b" />
        <circle cx="90.4" cy="76.2" r="1.4" fill="#ffffff" />
        <circle cx="112.4" cy="76.2" r="1.4" fill="#ffffff" />
        <ellipse cx="79" cy="86" rx="5" ry="3" fill="#e96f57" opacity="0.28" />
        <ellipse cx="121" cy="86" rx="5" ry="3" fill="#e96f57" opacity="0.28" />
        <path
          d="M94 89 C97 92.5 103 92.5 106 89"
          stroke="#28353b"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />

        {/* 頭の芽（成長するほど育つ） */}
        <path
          d="M100 40 C100 32 100 28 100 24"
          stroke="#4f8f7a"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        />
        {stage === 1 && (
          <ellipse
            cx="105"
            cy="22"
            rx="7"
            ry="4.5"
            fill="#79b8a1"
            transform="rotate(-18 105 22)"
          />
        )}
        {stage >= 2 && (
          <>
            <ellipse
              cx="108"
              cy="20"
              rx="10"
              ry="6"
              fill="#79b8a1"
              transform="rotate(-20 108 20)"
            />
            <ellipse
              cx="91"
              cy="26"
              rx="8"
              ry="5"
              fill="#5c9d87"
              transform="rotate(18 91 26)"
            />
          </>
        )}
        {stage === 3 && <circle cx="100" cy="14" r="5.5" fill="#f2c565" />}

        {/* 首もと */}
        {stage >= 2 && (
          <path
            d="M78 98 C86 106 114 106 122 98 C122 108 112 114 100 114 C88 114 78 108 78 98 Z"
            fill="#e96f57"
            opacity="0.9"
          />
        )}

        {/* 胸のしるし */}
        {stage === 3 && (
          <path
            d="M100 126 L104.5 135 L114 136.5 L107 143 L108.7 152.5 L100 148 L91.3 152.5 L93 143 L86 136.5 L95.5 135 Z"
            fill="#f2c565"
          />
        )}
        {stage === 2 && (
          <circle cx="100" cy="138" r="6.5" fill={palette.trim} />
        )}
      </g>

      {/* 連れている光 */}
      {stage === 3 && (
        <>
          <circle
            cx="42"
            cy="76"
            r="6"
            fill="#f2c565"
            opacity="0.85"
            className="grow-orb"
          />
          <circle
            cx="160"
            cy="96"
            r="4.5"
            fill="#79b8a1"
            opacity="0.85"
            className="grow-orb grow-orb-delay"
          />
          <circle
            cx="150"
            cy="52"
            r="3.5"
            fill="#e96f57"
            opacity="0.7"
            className="grow-orb grow-orb-delay-2"
          />
        </>
      )}
      {stage === 2 && (
        <circle
          cx="46"
          cy="86"
          r="5"
          fill="#f2c565"
          opacity="0.8"
          className="grow-orb"
        />
      )}
    </svg>
  );
}
