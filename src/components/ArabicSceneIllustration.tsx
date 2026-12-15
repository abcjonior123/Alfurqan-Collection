import type { SceneThemeId } from '../data/interactiveCoursesData';

export const STAGE_ILLUSTRATION_IMAGES: Record<number, string> = {
  1: '/src/assets/images/arabic_stage1_greetings_1796404045907.jpg',
  2: '/src/assets/images/arabic_stage2_market_1796404047106.jpg',
  3: '/src/assets/images/arabic_stage3_travel_1796404047153.jpg',
  4: '/src/assets/images/arabic_stage4_study_work_1796404047719.jpg',
  5: '/src/assets/images/arabic_stage5_mastery_1796404047716.jpg',
};

export const DIALOGUE_SCENE_IMAGE =
  '/src/assets/images/arabic_conversation_scene_1796404047200.jpg';

const THEME_PALETTES: Record<
  SceneThemeId,
  {
    bgFrom: string;
    bgTo: string;
    badgeBg: string;
    accent: string;
    label: string;
  }
> = {
  greetings: {
    bgFrom: '#FFF4D9',
    bgTo: '#E8F5EE',
    badgeBg: '#0B3B2E',
    accent: '#C28E2B',
    label: 'Welcome & Hospitality',
  },
  numbers: {
    bgFrom: '#E0F2FE',
    bgTo: '#FEF3C7',
    badgeBg: '#0369A1',
    accent: '#D97706',
    label: 'Numbers & Counting',
  },
  family: {
    bgFrom: '#FCE7F3',
    bgTo: '#FFFBEB',
    badgeBg: '#9D174D',
    accent: '#D97706',
    label: 'Family & Home',
  },
  time: {
    bgFrom: '#EDE9FE',
    bgTo: '#E0F2FE',
    badgeBg: '#5B21B6',
    accent: '#0284C7',
    label: 'Days & Time',
  },
  colors: {
    bgFrom: '#FEF3C7',
    bgTo: '#D1FAE5',
    badgeBg: '#B45309',
    accent: '#059669',
    label: 'Colors & Objects',
  },
  coffee: {
    bgFrom: '#FEF3C7',
    bgTo: '#FFEDD5',
    badgeBg: '#78350F',
    accent: '#C28E2B',
    label: 'Arabic Coffee & Tea',
  },
  food: {
    bgFrom: '#FFEDD5',
    bgTo: '#DCFCE7',
    badgeBg: '#9A3412',
    accent: '#15803D',
    label: 'Dining & Meals',
  },
  market: {
    bgFrom: '#DCFCE7',
    bgTo: '#FEF9C3',
    badgeBg: '#166534',
    accent: '#CA8A04',
    label: 'Souk & Shopping',
  },
  clothes: {
    bgFrom: '#E0E7FF',
    bgTo: '#FCE7F3',
    badgeBg: '#3730A3',
    accent: '#BE185D',
    label: 'Clothing & Style',
  },
  travel: {
    bgFrom: '#DBEAFE',
    bgTo: '#CCFBF1',
    badgeBg: '#1E40AF',
    accent: '#0D9488',
    label: 'City & Travel',
  },
  airport: {
    bgFrom: '#E0F2FE',
    bgTo: '#F3E8FF',
    badgeBg: '#075985',
    accent: '#7C3AED',
    label: 'Airport & Flights',
  },
  masjid: {
    bgFrom: '#D1FAE5',
    bgTo: '#FEF3C7',
    badgeBg: '#065F46',
    accent: '#C28E2B',
    label: 'Masjid & Prayer',
  },
  weather: {
    bgFrom: '#E0F2FE',
    bgTo: '#FEF9C3',
    badgeBg: '#0284C7',
    accent: '#EAB308',
    label: 'Weather & Nature',
  },
  health: {
    bgFrom: '#FFE4E6',
    bgTo: '#ECFDF5',
    badgeBg: '#BE123C',
    accent: '#059669',
    label: 'Health & Clinic',
  },
  office: {
    bgFrom: '#E0E7FF',
    bgTo: '#ECFDF5',
    badgeBg: '#1E3A8A',
    accent: '#0B3B2E',
    label: 'Work & Study',
  },
  phone: {
    bgFrom: '#F3E8FF',
    bgTo: '#E0F2FE',
    badgeBg: '#6B21A8',
    accent: '#0284C7',
    label: 'Calls & Tech',
  },
  celebration: {
    bgFrom: '#FEF3C7',
    bgTo: '#FCE7F3',
    badgeBg: '#92400E',
    accent: '#C28E2B',
    label: 'Events & Culture',
  },
  mastery: {
    bgFrom: '#0B3B2E',
    bgTo: '#14533F',
    badgeBg: '#C28E2B',
    accent: '#F5D68E',
    label: 'Fluency Mastery',
  },
};

interface ArabicSceneIllustrationProps {
  theme?: SceneThemeId;
  stageNumber?: number;
  title?: string;
  compact?: boolean;
  className?: string;
}

export default function ArabicSceneIllustration({
  theme = 'greetings',
  stageNumber,
  compact = false,
  className = '',
}: ArabicSceneIllustrationProps) {
  const palette = THEME_PALETTES[theme] || THEME_PALETTES.greetings;
  const isDarkTheme = theme === 'mastery';

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-[#C28E2B]/25 shadow-xs flex items-center justify-center ${
        className ? className : compact ? 'h-32 px-4' : 'h-52 sm:h-60 lg:h-[300px] px-6'
      }`}
      style={{
        background: `linear-gradient(135deg, ${palette.bgFrom} 0%, ${palette.bgTo} 100%)`,
      }}
    >
      {/* Decorative Islamic Geometric Arch Frame */}
      <svg
        viewBox="0 0 320 140"
        className="w-full h-full max-w-[300px]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`glow-${theme}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={palette.accent} stopOpacity="0.28" />
            <stop offset="100%" stopColor={palette.accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="160" cy="70" r="62" fill={`url(#glow-${theme})`} />

        {/* Subtle geometric eight-point star background */}
        <g opacity="0.18" fill={palette.badgeBg}>
          <rect
            x="120"
            y="30"
            width="80"
            height="80"
            rx="12"
            transform="rotate(0 160 70)"
          />
          <rect
            x="120"
            y="30"
            width="80"
            height="80"
            rx="12"
            transform="rotate(45 160 70)"
          />
        </g>

        {/* Theme-Specific Illustrated Centerpiece */}
        {(theme === 'coffee' || theme === 'greetings') && (
          <g>
            {/* Arabian Arch + Brass Dallah Coffee Pot + Dates */}
            <path
              d="M95 125 V62 C95 30 160 16 160 16 C160 16 225 30 225 62 V125 Z"
              fill="none"
              stroke={palette.accent}
              strokeWidth="3"
              opacity="0.5"
            />
            <path
              d="M142 54 C142 46 168 46 168 54 L174 96 C174 106 136 106 136 96 Z"
              fill={palette.accent}
            />
            <path
              d="M155 42 L160 32 L165 42 Z"
              fill={palette.badgeBg}
            />
            <path
              d="M138 66 C120 62 118 82 136 86"
              fill="none"
              stroke={palette.badgeBg}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M170 64 C188 54 192 50 198 44"
              fill="none"
              stroke={palette.accent}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="195" cy="96" r="10" fill={palette.badgeBg} />
            <circle cx="212" cy="98" r="8" fill="#B45309" />
          </g>
        )}

        {(theme === 'food' || theme === 'market') && (
          <g>
            {/* Market Canopy + Fruit Basket + Tea Glass */}
            <path
              d="M70 34 Q100 50 130 34 Q160 50 190 34 Q220 50 250 34 L245 20 H75 Z"
              fill={palette.badgeBg}
            />
            <ellipse cx="145" cy="96" rx="44" ry="20" fill={palette.accent} />
            <circle cx="128" cy="82" r="14" fill="#DC2626" />
            <circle cx="152" cy="78" r="15" fill="#F59E0B" />
            <circle cx="170" cy="84" r="12" fill="#16A34A" />
            <rect x="206" y="72" width="26" height="36" rx="5" fill="#059669" opacity="0.85" />
            <path
              d="M214 66 Q218 58 223 64"
              stroke={palette.badgeBg}
              strokeWidth="2.5"
              fill="none"
            />
          </g>
        )}

        {(theme === 'travel' || theme === 'airport') && (
          <g>
            {/* Airplane + Palm Silhouette + Compass */}
            <path
              d="M75 88 L225 46 L238 56 L160 88 L175 112 L158 116 L138 94 L100 104 L88 115 L78 112 L88 97 Z"
              fill={palette.badgeBg}
            />
            <circle cx="236" cy="94" r="24" fill="#FFFFFF" stroke={palette.accent} strokeWidth="3.5" />
            <polygon points="236,76 242,94 236,112 230,94" fill="#DC2626" />
            <circle cx="236" cy="94" r="3" fill={palette.badgeBg} />
          </g>
        )}

        {(theme === 'masjid' || theme === 'celebration' || theme === 'mastery') && (
          <g>
            {/* Golden Crescent Dome + Lanterns */}
            <path
              d="M115 116 V76 C115 48 160 30 160 30 C160 30 205 48 205 76 V116 Z"
              fill={isDarkTheme ? '#1D5E4A' : palette.badgeBg}
            />
            <circle cx="160" cy="18" r="7" fill={palette.accent} />
            <path
              d="M126 116 V86 C126 70 160 56 160 56 C160 56 194 70 194 86 V116 Z"
              fill={palette.accent}
              opacity="0.9"
            />
            {/* Hanging Lanterns */}
            <line x1="88" y1="16" x2="88" y2="50" stroke={palette.accent} strokeWidth="2.5" />
            <polygon points="80,50 96,50 100,66 88,76 76,66" fill="#F59E0B" />
            <line x1="232" y1="16" x2="232" y2="50" stroke={palette.accent} strokeWidth="2.5" />
            <polygon points="224,50 240,50 244,66 232,76 220,66" fill="#F59E0B" />
          </g>
        )}

        {(theme === 'numbers' || theme === 'time' || theme === 'colors') && (
          <g>
            {/* Geometric Colorful Cards + Sun Clock */}
            <rect x="86" y="42" width="46" height="58" rx="10" fill={palette.badgeBg} />
            <text x="109" y="79" textAnchor="middle" fill="#FFFFFF" fontSize="26" fontWeight="bold">
              ١٢٣
            </text>
            <circle cx="195" cy="70" r="34" fill="#FFFFFF" stroke={palette.accent} strokeWidth="4" />
            <line x1="195" y1="70" x2="195" y2="48" stroke={palette.badgeBg} strokeWidth="3.5" strokeLinecap="round" />
            <line x1="195" y1="70" x2="213" y2="76" stroke={palette.accent} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="195" cy="70" r="4" fill={palette.badgeBg} />
          </g>
        )}

        {(theme === 'family' || theme === 'clothes' || theme === 'weather') && (
          <g>
            {/* Warm Home Roof + Sun + Trees */}
            <polygon points="160,26 105,66 215,66" fill={palette.badgeBg} />
            <rect x="118" y="66" width="84" height="50" rx="8" fill="#FFFFFF" stroke={palette.accent} strokeWidth="3" />
            <rect x="148" y="82" width="24" height="34" rx="12" fill={palette.accent} />
            <circle cx="72" cy="44" r="16" fill="#F59E0B" />
            <circle cx="242" cy="86" r="18" fill="#10B981" />
            <rect x="239" y="102" width="6" height="16" fill="#78350F" />
          </g>
        )}

        {(theme === 'health' || theme === 'office' || theme === 'phone') && (
          <g>
            {/* Notebook + Laptop/Phone + Crescent Care Badge */}
            <rect x="92" y="34" width="82" height="72" rx="12" fill="#FFFFFF" stroke={palette.badgeBg} strokeWidth="3.5" />
            <line x1="110" y1="54" x2="156" y2="54" stroke={palette.accent} strokeWidth="4" strokeLinecap="round" />
            <line x1="110" y1="70" x2="156" y2="70" stroke={palette.badgeBg} strokeWidth="3" strokeLinecap="round" opacity="0.5" />
            <line x1="110" y1="84" x2="142" y2="84" stroke={palette.badgeBg} strokeWidth="3" strokeLinecap="round" opacity="0.5" />
            <rect x="190" y="42" width="44" height="72" rx="9" fill={palette.badgeBg} />
            <rect x="196" y="50" width="32" height="50" rx="4" fill="#E0F2FE" />
            <circle cx="212" cy="107" r="3" fill={palette.accent} />
          </g>
        )}
      </svg>

      {/* Bottom Corner Visual Caption */}
      <div
        className={`absolute bottom-2.5 left-3 px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide ${
          isDarkTheme
            ? 'bg-white/15 text-[#F5D68E]'
            : 'bg-white/90 text-[#0B3B2E] border border-[#C28E2B]/30'
        }`}
      >
        {stageNumber ? `Stage ${stageNumber} · ` : ''}
        {palette.label}
      </div>
    </div>
  );
}
