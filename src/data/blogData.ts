export type BlogCategory = 'all' | string;

export interface BlogCategoryOption {
  id: string;
  label: string;
}

export interface BlogArticleSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export type BlogBlockType =
  | 'section'
  | 'live-course'
  | 'recorded-course'
  | 'ebook'
  | 'interactive-course'
  | 'teacher-card';

export interface BlogBlock {
  id: string;
  type: BlogBlockType;
  // Section fields
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
  // Embedded link card fields
  targetId?: string;
  customHeading?: string;
  customNote?: string;
}

export interface BlogFaqItem {
  question: string;
  answer: string;
}

export interface BlogArticle {
  id: string;
  slug: string;
  title: string;
  arabicAccent: string;
  category: string;
  categoryLabel: string;
  publishedAt: string;
  readTime: string;
  author: string;
  excerpt: string;
  seoTitle?: string;
  seoDescription: string;
  focusKeyword?: string;
  seoKeywords?: string;
  canonicalUrl?: string;
  ogImageUrl?: string;
  relatedCourseId: string;
  featuredTeacherId?: string;
  sections: BlogArticleSection[];
  blocks?: BlogBlock[];
  faqItems?: BlogFaqItem[];
}

export const DEFAULT_BLOG_CATEGORIES: BlogCategoryOption[] = [
  { id: 'quran-tajweed', label: 'Quran & Tajweed' },
  { id: 'fiqh-islamic', label: 'Islamic Studies & Fiqh' },
  { id: 'arabic-language', label: 'Arabic Language' },
  { id: 'family-learning', label: 'Parenting & Hifz' },
];

export const BLOG_CATEGORIES: { id: BlogCategory; label: string }[] = [
  { id: 'all', label: 'All Articles' },
  ...DEFAULT_BLOG_CATEGORIES,
];

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    id: 'noorani-qaida-timeline-kids',
    slug: 'noorani-qaida-timeline-kids',
    title: 'How Long Does Noorani Qaida Take for Kids? A Realistic Parent Guide',
    arabicAccent: 'وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ',
    category: 'quran-tajweed',
    categoryLabel: 'Quran & Tajweed',
    publishedAt: 'November 18, 2026',
    readTime: '5 min read',
    author: 'Muhammad Usman · Alfurqan Academy',
    excerpt:
      'Discover realistic Noorani Qaida timelines by age (4–12), weekly class frequency, and how 10 minutes of daily home revision cuts learning time in half.',
    seoDescription:
      'Realistic Noorani Qaida completion timeline for kids ages 4-12 with 2, 3, or 5 weekly 1-on-1 classes and home practice tips.',
    relatedCourseId: 'quran-reading',
    sections: [
      {
        heading: 'Average Timeline by Age & Weekly Classes',
        paragraphs: [
          'Most parents want to know when their child will finish Noorani Qaida and begin reading directly from the Uthmani Mushaf. In 1-on-1 online lessons, most children complete Noorani Qaida in 3 to 6 months depending on age and weekly frequency.',
          'Rather than rushing through lessons, our Digital Pen Tablet method ensures each child masters Makharij (letter articulation) and vowel timing so they never build habits that have to be unlearned later.',
        ],
        bullets: [
          'Ages 4–6 (3 days/week): Usually 5–7 months with short, joyful 30-minute sessions.',
          'Ages 7–10 (3–4 days/week): Typically 3–4.5 months into fluent Mushaf reading.',
          'Teens & Adults (3 days/week): Often 8–12 weeks due to faster pattern recognition.',
        ],
      },
      {
        heading: '3 Habits That Double Reading Progress at Home',
        paragraphs: [
          'Even the best 1-on-1 lesson multiplies in impact when paired with a calm 10-minute home review before dinner or bedtime.',
        ],
        bullets: [
          'Point to the exact line on the tablet or printed Qaida while reciting aloud.',
          'Review yesterday’s 5 lines before attempting today’s new exercise.',
          'Celebrate small wins—finishing Harakat or Sukoon is a major milestone.',
        ],
      },
    ],
  },
  {
    id: 'tajweed-rules-for-salah',
    slug: 'tajweed-rules-for-salah',
    title: '7 Essential Tajweed Rules Every Muslim Needs for Valid & Confident Salah',
    arabicAccent: 'وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا',
    category: 'quran-tajweed',
    categoryLabel: 'Quran & Tajweed',
    publishedAt: 'November 10, 2026',
    readTime: '6 min read',
    author: 'Ustadha Fozia Naureen · Alfurqan Academy',
    excerpt:
      'You do not need advanced scholarly terminology to recite Surah Al-Fatihah cleanly in prayer. Here are the practical Tajweed checks that protect meaning.',
    seoDescription:
      'Learn the 7 practical Tajweed rules for Surah Al-Fatihah and daily Salah recitations to avoid common pronunciation mistakes.',
    relatedCourseId: 'salah-understanding',
    sections: [
      {
        heading: 'Why Accurate Pronunciation Matters in Surah Al-Fatihah',
        paragraphs: [
          'In Arabic, changing a short vowel into a long vowel or swapping a heavy letter like Qaf (ق) with Kaf (ك) can alter word meaning. Fortunately, fixing the most common mistakes in Al-Fatihah takes only a few guided sessions.',
        ],
        bullets: [
          'Distinguish Haa (ح) from Ha (هـ) in Al-Hamdu and Ihdina.',
          'Give clear Shaddah emphasis on Iyyaka Na’budu and Rabbil Alamin.',
          'Hold the 6-count Madd at the end of Wa lad-daaaalleen smoothly.',
        ],
      },
      {
        heading: 'Practicing Slowly With Visual Pen-Tablet Feedback',
        paragraphs: [
          'During our 1-on-1 Tajweed and Salah classes, teachers highlight exact Makharij points on screen so both adults and kids hear and see the correction immediately.',
        ],
      },
    ],
  },
  {
    id: 'fiqh-foundations-for-kids',
    slug: 'fiqh-foundations-for-kids',
    title: 'Introducing Islamic Jurisprudence (Fiqh) to Children Without Overwhelm',
    arabicAccent: 'مَنْ يُرِدِ اللَّهُ بِهِ خَيْرًا يُفَقِّهْهُ فِي الدِّينِ',
    category: 'fiqh-islamic',
    categoryLabel: 'Islamic Studies & Fiqh',
    publishedAt: 'November 2, 2026',
    readTime: '5 min read',
    author: 'Qari Abdullah Tariq · Alfurqan Academy',
    excerpt:
      'How to teach kids the why and how behind Wudu, Salah, Ramadan, and everyday Adab using age-appropriate stories and practical examples.',
    seoDescription:
      'Age-appropriate approach to teaching Islamic Studies and Fiqh of Wudu and Salah to children growing up in Western countries.',
    relatedCourseId: 'islamic-studies',
    sections: [
      {
        heading: 'Start With Meaning Before Memorizing Rulings',
        paragraphs: [
          'Children remember rulings effortlessly when they understand the wisdom behind them. Instead of handing a 9-year-old a dense checklist of Fard and Sunnah acts, begin with how Wudu refreshes both body and heart before standing in front of Allah.',
        ],
        bullets: [
          'Ages 5–7: Visual Wudu steps, Bismillah habits, and loving the Prophet ﷺ.',
          'Ages 8–11: Pillars of Salah, what breaks Wudu, and Ramadan readiness.',
          'Ages 12–16: Understanding evidence, respecting scholarly differences, and youth Fiqh.',
        ],
      },
      {
        heading: 'How Our 8-Level Islamic Studies Track Builds Confidence',
        paragraphs: [
          'Each level in our 8-level curriculum blends Aqeedah, practical Fiqh, Seerah, and modern school-life scenarios in warm, conversational English.',
        ],
      },
    ],
  },
  {
    id: 'hifz-alongside-full-time-school',
    slug: 'hifz-alongside-full-time-school',
    title: 'Balancing Quran Memorization (Hifz) Alongside Full-Time School',
    arabicAccent: 'بَلْ هُوَ آيَاتٌ بَيِّنَاتٌ فِي صُدُورِ الَّذِينَ أُوتُوا الْعِلْمَ',
    category: 'family-learning',
    categoryLabel: 'Parenting & Hifz',
    publishedAt: 'October 25, 2026',
    readTime: '6 min read',
    author: 'Ustadh Hamza Farooq · Alfurqan Academy',
    excerpt:
      'A practical daily routine for families in the USA, UK, Canada, and Australia to achieve steady Hifz without sacrificing schoolwork or family rest.',
    seoDescription:
      'How students can memorize the Quran (Hifz) successfully alongside full-time school using the Sabaq, Sabqi, and Manzil routine.',
    relatedCourseId: 'quran-memorization',
    sections: [
      {
        heading: 'Consistency Beats Speed Every Single Time',
        paragraphs: [
          'Memorizing 5 solid lines a day with airtight revision equals nearly two full Juz every year—without stress or tears. The key is protecting a fixed daily window and keeping Sabaq, Sabqi, and Manzil in balance.',
        ],
        bullets: [
          'Sabaq (New Lesson): Fresh lines memorized right after Fajr or before school.',
          'Sabqi (Recent Revision): Last 5–7 days reviewed before the live 1-on-1 class.',
          'Manzil (Older Juz): Rotating weekly review so earlier Surahs stay crisp.',
        ],
      },
      {
        heading: 'Parent Portal Accountability Without Nagging',
        paragraphs: [
          'Inside the Alfurqan Academy Portal, parents can view daily attendance, Tajweed ratings, and exact Surah/Ayah homework in seconds.',
        ],
      },
    ],
  },
  {
    id: 'quranic-arabic-roots-method',
    slug: 'quranic-arabic-roots-method',
    title: 'How Learning 3-Letter Arabic Roots Unlocks 80% of Quranic Vocabulary',
    arabicAccent: 'إِنَّا أَنزَلْنَاهُ قُرْآنًا عَرَبِيًّا لَّعَلَّكُمْ تَعْقِلُونَ',
    category: 'arabic-language',
    categoryLabel: 'Arabic Language',
    publishedAt: 'October 14, 2026',
    readTime: '5 min read',
    author: 'Muhammad Usman · Alfurqan Academy',
    excerpt:
      'See how a single Arabic root like ك-ت-ب (k-t-b) or ع-ل-م (‘-l-m) generates dozens of Quranic words you already recognize in Salah.',
    seoDescription:
      'Learn how 3-letter Arabic trilateral roots help English speakers understand 80% of recurring Quranic words in our Understand Quran track.',
    relatedCourseId: 'understand-quran',
    sections: [
      {
        heading: 'Why Arabic Is Far More Logical Than Most Learners Expect',
        paragraphs: [
          'Unlike English, where related words often look completely different, Arabic builds families of words out of three core root consonants. Once you know the root ع-ل-م (knowledge), words like ‘Alim, ‘Ilm, Ta’lamun, and Ma’lum unlock automatically.',
        ],
        bullets: [
          'Just 125–150 high-frequency words account for over half of the Quran.',
          'Adding regular verb forms (Nahw & Sarf) pushes comprehension past 80%.',
          'Seeing root patterns drawn on screen accelerates recall for visual learners.',
        ],
      },
      {
        heading: 'Start With Surah Al-Fatihah & Short Surahs',
        paragraphs: [
          'Our 5-level Understand Quran course begins with the exact verses you recite every day in prayer so your progress feels meaningful from day one.',
        ],
      },
    ],
  },
];
