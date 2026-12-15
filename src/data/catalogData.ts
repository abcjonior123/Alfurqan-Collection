import type { RegionCode } from './academyData';

export const ACADEMY_BRAND_NAME = 'Alfurqan Academy';
export const ACADEMY_ICON_URL = '/assets/aistudio/alfurqan_academy_logo_7cc6425b.png';
export const ACADEMY_FOOTER_LOGO_URL = '/assets/aistudio/alfurqan_logo_footer.png';
export const ACADEMY_LOGO_URL =
  'https://myquranschool.com/wp-content/uploads/2025/09/cropped-Untitled-design-2.png';

export interface SelfPacedLesson {
  id: string;
  title: string;
  duration: string;
  videoUrl: string;
  summary: string;
  isFreePreview?: boolean;
}

export interface SelfPacedCourse {
  id: string;
  slug: string;
  title: string;
  arabicAccent: string;
  category:
    | 'Qaida & Reading'
    | 'Tajweed'
    | 'Iqra Series'
    | 'Arabic Grammar'
    | 'Spoken Arabic';
  level: string;
  priceUsd: number;
  compareAtUsd?: number;
  instructor: string;
  totalDuration: string;
  shortDescription: string;
  outcomes: string[];
  lessons: SelfPacedLesson[];
  comingSoon?: boolean;
}

export interface EbookItem {
  id: string;
  slug: string;
  title: string;
  arabicAccent: string;
  category:
    | 'Qaida & Reading'
    | 'Tajweed'
    | 'Iqra Series'
    | 'Arabic Grammar'
    | 'Islamic Studies';
  author: string;
  pagesCount: number;
  priceUsd: number;
  compareAtUsd?: number;
  coverImageUrl?: string;
  downloadUrl: string;
  description: string;
  highlights: string[];
  samplePreview: string;
}

export interface AcademyVideo {
  id: string;
  title: string;
  category:
    | 'Tajweed & Qaida'
    | 'Recitation & Hifz'
    | 'Arabic Language'
    | 'Islamic Studies';
  youtubeUrl: string;
  duration: string;
  publishedLabel: string;
  description: string;
}

export interface GlobalCountryOption {
  code: string;
  name: string;
  dialCode: string;
  regionCode?: RegionCode;
}

export const GLOBAL_COUNTRIES: GlobalCountryOption[] = [
  { code: 'US', name: 'United States', dialCode: '+1', regionCode: 'USA' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', regionCode: 'UK' },
  { code: 'CA', name: 'Canada', dialCode: '+1', regionCode: 'CA' },
  { code: 'AU', name: 'Australia', dialCode: '+61', regionCode: 'AU' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', regionCode: 'AU' },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', regionCode: 'UK' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', regionCode: 'UK' },
  { code: 'DE', name: 'Germany', dialCode: '+49', regionCode: 'UK' },
  { code: 'FR', name: 'France', dialCode: '+33', regionCode: 'UK' },
  { code: 'NZ', name: 'New Zealand', dialCode: '+64', regionCode: 'AU' },
  { code: 'MY', name: 'Malaysia', dialCode: '+60', regionCode: 'AU' },
  { code: 'PK', name: 'Pakistan', dialCode: '+92', regionCode: 'UK' },
  { code: 'IN', name: 'India', dialCode: ' +91'.trim(), regionCode: 'UK' },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', regionCode: 'UK' },
  { code: 'OTHER', name: 'Other / International', dialCode: '+1', regionCode: 'USA' },
];

export function detectVisitorCountry(): GlobalCountryOption {
  if (typeof Intl === 'undefined') {
    return GLOBAL_COUNTRIES[0];
  }
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.startsWith('Europe/London')) return GLOBAL_COUNTRIES[1];
    if (tz.startsWith('America/Toronto') || tz.startsWith('America/Vancouver') || tz.startsWith('America/Edmonton')) {
      return GLOBAL_COUNTRIES[2];
    }
    if (tz.startsWith('Australia/')) return GLOBAL_COUNTRIES[3];
    if (tz.startsWith('Asia/Singapore')) return GLOBAL_COUNTRIES[4];
    if (tz.startsWith('Asia/Dubai')) return GLOBAL_COUNTRIES[5];
    if (tz.startsWith('Asia/Riyadh')) return GLOBAL_COUNTRIES[6];
    if (tz.startsWith('Europe/Berlin')) return GLOBAL_COUNTRIES[7];
    if (tz.startsWith('Europe/Paris')) return GLOBAL_COUNTRIES[8];
    if (tz.startsWith('Pacific/Auckland')) return GLOBAL_COUNTRIES[9];
    if (tz.startsWith('Asia/Kuala_Lumpur')) return GLOBAL_COUNTRIES[10];
    if (tz.startsWith('Asia/Karachi')) return GLOBAL_COUNTRIES[11];
    if (tz.startsWith('Asia/Kolkata')) return GLOBAL_COUNTRIES[12];
  } catch {
    // Fallback to US
  }
  return GLOBAL_COUNTRIES[0];
}

export function extractYouTubeVideoId(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (parsed.hostname.includes('youtube.com') || parsed.hostname.includes('youtube-nocookie.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (embedIdx !== -1 && parts[embedIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const SEED_SELF_PACED_COURSES: SelfPacedCourse[] = [
  {
    id: 'sp-noorani-qaida',
    slug: 'complete-noorani-qaida-video-course',
    title: 'Complete Noorani Qaida (Self-Paced HD Video Series)',
    arabicAccent: 'الْقَاعِدَةُ النُّورَانِيَّة',
    category: 'Qaida & Reading',
    level: 'Beginner · Kids & Adults',
    priceUsd: 29,
    compareAtUsd: 49,
    instructor: 'Muhammad Usman · Alfurqan Academy',
    totalDuration: '6.5 Hours · 17 Lessons',
    shortDescription:
      'Step-by-step recorded Digital Pen Tablet lessons covering all 17 chapters of Noorani Qaida so kids and adults can learn anytime at home.',
    outcomes: [
      'Master every Arabic letter & Makharij sound',
      'Read Harakat, Tanween, Sukoon & Shaddah fluently',
      'Lifetime access across desktop, tablet & mobile',
    ],
    lessons: [
      {
        id: 'sp-nq-1',
        title: 'Lesson 1 — Individual Letters (Alif to Yaa) & Makharij',
        duration: '18:20',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Free preview introducing heavy vs. light letters and clean pronunciation.',
        isFreePreview: true,
      },
      {
        id: 'sp-nq-2',
        title: 'Lesson 2 — Joined Letter Shapes (Murakkabat)',
        duration: '21:10',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Recognizing beginning, middle, and ending letter forms effortlessly.',
        isFreePreview: false,
      },
      {
        id: 'sp-nq-3',
        title: 'Lesson 3 — Harakat (Fathah, Kasrah, Dammah) & Word Blending',
        duration: '24:00',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Short vowel timing and smooth word-joining exercises.',
        isFreePreview: false,
      },
    ],
  },
  {
    id: 'sp-tajweed-mastery',
    slug: 'applied-tajweed-mastery-recorded',
    title: 'Applied Tajweed Mastery on the Uthmani Mushaf',
    arabicAccent: 'تَجْوِيدُ الْقُرْآنِ الْكَرِيم',
    category: 'Tajweed',
    level: 'Intermediate · Readers',
    priceUsd: 39,
    compareAtUsd: 59,
    instructor: 'Ustadha Fozia Naureen · Alfurqan Academy',
    totalDuration: '8 Hours · 20 Lessons',
    shortDescription:
      'Visual pen-tablet walkthrough of Noon Sakinah, Meem Sakinah, Madd durations, Raa/Laam rules, and Waqf stopping signs.',
    outcomes: [
      'Eliminate hidden Tajweed mistakes in daily recitation',
      'Apply Ghunnah, Qalqalah, and Madd counts accurately',
      'Includes downloadable Tajweed summary charts',
    ],
    lessons: [
      {
        id: 'sp-tj-1',
        title: 'Lesson 1 — Makharij Map & Common Mistakes in Al-Fatihah',
        duration: '22:15',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Free preview correcting key letter pronunciations in daily Salah.',
        isFreePreview: true,
      },
      {
        id: 'sp-tj-2',
        title: 'Lesson 2 — Noon Sakinah & Tanween (Izhar, Idgham, Iqlab, Ikhfa)',
        duration: '26:40',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Color-coded Mushaf examples for all four rules.',
        isFreePreview: false,
      },
    ],
  },
  {
    id: 'sp-iqra-books-1-6',
    slug: 'iqra-books-1-to-6-complete',
    title: 'Iqra Books 1–6 Complete Guided Video Track',
    arabicAccent: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ',
    category: 'Iqra Series',
    level: 'Beginner to Reading · Ages 4–12',
    priceUsd: 34,
    compareAtUsd: 55,
    instructor: 'Hafiz Muhammad Bilal · Alfurqan Academy',
    totalDuration: '7 Hours · 18 Lessons',
    shortDescription:
      'Popular across Singapore, Malaysia, UK & Australia—complete step-by-step guidance through Iqra Books 1 to 6 into fluent Mushaf reading.',
    outcomes: [
      'Smooth progression through all 6 Iqra volumes',
      'Child-friendly pacing with visual repetition',
      'Direct bridge to Juz 1 Mushaf recitation',
    ],
    lessons: [
      {
        id: 'sp-iq-1',
        title: 'Book 1 Preview — Crisp Short-Sound Recognition',
        duration: '16:30',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Free preview lesson showing the rapid Iqra reading method.',
        isFreePreview: true,
      },
      {
        id: 'sp-iq-2',
        title: 'Books 2–3 — Joined Letters & Long Madd Vowels',
        duration: '23:10',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Building rhythm without dragging short vowels.',
        isFreePreview: false,
      },
    ],
  },
  {
    id: 'sp-arabic-grammar-nahw',
    slug: 'arabic-grammar-nahw-sarf-foundations',
    title: 'Quranic Arabic Grammar (Nahw & Sarf Foundations)',
    arabicAccent: 'النَّحْوُ وَالصَّرْف',
    category: 'Arabic Grammar',
    level: 'Teens & Adults',
    priceUsd: 44,
    compareAtUsd: 69,
    instructor: 'Muhammad Usman · Alfurqan Academy',
    totalDuration: '9.5 Hours · 22 Lessons',
    shortDescription:
      'Learn sentence structure, grammatical endings (I’rab), and verb morphology through intuitive English visual trees and Quranic verses.',
    outcomes: [
      'Analyze nominal and verbal sentences confidently',
      'Conjugate past, present & imperative verb patterns',
      'Understand direct grammar shifts inside the Quran',
    ],
    lessons: [
      {
        id: 'sp-ag-1',
        title: 'Lesson 1 — The 3 Types of Arabic Words (Ism, Fi’l, Harf)',
        duration: '19:45',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Free preview introducing the complete map of Arabic grammar.',
        isFreePreview: true,
      },
      {
        id: 'sp-ag-2',
        title: 'Lesson 2 — Nominal Sentences (Jumlah Ismiyyah) & Case Endings',
        duration: '25:15',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Understanding Raf’, Nasb & Jarr with pen-tablet diagrams.',
        isFreePreview: false,
      },
    ],
  },
  {
    id: 'sp-spoken-arabic',
    slug: 'modern-standard-spoken-arabic-starter',
    title: 'Spoken Arabic (Modern Standard Fusha) Starter',
    arabicAccent: 'التَّحَدُّثُ بِالْعَرَبِيَّة',
    category: 'Spoken Arabic',
    level: 'Beginner · All Ages',
    priceUsd: 35,
    compareAtUsd: 55,
    instructor: 'Qari Abdullah Tariq · Alfurqan Academy',
    totalDuration: '5.5 Hours · 15 Lessons',
    shortDescription:
      'Everyday Fusha conversations, greetings, travel phrases, and listening drills tailored for English speakers.',
    outcomes: [
      'Hold everyday introductory conversations in Arabic',
      'Master polite greetings, numbers, and travel dialogues',
      'Clean pronunciation coached step by step',
    ],
    lessons: [
      {
        id: 'sp-sa-1',
        title: 'Lesson 1 — Greetings, Introductions & Asking Where From',
        duration: '17:50',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Free preview dialogue lesson with on-screen transliteration and Arabic.',
        isFreePreview: true,
      },
      {
        id: 'sp-sa-2',
        title: 'Lesson 2 — Family, Home & Daily Routine Vocabulary',
        duration: '21:30',
        videoUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: 'Practical dialogue practice with guided pause-and-repeat drills.',
        isFreePreview: false,
      },
    ],
  },
];

export const SEED_EBOOKS: EbookItem[] = [
  {
    id: 'eb-free-starter-salah-guide',
    slug: 'salah-word-by-word-starter-guide',
    title: 'Salah Word-by-Word Starter Guide (Free PDF)',
    arabicAccent: 'أَقِيمُوا الصَّلَاة',
    category: 'Islamic Studies',
    author: 'Muhammad Usman · Alfurqan Academy',
    pagesCount: 28,
    priceUsd: 0,
    downloadUrl: 'https://myquranschool.com/',
    description:
      'Printable starter handbook featuring Wudu steps, Surah Al-Fatihah, Tashahhud, and Durood with clear English word-by-word meanings.',
    highlights: [
      'Complete Wudu & Salah visual checklist',
      'Word-by-word meaning of Al-Fatihah & Tashahhud',
      'Free academy gift for parents and new learners',
    ],
    samplePreview:
      'Includes side-by-side Uthmani Arabic, easy pronunciation cues, and exact English translation for every recitation in prayer.',
  },
  {
    id: 'eb-noorani-qaida-workbook',
    slug: 'noorani-qaida-color-coded-workbook',
    title: 'Noorani Qaida Color-Coded Practice Workbook',
    arabicAccent: 'الْقَاعِدَةُ النُّورَانِيَّة',
    category: 'Qaida & Reading',
    author: 'Ustadha Fozia Naureen · Alfurqan Academy',
    pagesCount: 64,
    priceUsd: 9,
    compareAtUsd: 16,
    downloadUrl: 'https://myquranschool.com/',
    description:
      'High-resolution printable workbook with large Uthmani script, Makharij diagrams, and tracing drills for kids and home tutors.',
    highlights: [
      'Color-coded heavy letters & Madd reminders',
      'Parent checklist at the bottom of every chapter',
      'Formatted for A4, US Letter & iPad annotation',
    ],
    samplePreview:
      'Each chapter pairs clear articulation notes with large-print drills ideal for children ages 4–12 and adult beginners.',
  },
  {
    id: 'eb-tajweed-rules-atlas',
    slug: 'visual-tajweed-rules-atlas',
    title: 'Visual Tajweed Rules & Makharij Atlas',
    arabicAccent: 'أَحْكَامُ التَّجْوِيد',
    category: 'Tajweed',
    author: 'Muhammad Usman · Alfurqan Academy',
    pagesCount: 78,
    priceUsd: 12,
    compareAtUsd: 22,
    downloadUrl: 'https://myquranschool.com/',
    description:
      'Illustrated Tajweed reference covering throat/tongue articulation points, Noon & Meem Sakinah, Madd tables, and Waqf symbols.',
    highlights: [
      'Vocal tract Makharij illustrations',
      'One-page cheat sheets for every Tajweed chapter',
      'Real Quranic verse examples from Juz Amma',
    ],
    samplePreview:
      'Designed as a clean desk reference to keep next to your Mushaf during personal recitation or 1-on-1 classes.',
  },
  {
    id: 'eb-arabic-roots-handbook',
    slug: 'top-150-quranic-arabic-roots-handbook',
    title: 'Top 150 Quranic Arabic Root Families Handbook',
    arabicAccent: 'مَفَاتِيحُ الْفَهْم',
    category: 'Arabic Grammar',
    author: 'Muhammad Usman · Alfurqan Academy',
    pagesCount: 92,
    priceUsd: 14,
    compareAtUsd: 24,
    downloadUrl: 'https://myquranschool.com/',
    description:
      'Structured root-word dictionary organizing the highest-frequency Quranic roots with derived nouns, verbs, and verse citations.',
    highlights: [
      'Covers 75%+ of recurring vocabulary in the Mushaf',
      'Grouped into thematic families for fast memorization',
      'Includes practice quizzes & answer key',
    ],
    samplePreview:
      'Features clean root-tree charts showing how each 3-letter root branches into verbs and nouns across Surahs.',
  },
];

export const SEED_VIDEOS: AcademyVideo[] = [
  {
    id: 'vid-makharij-intro',
    title: 'How Our Digital Pen Tablet Method Makes Tajweed Crystal Clear',
    category: 'Tajweed & Qaida',
    youtubeUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
    duration: '08:45',
    publishedLabel: 'Alfurqan Academy YouTube',
    description:
      'See how teachers highlight heavy/light letters, Noon Sakinah rules, and vowel timings live on the Uthmani Mushaf during 1-on-1 sessions.',
  },
  {
    id: 'vid-fatihah-mistakes',
    title: '5 Common Pronunciation Mistakes in Surah Al-Fatihah (And How to Fix Them)',
    category: 'Tajweed & Qaida',
    youtubeUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
    duration: '11:20',
    publishedLabel: 'Alfurqan Academy YouTube',
    description:
      'Practical breakdown of Makharij and Madd timings in Surah Al-Fatihah so every Salah recitation is accurate and confident.',
  },
  {
    id: 'vid-hifz-method',
    title: 'Sabaq, Sabqi & Manzil: The 3-Step Hifz System for Busy Students',
    category: 'Recitation & Hifz',
    youtubeUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
    duration: '09:30',
    publishedLabel: 'Alfurqan Academy YouTube',
    description:
      'How students balance school and daily Quran memorization without forgetting older Surahs.',
  },
  {
    id: 'vid-arabic-roots',
    title: 'Unlocking Quranic Meaning With One 3-Letter Arabic Root (ك ت ب)',
    category: 'Arabic Language',
    youtubeUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
    duration: '10:15',
    publishedLabel: 'Alfurqan Academy YouTube',
    description:
      'A visual introduction to Arabic root patterns and how Understand Quran helps you follow verses directly.',
  },
  {
    id: 'vid-salah-meaning',
    title: 'Understand Every Word You Recite in Daily Salah',
    category: 'Islamic Studies',
    youtubeUrl: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
    duration: '13:05',
    publishedLabel: 'Alfurqan Academy YouTube',
    description:
      'Step-by-step walkthrough of Sana, Tashahhud, and Durood meanings to elevate focus in prayer.',
  },
];
