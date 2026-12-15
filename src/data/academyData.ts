export type RegionCode = 'USA' | 'UK' | 'CA' | 'AU';
export type CurrencyCode = string;
export type CourseCategory = 'all' | 'quran' | 'arabic' | 'islamic' | 'short';
export type TutorGender = 'all' | 'male' | 'female';

export interface CourseModule {
  code: string;
  title: string;
  summary: string;
  topics: string[];
}

export interface CourseItem {
  id: string;
  number: number;
  arabicTitle: string;
  title: string;
  category: CourseCategory[];
  isShortCourse?: boolean;
  audience: string;
  format: string;
  durationNote: string;
  description: string;
  heroSubheadline: string;
  outcome: string;
  highlights: string[];
  modules: CourseModule[];
  whyChoosePoints: string[];
  whoIsItFor: { title: string; detail: string }[];
  seoTitle: string;
  seoDescription: string;
}

export interface TutorProfile {
  id: string;
  initials: string;
  name: string;
  gender: 'male' | 'female';
  experience: string;
  credential: string;
  bio: string;
  canTeach: string[];
}

export interface TuitionPlan {
  id: string;
  name: string;
  badgeText?: string;
  featured?: boolean;
  bestFor: string;
  classesPerWeek: number;
  classesPerMonth: number;
  baseMonthlyUsd30: number;
  compareAtUsd30: number;
  features: string[];
}

export interface RegionSchedule {
  code: RegionCode;
  label: string;
  currency: CurrencyCode;
  timezones: string;
  supportNote: string;
  popularWindows: {
    slot: string;
    label: string;
    availability: string;
  }[];
}

export const ACADEMY_CONTACT = {
  email: 'info@myquranschool.com',
  website: 'https://myquranschool.com',
  whatsappNumber: '923235332613',
  whatsappDisplay: '+92 323 533 2613',
  whatsappUrl: 'https://wa.me/923235332613',
  socials: {
    facebook: 'https://www.facebook.com/OnlineAlfurqanAcademy',
    youtube: 'https://www.youtube.com/@OnlineAlfurqanAcademy',
    instagram: 'https://www.instagram.com/onlinealfurqanacademy',
    twitter: 'https://twitter.com/alfurqanacademy',
  },
};

export const FOUNDER_PROFILE = {
  role: 'Founder & Lead Educator · Since April 2016',
  name: 'Muhammad Usman',
  credentials:
    'Hafiz-ul-Quran · BA (Hons) Islamic Studies (IIUI) · Wifaq ul Madaris Al-Arabia',
  summary:
    'With over 9 years of online teaching experience across the USA, UK, Canada, Australia, and Singapore, Muhammad Usman founded Alfurqan Academy to make authentic, judgment-free 1-on-1 Quran and Arabic education accessible to families worldwide.',
};

export const TUTORS: TutorProfile[] = [
  {
    id: 'tutor-usman',
    initials: 'MU',
    name: 'Muhammad Usman',
    gender: 'male',
    experience: '9+ Years Experience',
    credential: 'Hafiz · BA (Hons) Islamic Studies (IIUI)',
    bio: 'Founder of Alfurqan Academy specializing in Tajweed, Quran Memorization, Arabic Grammar (Nahw & Sarf), and Understand Quran for adults and teens.',
    canTeach: ['Tajweed', 'Hifz', 'Understand Quran', 'Arabic Grammar', 'Islamic Studies'],
  },
  {
    id: 'tutor-bilal',
    initials: 'MB',
    name: 'Hafiz Muhammad Bilal',
    gender: 'male',
    experience: '7+ Years Experience',
    credential: 'Hafiz-ul-Quran · Certified Qari & Tajweed Tutor',
    bio: 'Patient, kid-friendly instructor helping young learners transition smoothly from Noorani Qaida to fluent Uthmani Mushaf recitation and Juz Amma Hifz.',
    canTeach: ['Noorani Qaida', 'Quran Reading', 'Hifz', 'Salah & Duas'],
  },
  {
    id: 'tutor-abdullah',
    initials: 'AT',
    name: 'Qari Abdullah Tariq',
    gender: 'male',
    experience: '8+ Years Experience',
    credential: 'Shahadat-ul-Alamiyyah · Spoken Arabic & Fiqh',
    bio: 'Specializes in Modern Standard & Spoken Arabic, classical Arabic morphology, and structured 8-level Islamic Studies for English-speaking youth.',
    canTeach: ['Spoken Arabic', 'Arabic Grammar', 'Islamic Studies', 'Tajweed'],
  },
  {
    id: 'tutor-hamza',
    initials: 'HF',
    name: 'Ustadh Hamza Farooq',
    gender: 'male',
    experience: '6+ Years Experience',
    credential: 'Hafiz-ul-Quran · B.Ed & Youth Mentor',
    bio: 'Dedicated to after-school Hifz retention (Sabaq, Sabqi, Manzil) and interactive Digital Pen Tablet lessons for North American and UK students.',
    canTeach: ['Hifz', 'Quran Reading', 'Islamic Studies', 'Short Courses'],
  },
  {
    id: 'tutor-fozia',
    initials: 'FN',
    name: 'Ustadha Fozia Naureen',
    gender: 'female',
    experience: '8+ Years Experience',
    credential: 'Alimah & Certified Female Tajweed Instructor',
    bio: 'Warm, encouraging female scholar guiding sisters and children ages 4–12 through Noorani Qaida, Makharij phonetics, and fluent Quran recitation.',
    canTeach: ['Noorani Qaida', 'Quran Reading', 'Tajweed', 'Salah & Duas'],
  },
  {
    id: 'tutor-shazia',
    initials: 'SN',
    name: 'Ustadha Shazia Naureen',
    gender: 'female',
    experience: '7+ Years Experience',
    credential: 'Hafizah · MA Islamic Studies',
    bio: 'Experienced female Hifz and Islamic Studies teacher dedicated to helping sisters memorize Surahs with confident Tajweed and practical Fiqh.',
    canTeach: ['Hifz', 'Islamic Studies', 'Understand Quran', 'Asma-ul-Husna'],
  },
  {
    id: 'tutor-sofia',
    initials: 'SA',
    name: 'Ustadha Sofia Ashfaq',
    gender: 'female',
    experience: '6+ Years Experience',
    credential: 'BA Arabic & Islamic Sciences · Female Tutor',
    bio: 'Fluent in English and Arabic, teaching Spoken Arabic, Understand Quran, and child-friendly Islamic Studies for girls and adult sisters.',
    canTeach: ['Understand Quran', 'Spoken Arabic', 'Quran Reading', 'Islamic Studies'],
  },
];

export const TEN_REASONS = [
  {
    number: 1,
    title: '1-on-1 Personal Attention',
    description: 'Every class is private with 100% teacher focus—never crowded group calls.',
  },
  {
    number: 2,
    title: 'Digital Pen Tablet Method',
    description: 'Teachers write, highlight Makharij, and circle Tajweed rules live on screen.',
  },
  {
    number: 3,
    title: 'English-Fluent Tutors',
    description: 'Clear communication tailored for families in the USA, UK, Canada, and Australia.',
  },
  {
    number: 4,
    title: 'Dedicated Female Faculty',
    description: 'Experienced female teachers available for sisters and young children.',
  },
  {
    number: 5,
    title: '2 Free Trial Classes',
    description: 'Evaluate our teaching method and tutor match before paying a single dollar.',
  },
  {
    number: 6,
    title: 'Plans From $35/Month',
    description: 'Transparent, affordable monthly tuition with zero long-term contracts.',
  },
  {
    number: 7,
    title: '10% Family Discount',
    description: 'Automatic sibling and multi-family discount applied across all monthly plans.',
  },
  {
    number: 8,
    title: '24/7 Timezone Flexibility',
    description: 'Schedule classes around school, work, and weekend commitments anywhere.',
  },
  {
    number: 9,
    title: 'Recorded Revision & Logs',
    description: 'Parent and student portal tracks daily Sabaq, attendance, and homework.',
  },
  {
    number: 10,
    title: 'Make-Up Classes Included',
    description: 'Reschedule with advance notice and never lose a paid session.',
  },
];

export const REGION_SCHEDULES: RegionSchedule[] = [
  {
    code: 'USA',
    label: 'USA (EST/CST/PST)',
    currency: 'USD',
    timezones: 'Eastern · Central · Mountain · Pacific',
    supportNote: 'After-school, early morning Fajr, and weekend slots open daily.',
    popularWindows: [
      {
        slot: '3:30 PM – 7:30 PM Local',
        label: 'After-School Kids & Youth Window',
        availability: 'High Availability',
      },
      {
        slot: '6:30 AM – 9:30 AM Local',
        label: 'Morning Professionals & Hifz Revision',
        availability: 'Open Daily',
      },
      {
        slot: '8:00 PM – 10:30 PM Local',
        label: 'Adult Evening 1-on-1 Sessions',
        availability: 'Slots Available',
      },
    ],
  },
  {
    code: 'UK',
    label: 'UK & Europe',
    currency: 'GBP',
    timezones: 'GMT / BST · CET',
    supportNote: 'Aligned with UK school hours, Madrasah schedules, and weekends.',
    popularWindows: [
      {
        slot: '4:00 PM – 8:00 PM GMT/BST',
        label: 'Post-School Children’s Slot',
        availability: 'High Availability',
      },
      {
        slot: '7:00 AM – 10:00 AM GMT/BST',
        label: 'Morning Adult & Homeschool Window',
        availability: 'Open Daily',
      },
      {
        slot: '10:00 AM – 4:00 PM Sat/Sun',
        label: 'Weekend Family & Sibling Block',
        availability: 'Popular Choice',
      },
    ],
  },
  {
    code: 'CA',
    label: 'Canada',
    currency: 'CAD',
    timezones: 'EST · CST · MST · PST',
    supportNote: 'Seamless scheduling across Toronto, Ottawa, Calgary, and Vancouver.',
    popularWindows: [
      {
        slot: '3:45 PM – 7:45 PM Local',
        label: 'Kids After-School Qaida & Tajweed',
        availability: 'High Availability',
      },
      {
        slot: '7:00 AM – 9:30 AM Local',
        label: 'Early Morning Hifz & Tafsir',
        availability: 'Open Daily',
      },
      {
        slot: 'Sat & Sun Flexible Windows',
        label: 'Weekend Islamic Studies & Arabic',
        availability: 'Slots Available',
      },
    ],
  },
  {
    code: 'AU',
    label: 'Australia & SG',
    currency: 'AUD',
    timezones: 'AEST · AWST · SGT',
    supportNote: 'Dedicated morning and evening tutors for Sydney, Melbourne, Perth & Singapore.',
    popularWindows: [
      {
        slot: '3:30 PM – 7:30 PM AEST/SGT',
        label: 'After-School 1-on-1 Quran Window',
        availability: 'High Availability',
      },
      {
        slot: '6:30 AM – 8:30 AM AEST/SGT',
        label: 'Before-School Quick 30-Min Session',
        availability: 'Open Daily',
      },
      {
        slot: 'Weekend Morning Blocks',
        label: 'Family & Adult Arabic Sessions',
        availability: 'Slots Available',
      },
    ],
  },
];

export const CURRENCY_CONFIG: Record<
  string,
  { label: string; symbol: string; rateFromUsd: number }
> = {
  USD: { label: 'USD $', symbol: '$', rateFromUsd: 1 },
  GBP: { label: 'GBP £', symbol: '£', rateFromUsd: 0.79 },
  CAD: { label: 'CAD $', symbol: 'CA$', rateFromUsd: 1.38 },
  SGD: { label: 'SGD $', symbol: 'S$', rateFromUsd: 1.34 },
  AUD: { label: 'AUD $', symbol: 'A$', rateFromUsd: 1.54 },
  EUR: { label: 'EUR €', symbol: '€', rateFromUsd: 0.92 },
};

export const TUITION_PLANS: TuitionPlan[] = [
  {
    id: 'plan-2days',
    name: '2 Days / Week',
    bestFor: 'Ideal for busy schedules & weekend consistency',
    classesPerWeek: 2,
    classesPerMonth: 8,
    baseMonthlyUsd30: 35,
    compareAtUsd30: 45,
    features: [
      '8 live 1-on-1 sessions per month',
      'Digital Pen Tablet live whiteboard',
      'Male or female English-fluent tutor',
      'Free make-up classes with notice',
      'Portal attendance & homework tracking',
    ],
  },
  {
    id: 'plan-3days',
    name: '3 Days / Week',
    badgeText: 'Most Popular',
    featured: true,
    bestFor: 'Balanced weekly momentum for Tajweed & kids',
    classesPerWeek: 3,
    classesPerMonth: 12,
    baseMonthlyUsd30: 45,
    compareAtUsd30: 60,
    features: [
      '12 live 1-on-1 sessions per month',
      'Priority tutor & timezone matching',
      'Digital Pen Tablet Uthmani Mushaf',
      'Monthly parent progress reports',
      '10% family discount on siblings',
    ],
  },
  {
    id: 'plan-4days',
    name: '4 Days / Week',
    bestFor: 'Accelerated Quran reading & Arabic fluency',
    classesPerWeek: 4,
    classesPerMonth: 16,
    baseMonthlyUsd30: 60,
    compareAtUsd30: 75,
    features: [
      '16 live 1-on-1 sessions per month',
      'Fast Noorani Qaida & Tajweed mastery',
      'Daily revision & homework accountability',
      'Flexible rescheduling & make-ups',
      'Completion certificate included',
    ],
  },
  {
    id: 'plan-5days',
    name: '5 Days / Week',
    badgeText: 'Best for Hifz',
    bestFor: 'Daily Sabaq, Sabqi & Manzil memorization track',
    classesPerWeek: 5,
    classesPerMonth: 20,
    baseMonthlyUsd30: 70,
    compareAtUsd30: 90,
    features: [
      '20 live 1-on-1 sessions per month',
      'Dedicated Hifz & revision structure',
      'Lowest per-class tuition rate',
      'Priority male or female Hafiz tutor',
      '10% family discount on all siblings',
    ],
  },
];

export const COURSES: CourseItem[] = [
  {
    id: 'quran-reading',
    number: 1,
    arabicTitle: 'تَجْوِيدُ الْقُرْآنِ وَالْقَاعِدَةُ النُّورَانِيَّة',
    title: 'Quran Reading with Tajweed (incl. Noorani Qaida)',
    category: ['quran'],
    audience: 'Kids (4+) & Adult Beginners',
    format: 'Live 1-on-1 · Zoom / Meet',
    durationNote: '3–6 Months Qaida · Ongoing Mushaf',
    description:
      'Start from the Arabic alphabet in Noorani Qaida and progress step-by-step into fluent, confident Uthmani Mushaf recitation with complete Tajweed rules.',
    heroSubheadline:
      'Master Arabic letters, Makharij phonetics, Harakat, and full Tajweed rules 1-on-1 using our interactive Digital Pen Tablet method.',
    outcome: 'Fluent, error-free Quran recitation with applied Tajweed rules',
    highlights: [
      'Noorani Qaida & Iqra phonetic foundations',
      'Makharij (articulation points) & Sifaat',
      'Noon Sakinah, Meem Sakinah, Madd & Waqf rules',
    ],
    modules: [
      {
        code: 'Module 01',
        title: 'Arabic Alphabet & Makharij',
        summary: 'Accurate recognition and throat/tongue articulation of all 29 letters.',
        topics: [
          'Isolated and joined letter shapes',
          'Heavy (Tafkheem) vs. light (Tarqeeq) letters',
          'Common pronunciation mistakes fixed early',
        ],
      },
      {
        code: 'Module 02',
        title: 'Harakat, Tanween & Sukoon',
        summary: 'Connecting letters into words with crisp vowel timing and Qalqalah.',
        topics: [
          'Fathah, Kasrah, Dammah & Madd letters',
          'Sukoon, Shaddah & Qalqalah echoes',
          'Noorani Qaida fluency drills',
        ],
      },
      {
        code: 'Module 03',
        title: 'Applied Mushaf Tajweed',
        summary: 'Transitioning to the Uthmani script with complete Tajweed fluency.',
        topics: [
          'Izhar, Idgham, Iqlab & Ikhfa rules',
          'Rules of Raa, Laam & Madd durations',
          'Waqf (stopping signs) & Salah Surahs',
        ],
      },
    ],
    whyChoosePoints: [
      'Live pen-tablet color-coding on screen makes every rule visual and memorable.',
      'Zero embarrassment for adult beginners—patient 1-on-1 pace tailored to you.',
      'Male and female English-fluent teachers available 7 days a week.',
    ],
    whoIsItFor: [
      {
        title: 'Young Children (Ages 4–12)',
        detail: 'Engaging 30-minute lessons building lifelong love and accurate habits.',
      },
      {
        title: 'Adult Beginners & Reverts',
        detail: 'Private, supportive sessions starting right from Alif-Baa at your comfort.',
      },
      {
        title: 'Fluency Refiners',
        detail: 'Readers who want to polish Tajweed rules and eliminate hidden errors.',
      },
    ],
    seoTitle: 'Quran Reading with Tajweed & Noorani Qaida Online | Alfurqan Academy',
    seoDescription:
      'Learn Noorani Qaida and Quran Reading with Tajweed 1-on-1 online with English-fluent male and female tutors. Book 2 free trials today.',
  },
  {
    id: 'quran-memorization',
    number: 2,
    arabicTitle: 'تَحْفِيظُ الْقُرْآنِ الْكَرِيم',
    title: 'Quran Memorization (Hifz)',
    category: ['quran'],
    audience: 'Kids, Teens & Adults',
    format: 'Live 1-on-1 · Custom Pace',
    durationNote: 'Flexible Juz / Full Hifz Track',
    description:
      'Structured memorization plans for Juz Amma, Selected Surahs (Yaseen, Mulk, Kahf), Surah Al-Baqarah, or complete 30-Juz Hifz with daily revision.',
    heroSubheadline:
      'Build lasting Quran memorization alongside school or work using the proven Sabaq, Sabqi, and Manzil retention system.',
    outcome: 'Strong, long-term retention of Juz Amma, key Surahs, or full Quran',
    highlights: [
      'Daily Sabaq (new lesson), Sabqi & Manzil revision',
      'Personalized pace around school & exams',
      'Tajweed-checked recitation before memorizing',
    ],
    modules: [
      {
        code: 'Track A',
        title: 'Juz Amma & Daily Surahs',
        summary: 'Ideal starter track for kids and busy professionals.',
        topics: [
          '37 short Surahs of Juz 30 with meaning cues',
          'Surah Al-Mulk, Al-Kahf, Yaseen & Ar-Rahman',
          'Confidence reciting in daily prayers',
        ],
      },
      {
        code: 'Track B',
        title: 'Targeted Major Surahs',
        summary: 'Deep memorization of Surah Al-Baqarah, Aal-Imran, and selected Juz.',
        topics: [
          'Verse-linking & Mutashabihat (similar verses)',
          'Weekly cumulative testing',
          'Audio & visual Mushaf page anchoring',
        ],
      },
      {
        code: 'Track C',
        title: 'Full 30-Juz Hifz Program',
        summary: 'Comprehensive 5-day/week program with certified Huffaz.',
        topics: [
          '3-tier Sabaq, Sabqi & Manzil schedule',
          'Quarterly Juz completion assessments',
          'Ijazah-ready fluency & breath control',
        ],
      },
    ],
    whyChoosePoints: [
      'Portal logs track every memorized Ayah, Surah, and revision score for parents.',
      'Balanced workload so children thrive in both academic school and Hifz.',
      'Experienced male and female Huffaz who model calm, accurate recitation.',
    ],
    whoIsItFor: [
      {
        title: 'After-School Youth',
        detail: 'Steady daily progress without burnout or overwhelming homework.',
      },
      {
        title: 'Working Adults',
        detail: 'Morning or evening 30-minute memorization routines that actually stick.',
      },
      {
        title: 'Hifz Revision Students',
        detail: 'Need an accountability partner to strengthen previously memorized Juz.',
      },
    ],
    seoTitle: 'Online Quran Memorization (Hifz) Classes 1-on-1 | Alfurqan Academy',
    seoDescription:
      'Personalized 1-on-1 online Hifz classes for Juz Amma, Surahs, or full Quran with Sabaq, Sabqi & Manzil tracking. Book 2 free trials.',
  },
  {
    id: 'understand-quran',
    number: 3,
    arabicTitle: 'فَهْمُ الْقُرْآنِ الْكَرِيم',
    title: 'Understand Quran',
    category: ['quran', 'arabic'],
    audience: 'Teens & Adults',
    format: 'Live 1-on-1 · Vocabulary + Tafsir',
    durationNote: '5 Progressive Comprehension Levels',
    description:
      'Unlock the meaning of Salah and Quranic verses directly in Arabic by mastering the 80%+ most frequently repeated words and root patterns.',
    heroSubheadline:
      'Move beyond passive reading—understand what you recite in Salah and Tarawih directly from the Arabic text across 5 structured levels.',
    outcome: 'Direct comprehension of 80%+ recurring Quranic words & verse context',
    highlights: [
      'Word-by-word Salah & Surah translation',
      'High-frequency Quranic root families',
      'Contextual Tafsir & daily reflection',
    ],
    modules: [
      {
        code: 'Level 01–02',
        title: 'Salah & High-Frequency Words',
        summary: 'Understand Surah Al-Fatihah, short Surahs, and 50% of Quranic vocabulary.',
        topics: [
          'Pronouns, prepositions & common verbs',
          'Word-for-word Salah & Dua comprehension',
          'TPI (Total Physical Interaction) memory cues',
        ],
      },
      {
        code: 'Level 03–04',
        title: 'Root Families & Verb Patterns',
        summary: 'Decode unfamiliar verses using 3-letter Arabic roots.',
        topics: [
          'Trilateral root recognition across Juz Amma',
          'Past, present, imperative & active/passive forms',
          'Guided translation of Surah Al-Kahf & Yaseen',
        ],
      },
      {
        code: 'Level 05',
        title: 'Independent Surah Reflection',
        summary: 'Read Mushaf pages with natural comprehension and Tafsir insights.',
        topics: [
          'Quranic idioms & rhetorical emphasis',
          'Connecting verses to classical Tafsir',
          'Practical life application',
        ],
      },
    ],
    whyChoosePoints: [
      'Designed specifically for non-Arab English speakers who want real connection in prayer.',
      'Visual pen-tablet breakdown of every Arabic root and prefix/suffix.',
      'Immediately transforms daily Salah focus (Khushu).',
    ],
    whoIsItFor: [
      {
        title: 'Adults Seeking Khushu in Salah',
        detail: 'Finally understand every word recited in daily prayers and Jumuah.',
      },
      {
        title: 'Quran Readers Ready for Depth',
        detail: 'You can already read Arabic script and now want to understand the message.',
      },
      {
        title: 'Teens & University Students',
        detail: 'Connect directly with the Quranic text without relying solely on translations.',
      },
    ],
    seoTitle: 'Understand Quran Online – Word-by-Word & Root Method | Alfurqan Academy',
    seoDescription:
      'Learn to understand 80% of Quranic Arabic vocabulary and Salah meanings directly in 5 structured 1-on-1 levels. Claim 2 free trial classes.',
  },
  {
    id: 'islamic-studies',
    number: 4,
    arabicTitle: 'الدِّرَاسَاتُ الْإِسْلَامِيَّة',
    title: 'Islamic Studies (8 Levels)',
    category: ['islamic'],
    audience: 'Kids (5–15) & Teens',
    format: 'Live 1-on-1 · Age-Graded',
    durationNote: '8 Structured Annual Levels',
    description:
      'Complete 8-level Islamic upbringing covering Aqeedah (creed), Fiqh (worship & rulings), Seerah of the Prophet ﷺ, Stories of the Prophets, Hadith, and Akhlaq.',
    heroSubheadline:
      'Equip children growing up in the West with confident Islamic identity, practical Fiqh, authentic Seerah, and noble character.',
    outcome: 'Strong Islamic identity, daily Fiqh literacy & Prophetic character',
    highlights: [
      'Aqeedah, Fiqh of Wudu, Salah, Zakat & Fasting',
      'Seerah, Stories of Prophets & Islamic History',
      'Hadith memorization, Adab & modern youth questions',
    ],
    modules: [
      {
        code: 'Levels 01–03',
        title: 'Foundations & Stories of Prophets',
        summary: 'Joyful introduction to Allah’s love, Pillars of Islam, and manners.',
        topics: [
          'Five Pillars & Six Articles of Faith',
          'Wudu, Salah steps & daily Bismillah habits',
          'Respect for parents, honesty & kindness',
        ],
      },
      {
        code: 'Levels 04–06',
        title: 'Seerah, Fiqh & Hadith Gems',
        summary: 'Practical rulings and lessons from Makkan & Madinan Seerah.',
        topics: [
          'Detailed Fiqh of Salah, Fasting & Purity',
          'Life of Prophet Muhammad ﷺ & Companions',
          'Selected Nawawi 40 Hadith with explanations',
        ],
      },
      {
        code: 'Levels 07–08',
        title: 'Youth Identity & Contemporary Ethics',
        summary: 'Preparing teens to navigate school and modern life with confidence.',
        topics: [
          'Evidences of faith & answering common doubts',
          'Digital ethics, friendships & time stewardship',
          'Overview of Islamic civilization & scholars',
        ],
      },
    ],
    whyChoosePoints: [
      'Warm, conversational English explanations suited to kids in USA, UK, Canada & Australia.',
      'Open, judgment-free Q&A space for teens to ask real questions.',
      'Can be combined seamlessly with Quran reading in the same weekly schedule.',
    ],
    whoIsItFor: [
      {
        title: 'School-Age Kids (5–12)',
        detail: 'Alternative or supplement to weekend Islamic school with 1-on-1 focus.',
      },
      {
        title: 'Teenagers (13–17)',
        detail: 'Thoughtful mentorship on faith, purpose, and practical worship.',
      },
      {
        title: 'New Muslims',
        detail: 'Clear, structured foundation in Aqeedah, Salah, and daily Sunnah.',
      },
    ],
    seoTitle: 'Online Islamic Studies Classes for Kids & Teens (8 Levels) | Alfurqan Academy',
    seoDescription:
      'Structured 8-level online Islamic Studies covering Fiqh, Aqeedah, Seerah, Hadith & Akhlaq for kids and teens worldwide. Try 2 free classes.',
  },
  {
    id: 'arabic-grammar',
    number: 5,
    arabicTitle: 'النَّحْوُ وَالصَّرْفُ الْعَرَبِيّ',
    title: 'Arabic Grammar (Nahw & Sarf)',
    category: ['arabic'],
    audience: 'Teens & Adults',
    format: 'Live 1-on-1 · Classical & Quranic',
    durationNote: 'Beginner to Advanced Texts',
    description:
      'Systematic mastery of Arabic syntax (Nahw), morphology (Sarf), sentence structure, and case endings (I’rab) applied directly to Quranic and Hadith texts.',
    heroSubheadline:
      'Master Nahw and Sarf through clear English diagrams, pen-tablet sentence trees, and direct Quranic examples.',
    outcome: 'Confident grammatical analysis (I’rab) of Arabic sentences & verses',
    highlights: [
      'Ism, Fi’l & Harf grammatical foundations',
      'Sarf verb conjugation tables (10+ forms)',
      'Applied Quranic I’rab & classical primer texts',
    ],
    modules: [
      {
        code: 'Module 01',
        title: 'Foundations of Nahw (Syntax)',
        summary: 'Nominal vs. verbal sentences, cases, and grammatical states.',
        topics: [
          'Marfu’, Mansub & Majrur endings explained clearly',
          'Mubtada-Khabar, Idafah & adjective phrases',
          'Inna & Kana sisters in Quranic verses',
        ],
      },
      {
        code: 'Module 02',
        title: 'Essentials of Sarf (Morphology)',
        summary: 'Unlocking verb patterns, roots, and derived nouns.',
        topics: [
          'Past, present, command & negated verbs',
          'Augmented verb forms (Abwab II–X)',
          'Active/passive participles & weak letters',
        ],
      },
      {
        code: 'Module 03',
        title: 'Applied I’rab & Classical Texts',
        summary: 'Guided reading of Al-Ajurrumiyyah, Madinah Books, and Quran passages.',
        topics: [
          'Live sentence parsing on digital whiteboard',
          'Subtle rhetorical shifts in Quranic grammar',
          'Independent reading without vowel marks',
        ],
      },
    ],
    whyChoosePoints: [
      'Eliminates dry rote memorization—every rule is drawn visually and applied immediately.',
      'Taught by IIUI and Wifaq ul Madaris graduates fluent in English grammar parallels.',
      'Ideal companion to university Arabic or Islamic Studies courses.',
    ],
    whoIsItFor: [
      {
        title: 'Serious Students of Knowledge',
        detail: 'Build the grammatical keys to read classical Tafsir and Hadith directly.',
      },
      {
        title: 'University & High School Learners',
        detail: 'Excel in academic Arabic exams with 1-on-1 tutoring.',
      },
      {
        title: 'Understand Quran Graduates',
        detail: 'Take the next step from vocabulary into full grammatical mastery.',
      },
    ],
    seoTitle: 'Online Arabic Grammar (Nahw & Sarf) 1-on-1 Classes | Alfurqan Academy',
    seoDescription:
      'Learn Arabic Grammar (Nahw & Sarf) and Quranic I’rab online 1-on-1 with visual Digital Pen Tablet diagrams. Book 2 free trials.',
  },
  {
    id: 'spoken-arabic',
    number: 6,
    arabicTitle: 'الْعَرَبِيَّةُ الْمُعَاصِرَةُ وَالْمُحَادَثَة',
    title: 'Modern Standard & Spoken Arabic',
    category: ['arabic'],
    audience: 'Kids, Teens & Adults',
    format: 'Live 1-on-1 · Conversational',
    durationNote: 'Beginner to Fluent Speaker',
    description:
      'Practical listening, speaking, reading, and everyday conversation in Modern Standard Arabic (Fusha) for travel, work, study, and family communication.',
    heroSubheadline:
      'Build real conversational confidence in Modern Standard Arabic through guided 1-on-1 speaking practice from lesson one.',
    outcome: 'Practical spoken fluency, listening comprehension & writing skills',
    highlights: [
      'Real-life dialogues & pronunciation coaching',
      'Al-Arabiyyah Bayna Yadayk / Madinah curriculum',
      'Balanced listening, speaking, reading & writing',
    ],
    modules: [
      {
        code: 'Stage 01',
        title: 'Everyday Greetings & Core Dialogues',
        summary: 'Start speaking immediately with practical phrases and vocabulary.',
        topics: [
          'Introductions, family, home & daily routines',
          'Numbers, time, weather & polite expressions',
          'Pronunciation & natural rhythm',
        ],
      },
      {
        code: 'Stage 02',
        title: 'Situational Fluency & Reading',
        summary: 'Navigate travel, shopping, study, and community conversations.',
        topics: [
          'Airport, restaurant, doctor & masjid dialogues',
          'Short story reading & comprehension',
          'Forming spontaneous questions and replies',
        ],
      },
      {
        code: 'Stage 03',
        title: 'Expressive Fusha Conversation',
        summary: 'Discuss ideas, current topics, and Islamic themes comfortably.',
        topics: [
          'Media & modern Fusha vocabulary',
          'Guided 1-on-1 debate and storytelling',
          'Written composition feedback',
        ],
      },
    ],
    whyChoosePoints: [
      'In a 1-on-1 class, you speak for 50%+ of every session—no hiding in a big classroom.',
      'Tailored pace for kids, expat families, or professionals.',
      'Blends modern speaking fluency with clean Fusha foundations.',
    ],
    whoIsItFor: [
      {
        title: 'Professionals & Travelers',
        detail: 'Preparing for work, Hajj/Umrah, or relocation to the Middle East.',
      },
      {
        title: 'Parents & Kids',
        detail: 'Raise children comfortable speaking and reading authentic Arabic.',
      },
      {
        title: 'Language Enthusiasts',
        detail: 'Learn Fusha systematically with structured feedback.',
      },
    ],
    seoTitle: 'Online Spoken Arabic & Modern Standard Arabic Classes | Alfurqan Academy',
    seoDescription:
      'Speak Modern Standard Arabic confidently with 1-on-1 live conversation practice and structured lessons. Book 2 free trial classes.',
  },
  {
    id: 'salah-understanding',
    number: 7,
    arabicTitle: 'تَعَلُّمُ الصَّلَاةِ بِفَهْمٍ كَامِل',
    title: 'Salah With Complete Understanding',
    category: ['islamic', 'short'],
    isShortCourse: true,
    audience: 'Kids (6+), Reverts & Adults',
    format: 'Short Intensive · 1-on-1',
    durationNote: '4–8 Weeks Short Course',
    description:
      'A focused short course teaching complete Wudu, step-by-step prayer postures, accurate Arabic pronunciation, and exact English meaning of every Salah recitation.',
    heroSubheadline:
      'Learn how to perform Wudu and all five daily prayers accurately while understanding every phrase you recite.',
    outcome: 'Confident, accurate Salah with full understanding & Khushu',
    highlights: [
      'Step-by-step Wudu, Ghusl & Tayammum essentials',
      'Every Takbir, Tasbih, Tashahhud & Durood checked',
      'Meaning of Surah Al-Fatihah & short Surahs',
    ],
    modules: [
      {
        code: 'Week 01–02',
        title: 'Purification & Prayer Foundations',
        summary: 'Master Wudu, Qiblah, prayer times, and physical postures.',
        topics: [
          'Practical demonstration of Wudu & invalidators',
          'Qiyam, Ruku, Sujood & Jalsah etiquette',
          'Conditions and pillars of valid Salah',
        ],
      },
      {
        code: 'Week 03–04',
        title: 'Recitations & Meanings',
        summary: 'Pronounce and understand Sana, Fatihah, Tashahhud & Qunoot.',
        topics: [
          'Tajweed correction on Surah Al-Fatihah',
          'Word-by-word English meaning of Tashahhud & Salawat',
          'Post-Salah Sunnah Adhkar',
        ],
      },
    ],
    whyChoosePoints: [
      'Ideal quick-win course for kids starting prayer or reverts learning from scratch.',
      'Includes printable Salah reference cards and audio revision.',
      'Gentle, encouraging 1-on-1 correction of Arabic recitations.',
    ],
    whoIsItFor: [
      {
        title: 'Children Ages 6–12',
        detail: 'Learn proper prayer habits and meanings before habits solidify.',
      },
      {
        title: 'New Muslims (Reverts)',
        detail: 'Step-by-step private guidance without feeling overwhelmed.',
      },
      {
        title: 'Adults Refreshing Salah',
        detail: 'Check your pronunciation and deepen focus during prayer.',
      },
    ],
    seoTitle: 'Learn Salah With Complete Understanding Online | Alfurqan Academy',
    seoDescription:
      'Short 1-on-1 online course covering Wudu, Salah steps, Arabic pronunciation, and complete English meanings. Book 2 free trials.',
  },
  {
    id: 'asma-ul-husna',
    number: 8,
    arabicTitle: 'أَسْمَاءُ اللَّهِ الْحُسْنَى',
    title: 'Asma-ul-Husna (99 Names of Allah)',
    category: ['islamic', 'short'],
    isShortCourse: true,
    audience: 'Kids, Families & Adults',
    format: 'Short Course · 1-on-1',
    durationNote: '6–10 Weeks Short Course',
    description:
      'Learn, memorize, and reflect upon the 99 Beautiful Names of Allah in authentic Uthmani script—understanding how to call upon Allah by His Names in daily dua.',
    heroSubheadline:
      'Know your Creator deeply by learning the pronunciation, meaning, and spiritual reflection of all 99 Names of Allah.',
    outcome: 'Memorization & heart-connected reflection on the 99 Names of Allah',
    highlights: [
      'Accurate Arabic pronunciation of all 99 Names',
      'Quranic verses & stories illustrating each Name',
      'Practical application in personal Duas',
    ],
    modules: [
      {
        code: 'Part 01',
        title: 'Names of Mercy, Love & Provision',
        summary: 'Reflect on Ar-Rahman, Ar-Rahim, Al-Wadud, Ar-Razzaq & Al-Ghaffar.',
        topics: [
          'Proper vowel and Shaddah pronunciation',
          'How Allah’s mercy appears in daily life',
          'Using specific Names in personal supplication',
        ],
      },
      {
        code: 'Part 02',
        title: 'Names of Majesty, Wisdom & Protection',
        summary: 'Complete all 99 Names with cumulative memory review.',
        topics: [
          'Al-Malik, Al-Hakim, Al-Hafiz & Al-Wakeel',
          'Trusting Allah (Tawakkul) through His attributes',
          'Family memorization certificate',
        ],
      },
    ],
    whyChoosePoints: [
      'Strengthens love and awe of Allah in both children and adults.',
      'Short, uplifting lessons easy to fit alongside main Quran study.',
      'Guided memorization drills with Digital Pen Tablet notes.',
    ],
    whoIsItFor: [
      {
        title: 'Kids & Families',
        detail: 'Memorable, heart-warming stories connecting children to Allah.',
      },
      {
        title: 'Adults Seeking Spiritual Growth',
        detail: 'Deepen Dua and Tafakkur through knowing Allah’s attributes.',
      },
    ],
    seoTitle: 'Asma-ul-Husna (99 Names of Allah) Short Course | Alfurqan Academy',
    seoDescription:
      'Memorize and understand the 99 Names of Allah in 1-on-1 online lessons with Tajweed pronunciation and Quranic reflection.',
  },
  {
    id: 'masnoon-duas',
    number: 9,
    arabicTitle: 'الْأَدْعِيَةُ الْمَسْنُونَةُ وَالْأَذْكَار',
    title: 'Daily Supplications & Masnoon Duas',
    category: ['islamic', 'short'],
    isShortCourse: true,
    audience: 'Kids (4+) & Adults',
    format: 'Short Course · 1-on-1',
    durationNote: '4–8 Weeks Short Course',
    description:
      'Memorize 40+ essential Prophetic supplications for waking up, eating, traveling, entering the Masjid, morning/evening Adhkar, and protection—with Tajweed and meaning.',
    heroSubheadline:
      'Turn everyday routines into acts of worship by memorizing authentic Sunnah Duas with accurate pronunciation and meaning.',
    outcome: 'Confident daily recall of 40+ authentic Sunnah Duas & Adhkar',
    highlights: [
      'Morning & evening Adhkar (Hisn al-Muslim)',
      'Duas for eating, sleeping, travel & anxiety',
      'Child-friendly habit tracker & English meaning',
    ],
    modules: [
      {
        code: 'Module 01',
        title: 'Home, Meal & Travel Duas',
        summary: 'Essential daily routine supplications for children and families.',
        topics: [
          'Waking up, dressing, mirror & leaving home',
          'Before/after eating & entering/leaving Masjid',
          'Boarding transport & seeking beneficial knowledge',
        ],
      },
      {
        code: 'Module 02',
        title: 'Morning, Evening & Protection Adhkar',
        summary: 'Fortify daily life with authentic Prophetic remembrances.',
        topics: [
          'Ayat al-Kursi & Three Quls routine',
          'Sayyidul Istighfar & Dua for parents',
          'Duas for ease, gratitude & peace of heart',
        ],
      },
    ],
    whyChoosePoints: [
      'Corrects common mispronunciations so Duas are recited cleanly.',
      'Immediate daily practice at home reinforces every lesson.',
      'Great starter short course for younger kids ages 4–8.',
    ],
    whoIsItFor: [
      {
        title: 'Young Children (Ages 4–10)',
        detail: 'Build joyful Islamic daily habits from early childhood.',
      },
      {
        title: 'Adults & Parents',
        detail: 'Learn authentic Adhkar and teach them naturally at home.',
      },
    ],
    seoTitle: 'Daily Supplications & Masnoon Duas Course | Alfurqan Academy',
    seoDescription:
      'Learn 40+ authentic Masnoon Duas and morning/evening Adhkar with Tajweed pronunciation and meaning in 1-on-1 online classes.',
  },
];

export const TESTIMONIALS = [
  {
    id: 'rev-1',
    track: 'Noorani Qaida & Quran Reading',
    outcome: 'Completed Qaida in 4 months',
    quote:
      'My 7-year-old son went from not recognizing Arabic letters to reading Juz Amma smoothly with Tajweed. Having the teacher write live on the screen tablet kept him engaged every single session.',
    author: 'Sister Amina K. — Chicago, USA',
    source: 'Verified Parent Review · Google',
  },
  {
    id: 'rev-2',
    track: 'Female Tajweed & Hifz Track',
    outcome: 'Memorized 4 Juz with Ustadha Shazia',
    quote:
      'Finding an English-fluent female Hafizah who teaches with real patience made all the difference for my daughter and me. The 10% family discount also made it easy to enroll both of us.',
    author: 'Sister Maryam R. — London, UK',
    source: 'Verified Student Review · Facebook',
  },
  {
    id: 'rev-3',
    track: 'Understand Quran & Arabic Grammar',
    outcome: 'Improved Khushu in Salah',
    quote:
      'I could read the Quran for years without knowing what I was saying in prayer. After three levels of Understand Quran with Ustadh Usman, Salah feels completely different.',
    author: 'Brother Tariq M. — Toronto, Canada',
    source: 'Verified Adult Learner · Google',
  },
  {
    id: 'rev-4',
    track: 'Islamic Studies & Masnoon Duas',
    outcome: 'Consistent after-school schedule',
    quote:
      'Rescheduling around school holidays in Sydney has been effortless, and the parent portal lets us see every lesson covered and homework assigned.',
    author: 'Brother Bilal S. — Sydney, Australia',
    source: 'Verified Parent Review · Facebook',
  },
];

export const FAQS = [
  {
    id: 'faq-trial',
    question: 'Do you offer free trial classes?',
    answer:
      'Yes. We arrange 2 free 1-on-1 trial classes with no credit card required so you can experience our teaching method and digital pen tablet instruction before enrolling.',
  },
  {
    id: 'faq-pricing',
    question: 'How much do your monthly plans cost?',
    answer:
      'Our 30-minute 1-on-1 monthly plans start at $35/month (2 days/week), $45/month (3 days/week), $60/month (4 days/week), and $70/month (5 days/week), with a 10% family discount for siblings.',
  },
  {
    id: 'faq-female',
    question: 'Are female Quran teachers available?',
    answer:
      'Yes. We have experienced, English-fluent female teachers (such as Fozia Naureen, Shazia Naureen, and Sofia Ashfaq) dedicated to sisters and children.',
  },
  {
    id: 'faq-software',
    question: 'What software or application is used for online classes?',
    answer:
      'Classes are conducted live 1-on-1 via Zoom, Microsoft Teams, or Google Meet using our Digital Pen Tablet Teaching Method.',
  },
  {
    id: 'faq-makeup',
    question: 'What happens if my child misses a class due to school or illness?',
    answer:
      'Simply message your coordinator or teacher ahead of time and we will happily reschedule or provide a free make-up class at a convenient slot.',
  },
  {
    id: 'faq-age',
    question: 'What is the minimum age to begin, and do you teach adults?',
    answer:
      'Children typically begin Noorani Qaida and Masnoon Duas around age 4–5. We also teach many adult beginners, working professionals, and reverts in private 1-on-1 sessions.',
  },
];
