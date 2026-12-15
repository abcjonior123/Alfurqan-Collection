export interface FeaturedTeacherReview {
  id: string;
  authorName: string;
  location: string;
  rating: number;
  courseTitle: string;
  quote: string;
  verifiedDate: string;
}

export interface FeaturedTeacherDemoVideo {
  id: string;
  courseId?: string;
  courseTitle: string;
  title: string;
  durationLabel: string;
  mediaUrl: string;
  mediaType: 'video' | 'audio' | 'youtube' | 'sample';
  description?: string;
}

export interface FeaturedTeacherMediaSample {
  title: string;
  surahLabel: string;
  mediaUrl: string;
  mediaType: 'audio' | 'video' | 'youtube' | 'sample';
  durationLabel: string;
  description?: string;
}

export interface FeaturedTeacherProfile {
  id: string;
  slug: string;
  portalUserId?: string;
  isFounder: boolean;
  priorityOrder: number;
  active: boolean;
  name: string;
  initials: string;
  title: string;
  headline: string;
  gender: 'male' | 'female';
  photoUrl?: string;
  credentials: string;
  yearsExperience: number;
  studentsTaught: number;
  rating: number;
  reviewCount: number;
  ratingSummary: string;
  languages: string[];
  courseIds: string[];
  specialties: string[];
  bio: string;
  methodology: string;
  achievements: string[];
  tilawatSample: FeaturedTeacherMediaSample;
  courseDemos: FeaturedTeacherDemoVideo[];
  hourlyRatesByCurrency: Record<string, number>;
  timezone: string;
  availableSlotsByDay: Record<string, string[]>;
  reviews: FeaturedTeacherReview[];
  updatedAt: string;
}

export interface FeaturedTeacherTrialBooking {
  id: string;
  referenceId: string;
  teacherId: string;
  teacherSlug: string;
  teacherName: string;
  isFounder: boolean;
  studentName: string;
  email: string;
  phone: string;
  weeklyHours: number;
  selectedDateIso: string;
  selectedTimeSlotStudent: string;
  studentTimezone: string;
  selectedTimeSlotTeacher: string;
  teacherTimezone: string;
  currencyCode: string;
  hourlyRateQuoted: number;
  status: 'Pending' | 'Confirmed' | 'Converted' | 'Archived';
  convertedStudentId?: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export const SEED_FEATURED_TEACHERS: FeaturedTeacherProfile[] = [
  {
    id: 'ft-founder-usman',
    slug: 'muhammad-usman',
    isFounder: true,
    priorityOrder: 1,
    active: true,
    name: 'Muhammad Usman',
    initials: 'MU',
    title: 'Founder & Principal Educator',
    headline:
      'Direct 1-on-1 mentorship with the Founder of Alfurqan Academy (est. 2016) for Quran Tajweed, Understand Quran, and classical Arabic.',
    gender: 'male',
    credentials:
      'Hafiz-ul-Quran · BA (Hons) Islamic Studies (IIUI) · Wifaq ul Madaris Al-Arabia',
    yearsExperience: 10,
    studentsTaught: 680,
    rating: 4.99,
    reviewCount: 148,
    ratingSummary: '4.99 / 5.0 · Consistently rated for clarity, patience, and deep Arabic insight',
    languages: ['English (Fluent)', 'Arabic (Classical & Quranic)', 'Urdu'],
    courseIds: ['quran-reading', 'understand-quran', 'arabic-grammar', 'quran-memorization', 'islamic-studies'],
    specialties: [
      'Tajweed & Makharij Mastery',
      'Understand Quran (Word-by-Word)',
      'Arabic Grammar (Nahw & Sarf)',
      'Executive & Adult 1-on-1 Coaching',
    ],
    bio: 'Muhammad Usman founded Alfurqan Academy in April 2016 with a clear mission: to give families in the USA, UK, Canada, Singapore, Australia, and Europe access to authentic, English-fluent Quranic scholarship without cultural barriers or rushed lessons. Over the past decade, he has personally coached more than 680 working professionals, university students, reverts, and youth through fluent Mushaf recitation, direct comprehension of Salah, and classical Arabic syntax.',
    methodology:
      'Every private 1-on-1 session uses our live Digital Pen Tablet whiteboard so you watch exact Makharij articulation points, colour-coded Tajweed stops, and trilateral Arabic root trees unfold in real time. Adults never feel embarrassed starting from basics, and youth receive structured milestone tracking with clear weekly take-home revision.',
    achievements: [
      'Founded Alfurqan Academy (April 2016) serving 1,200+ families across 20+ countries',
      'Completed Full Hifz-ul-Quran with certified Qira’at & Tajweed Sanad',
      'BA (Hons) Islamic Studies, International Islamic University Islamabad (IIUI)',
      'Curriculum architect for the 5-Level Understand Quran & 200-Level Spoken Arabic Tracks',
    ],
    tilawatSample: {
      title: 'Founder Recitation Sample · Surah Al-Mu’minun & Tajweed Waqf',
      surahLabel: 'Surah Al-Mu’minun (Ayat 1–11)',
      mediaUrl: '',
      mediaType: 'sample',
      durationLabel: '02:15',
      description:
        'Measured Tarteel recitation demonstrating calm breath pacing, clear Ghunnah timing, and balanced Madd durations.',
    },
    courseDemos: [
      {
        id: 'demo-usman-tajweed',
        courseId: 'quran-reading',
        courseTitle: 'Quran Reading with Tajweed',
        title: 'Digital Pen Tablet Tajweed & Makharij Breakdown',
        durationLabel: '04:20',
        mediaUrl: '',
        mediaType: 'sample',
        description:
          'See how heavy vs. light letters and Noon Sakinah rules are illustrated visually on screen during a live 1-on-1 lesson.',
      },
      {
        id: 'demo-usman-understand',
        courseId: 'understand-quran',
        courseTitle: 'Understand Quran',
        title: 'Unlocking Surah Al-Fatihah Through 3-Letter Arabic Roots',
        durationLabel: '05:10',
        mediaUrl: '',
        mediaType: 'sample',
        description:
          'Walk through real-time root extraction so you begin understanding every verse recited in daily prayer.',
      },
      {
        id: 'demo-usman-nahw',
        courseId: 'arabic-grammar',
        courseTitle: 'Arabic Grammar (Nahw & Sarf)',
        title: 'Sentence Trees & Quranic I’rab in Plain English',
        durationLabel: '04:45',
        mediaUrl: '',
        mediaType: 'sample',
        description:
          'Visual grammar diagramming tailored for English speakers without dry memorization.',
      },
    ],
    hourlyRatesByCurrency: {
      USD: 20,
      GBP: 15,
      CAD: 30,
      SGD: 30,
      AUD: 31,
      EUR: 18,
      AED: 74,
    },
    timezone: 'Asia/Karachi',
    availableSlotsByDay: {
      Mon: ['08:00', '09:00', '15:00', '16:00', '19:00', '20:00', '21:00'],
      Tue: ['08:00', '10:00', '15:00', '17:00', '19:00', '20:00', '22:00'],
      Wed: ['09:00', '15:00', '16:00', '18:00', '20:00', '21:00'],
      Thu: ['08:00', '09:00', '16:00', '17:00', '19:00', '21:00', '22:00'],
      Fri: ['15:00', '16:00', '19:00', '20:00'],
      Sat: ['09:00', '10:00', '11:00', '16:00', '17:00', '19:00', '20:00'],
      Sun: ['10:00', '11:00', '16:00', '18:00', '19:00'],
    },
    reviews: [
      {
        id: 'rev-u1',
        authorName: 'Dr. Tariq Mahmood',
        location: 'Toronto, Canada',
        rating: 5,
        courseTitle: 'Understand Quran & Tajweed',
        quote:
          'Studying directly with Ustadh Usman transformed my daily Salah. His ability to explain subtle Arabic root patterns and Tajweed points in crisp English is unmatched.',
        verifiedDate: 'October 2026',
      },
      {
        id: 'rev-u2',
        authorName: 'Omar Al-Mansoor',
        location: 'London, UK',
        rating: 5,
        courseTitle: 'Quran Reading with Tajweed',
        quote:
          'As a working physician in London, I hesitated to fix my recitation as an adult. Within three months of weekly 1-on-1 sessions, my confidence reciting aloud doubled.',
        verifiedDate: 'September 2026',
      },
      {
        id: 'rev-u3',
        authorName: 'Nadia Farooq',
        location: 'Singapore',
        rating: 5,
        courseTitle: 'Arabic Grammar (Nahw & Sarf)',
        quote:
          'My teenage son looks forward to every Saturday morning session. The pen-tablet diagrams make complex Nahw cases click immediately.',
        verifiedDate: 'November 2026',
      },
      {
        id: 'rev-u4',
        authorName: 'Brother Hamza Siddiqui',
        location: 'Chicago, IL · USA',
        rating: 5,
        courseTitle: 'Understand Quran (Word-by-Word)',
        quote:
          'Having live 1-on-1 mentoring directly with the Founder gave our whole family consistency. My wife and I now recognize nearly 70% of Quranic vocabulary in prayer.',
        verifiedDate: 'August 2026',
      },
      {
        id: 'rev-u5',
        authorName: 'Amina & Yusuf Kareem',
        location: 'Sydney, Australia',
        rating: 5,
        courseTitle: 'Tajweed & Makharij Mastery',
        quote:
          'Very punctual with Australian morning slots. Ustadh Usman breaks down complex throat and tongue articulation without ever rushing.',
        verifiedDate: 'July 2026',
      },
      {
        id: 'rev-u6',
        authorName: 'Engr. Bilal Qureshi',
        location: 'Amsterdam, Netherlands',
        rating: 5,
        courseTitle: 'Arabic Grammar & Recitation',
        quote:
          'Exceptional English clarity and genuine sincerity. The recorded pen-tablet notes after each session make weekend review effortless despite a busy work schedule.',
        verifiedDate: 'June 2026',
      },
    ],
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'ft-qari-abdullah',
    slug: 'qari-abdullah-tariq',
    isFounder: false,
    priorityOrder: 2,
    active: true,
    name: 'Qari Abdullah Tariq',
    initials: 'AT',
    title: 'Senior Arabic & Classical Tajweed Scholar',
    headline:
      'Shahadat-ul-Alamiyyah graduate specializing in Spoken Arabic fluency, Classical Nahw, and Tajweed Ijazah preparation.',
    gender: 'male',
    credentials:
      'Shahadat-ul-Alamiyyah (MA Arabic & Islamic Sciences) · Certified Qira’at & Tajweed Scholar',
    yearsExperience: 9,
    studentsTaught: 430,
    rating: 4.96,
    reviewCount: 94,
    ratingSummary: '4.96 / 5.0 · Praised by UK, US & Singapore families for structured Fusha Arabic',
    languages: ['English (Fluent)', 'Arabic (Spoken & Classical)', 'Urdu'],
    courseIds: ['spoken-arabic', 'arabic-grammar', 'islamic-studies', 'quran-reading'],
    specialties: [
      'Modern Standard & Spoken Arabic',
      'Arabic Grammar (Nahw & Sarf)',
      'Advanced Tajweed Correction',
      '8-Level Youth Islamic Studies',
    ],
    bio: 'Qari Abdullah Tariq has guided over 430 English-speaking students in North America, Europe, and Southeast Asia to converse confidently in Modern Standard Arabic while mastering classical Quranic recitation. His dual training in Islamic jurisprudence and applied Arabic pedagogy makes him an ideal mentor for ambitious teens and adult learners.',
    methodology:
      'Sessions combine 50% active student speaking practice with live whiteboard sentence analysis and recorded pronunciation feedback—building spontaneous Arabic recall from the very first week.',
    achievements: [
      '8-year traditional Alamiyyah degree in Arabic Literature, Hadith & Fiqh',
      'Mentored 120+ adult professionals in conversational Modern Standard Arabic',
      'Specialist in Al-Arabiyyah Bayna Yadayk & Madinah Arabic series',
    ],
    tilawatSample: {
      title: 'Tilawat & Maqam Demonstration · Surah Ar-Rahman',
      surahLabel: 'Surah Ar-Rahman (Ayat 1–16)',
      mediaUrl: '',
      mediaType: 'sample',
      durationLabel: '02:05',
      description: 'Crisp articulation of throat letters and balanced rhythmic Tajweed.',
    },
    courseDemos: [
      {
        id: 'demo-abdullah-arabic',
        courseId: 'spoken-arabic',
        courseTitle: 'Modern Standard & Spoken Arabic',
        title: 'Live Conversational Fusha Coaching Preview',
        durationLabel: '03:50',
        mediaUrl: '',
        mediaType: 'sample',
        description:
          'Watch a step-by-step guided dialogue showing how beginners start forming real Arabic sentences in week one.',
      },
      {
        id: 'demo-abdullah-fiqh',
        courseId: 'islamic-studies',
        courseTitle: 'Islamic Studies (8 Levels)',
        title: 'Youth Seerah & Practical Fiqh Discussion',
        durationLabel: '04:15',
        mediaUrl: '',
        mediaType: 'sample',
        description:
          'Thoughtful, relatable explanation tailored for kids and teens growing up in Western schools.',
      },
    ],
    hourlyRatesByCurrency: {
      USD: 15,
      GBP: 12,
      CAD: 21,
      SGD: 21,
      AUD: 23,
      EUR: 14,
      AED: 55,
    },
    timezone: 'Asia/Karachi',
    availableSlotsByDay: {
      Mon: ['07:00', '08:00', '14:00', '15:00', '18:00', '19:00', '21:00'],
      Tue: ['07:00', '09:00', '14:00', '16:00', '18:00', '20:00', '21:00'],
      Wed: ['08:00', '15:00', '16:00', '19:00', '20:00', '22:00'],
      Thu: ['07:00', '08:00', '14:00', '17:00', '18:00', '20:00'],
      Fri: ['14:00', '15:00', '18:00', '19:00', '21:00'],
      Sat: ['08:00', '09:00', '15:00', '16:00', '18:00', '19:00'],
      Sun: ['09:00', '10:00', '15:00', '17:00', '19:00'],
    },
    reviews: [
      {
        id: 'rev-a1',
        authorName: 'Imran Qureshi',
        location: 'Austin, TX · USA',
        rating: 5,
        courseTitle: 'Spoken Arabic & Grammar',
        quote:
          'Before studying with Qari Abdullah, Arabic grammar felt overwhelming. His structured English explanations and speaking drills gave me real momentum.',
        verifiedDate: 'October 2026',
      },
      {
        id: 'rev-a2',
        authorName: 'Hisham Al-Khatib',
        location: 'Berlin, Germany',
        rating: 5,
        courseTitle: 'Islamic Studies & Tajweed',
        quote:
          'Punctual, patient, and genuinely invests in our two sons’ confidence as young European Muslims.',
        verifiedDate: 'August 2026',
      },
      {
        id: 'rev-a3',
        authorName: 'Dr. Salman Raza',
        location: 'Birmingham, UK',
        rating: 5,
        courseTitle: 'Modern Standard Arabic',
        quote:
          'After four months of Fusha coaching, I comfortably held basic conversations during my recent trip to Riyadh and understood Friday khutbahs.',
        verifiedDate: 'November 2026',
      },
      {
        id: 'rev-a4',
        authorName: 'Zayd & Sami Al-Harbi',
        location: 'Vancouver, Canada',
        rating: 5,
        courseTitle: 'Advanced Tajweed & Grammar',
        quote:
          'He keeps teenagers engaged using live quizzes and practical examples instead of dry rote memorization.',
        verifiedDate: 'September 2026',
      },
      {
        id: 'rev-a5',
        authorName: 'Farhan & Noor Aziz',
        location: 'Singapore',
        rating: 5,
        courseTitle: 'Youth Islamic Studies (8 Levels)',
        quote:
          'Outstanding mentor for youth identity. Our 13-year-old asks deep questions about Seerah and gets thoughtful, authentic answers every week.',
        verifiedDate: 'July 2026',
      },
      {
        id: 'rev-a6',
        authorName: 'Yusuf Patel',
        location: 'Perth, Australia',
        rating: 5,
        courseTitle: 'Classical Nahw & Sarf',
        quote:
          'Qari Abdullah bridges classical Arabic texts cleanly for English-speaking adults. Truly one of the finest instructors we have studied with.',
        verifiedDate: 'June 2026',
      },
    ],
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'ft-ustadha-fozia',
    slug: 'ustadha-fozia-naureen',
    isFounder: false,
    priorityOrder: 3,
    active: true,
    name: 'Ustadha Fozia Naureen',
    initials: 'FN',
    title: 'Senior Female Alimah & Kids Tajweed Specialist',
    headline:
      'Dedicated female scholar guiding sisters and children ages 4–14 through Noorani Qaida, Makharij phonetics, and fluent Quran reading.',
    gender: 'female',
    credentials:
      'Alimah · Certified Female Tajweed & Noorani Qaida Specialist · 8+ Years Online Teaching',
    yearsExperience: 8,
    studentsTaught: 390,
    rating: 4.97,
    reviewCount: 112,
    ratingSummary: '4.97 / 5.0 · #1 choice for mothers, daughters & sisters in UK, USA & Australia',
    languages: ['English (Fluent)', 'Urdu', 'Quranic Arabic'],
    courseIds: ['quran-reading', 'salah-understanding', 'masnoon-duas', 'islamic-studies'],
    specialties: [
      'Noorani Qaida & Phonics (Kids 4–12)',
      'Sisters Tajweed & Makharij',
      'Salah & Masnoon Duas',
      'Adult Female Beginners & Reverts',
    ],
    bio: 'Ustadha Fozia Naureen brings warmth, gentle encouragement, and precision Tajweed instruction to sisters and young children worldwide. Mothers consistently highlight how quickly even shy 5-year-olds bond with her engaging pen-tablet lessons, while adult sisters appreciate her calm, private, zero-judgment coaching.',
    methodology:
      'Uses colour-coded Digital Pen Tablet highlighting, positive weekly milestone praise, and bite-sized revision cues so young learners finish Noorani Qaida cleanly without rote guesswork.',
    achievements: [
      'Certified Alimah with specialized Ijazah training in Hafs ‘an ‘Asim Tajweed',
      'Successfully transitioned 250+ children from Alif-Baa to fluent Mushaf reading',
      'Trusted female mentor for adult female reverts across the UK, US, and Canada',
    ],
    tilawatSample: {
      title: 'Gentle Educational Recitation · Surah Al-Fatihah & Short Surahs',
      surahLabel: 'Surah Al-Fatihah & Al-Ikhlas (Teaching Pace)',
      mediaUrl: '',
      mediaType: 'sample',
      durationLabel: '01:55',
      description:
        'Clear, measured child-friendly pronunciation showing exact Madd and Qalqalah articulation.',
    },
    courseDemos: [
      {
        id: 'demo-fozia-qaida',
        courseId: 'quran-reading',
        courseTitle: 'Noorani Qaida & Kids Tajweed',
        title: 'How Children Learn Makharij & Harakat Joyfully',
        durationLabel: '03:45',
        mediaUrl: '',
        mediaType: 'sample',
        description:
          'Interactive tablet exercises keeping kids ages 4–10 focused for the entire 1-on-1 class.',
      },
      {
        id: 'demo-fozia-salah',
        courseId: 'salah-understanding',
        courseTitle: 'Salah With Complete Understanding',
        title: 'Teaching Surah Al-Fatihah Accuracy to Sisters & Kids',
        durationLabel: '03:20',
        mediaUrl: '',
        mediaType: 'sample',
        description: 'Common mistakes in prayer fixed gently in 1-on-1 private sessions.',
      },
    ],
    hourlyRatesByCurrency: {
      USD: 15,
      GBP: 12,
      CAD: 21,
      SGD: 21,
      AUD: 23,
      EUR: 14,
      AED: 55,
    },
    timezone: 'Asia/Karachi',
    availableSlotsByDay: {
      Mon: ['09:00', '10:00', '14:00', '15:00', '17:00', '19:00', '20:00'],
      Tue: ['09:00', '11:00', '14:00', '16:00', '18:00', '19:00', '21:00'],
      Wed: ['09:00', '10:00', '15:00', '16:00', '18:00', '20:00'],
      Thu: ['09:00', '10:00', '14:00', '17:00', '19:00', '20:00'],
      Fri: ['09:00', '15:00', '17:00', '19:00'],
      Sat: ['09:00', '10:00', '11:00', '15:00', '16:00', '18:00'],
      Sun: ['10:00', '11:00', '15:00', '17:00', '18:00'],
    },
    reviews: [
      {
        id: 'rev-f1',
        authorName: 'Sister Amina Khan',
        location: 'Chicago, IL · USA',
        rating: 5,
        courseTitle: 'Noorani Qaida & Quran Reading',
        quote:
          'Ustadha Fozia was extraordinarily patient with my 6-year-old daughter. She finished Qaida cleanly in four months and looks forward to class every week.',
        verifiedDate: 'November 2026',
      },
      {
        id: 'rev-f2',
        authorName: 'Sister Zainab R.',
        location: 'Melbourne, Australia',
        rating: 5,
        courseTitle: 'Sisters Tajweed Coaching',
        quote:
          'As a revert, I was nervous reading Arabic aloud. Ustadha Fozia created such a supportive space that my fear disappeared in the very first trial.',
        verifiedDate: 'October 2026',
      },
      {
        id: 'rev-f3',
        authorName: 'Sister Yasmin Malik',
        location: 'London, UK',
        rating: 5,
        courseTitle: 'Kids Noorani Qaida & Makharij',
        quote:
          'My 5-year-old son used to lose focus within ten minutes on other platforms, yet he genuinely waits for Ustadha Fozia’s pen-tablet star rewards.',
        verifiedDate: 'September 2026',
      },
      {
        id: 'rev-f4',
        authorName: 'Sister Huda Al-Sharif',
        location: 'Ottawa, Canada',
        rating: 5,
        courseTitle: 'Salah & Masnoon Duas',
        quote:
          'Both of my daughters now perform Wudu and Salah carefully while understanding every Surah and Du’a they recite.',
        verifiedDate: 'August 2026',
      },
      {
        id: 'rev-f5',
        authorName: 'Dr. Safiyyah Hassan',
        location: 'Singapore',
        rating: 5,
        courseTitle: 'Sisters Mushaf Fluency',
        quote:
          'Her feedback on heavy letters and Ghunnah timing transformed my confidence reciting Surah Al-Kahf every Friday.',
        verifiedDate: 'July 2026',
      },
      {
        id: 'rev-f6',
        authorName: 'Sister Fatima Zahra',
        location: 'Dublin, Ireland',
        rating: 5,
        courseTitle: 'Noorani Qaida & Reading',
        quote:
          'Gentle, disciplined, and deeply reliable with European timezones. We recommend Ustadha Fozia to every Muslim family in our community.',
        verifiedDate: 'June 2026',
      },
    ],
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'ft-hafiz-bilal',
    slug: 'hafiz-muhammad-bilal',
    isFounder: false,
    priorityOrder: 4,
    active: true,
    name: 'Hafiz Muhammad Bilal',
    initials: 'MB',
    title: 'Senior Hifz & Mushaf Fluency Mentor',
    headline:
      'Structured Sabaq, Sabqi, and Manzil memorization coach helping school-aged boys and working adults retain the Quran effortlessly.',
    gender: 'male',
    credentials:
      'Hafiz-ul-Quran · Certified Qari & Tajweed Coach · 8 Years International Hifz Mentoring',
    yearsExperience: 8,
    studentsTaught: 345,
    rating: 4.94,
    reviewCount: 86,
    ratingSummary: '4.94 / 5.0 · Known for airtight Hifz retention without overwhelming students',
    languages: ['English (Fluent)', 'Urdu', 'Quranic Arabic'],
    courseIds: ['quran-memorization', 'quran-reading', 'salah-understanding'],
    specialties: [
      'Full 30-Juz & Juz Amma Hifz',
      'Sabaq / Sabqi / Manzil Retention',
      'Tajweed Fluency Polish',
      'After-School Youth Mentoring',
    ],
    bio: 'Hafiz Muhammad Bilal specializes in turning scattered memorization attempts into sustainable daily mastery. Over 8 years of teaching students across North America, the UK, and Singapore, he has refined an encouraging after-school retention routine that lets students thrive in academic school while memorizing Surah after Surah with lasting recall.',
    methodology:
      'Applies strict 3-tier Sabaq (new lines), Sabqi (last 7 days), and Manzil (cumulative Juz) tracking, eliminating forgotten verses and checking Tajweed before any line is memorized.',
    achievements: [
      'Guided 35+ students to complete full Juz Amma & multi-Juz Hifz tracks',
      'Zero-burnout pacing calibrated around Western school exams and homework',
      'Detailed weekly revision metrics synced directly to the Parent Portal',
    ],
    tilawatSample: {
      title: 'Hifz Cadence & Recitation Sample · Surah Al-Mulk',
      surahLabel: 'Surah Al-Mulk (Ayat 1–8)',
      mediaUrl: '',
      mediaType: 'sample',
      durationLabel: '02:00',
      description: 'Steady Hadr/Tadwir memorization rhythm with crisp Tajweed endings.',
    },
    courseDemos: [
      {
        id: 'demo-bilal-hifz',
        courseId: 'quran-memorization',
        courseTitle: 'Quran Memorization (Hifz)',
        title: 'The Sabaq, Sabqi & Manzil Blueprint Explained',
        durationLabel: '04:05',
        mediaUrl: '',
        mediaType: 'sample',
        description:
          'How 30-minute live sessions build rock-solid memorization alongside full-time school.',
      },
    ],
    hourlyRatesByCurrency: {
      USD: 14,
      GBP: 11,
      CAD: 19,
      SGD: 19,
      AUD: 22,
      EUR: 13,
      AED: 52,
    },
    timezone: 'Asia/Karachi',
    availableSlotsByDay: {
      Mon: ['07:00', '08:00', '15:00', '16:00', '18:00', '20:00', '21:00'],
      Tue: ['07:00', '08:00', '15:00', '17:00', '19:00', '20:00'],
      Wed: ['08:00', '14:00', '16:00', '18:00', '20:00', '21:00'],
      Thu: ['07:00', '09:00', '15:00', '17:00', '19:00', '21:00'],
      Fri: ['14:00', '15:00', '18:00', '20:00'],
      Sat: ['08:00', '10:00', '15:00', '17:00', '19:00'],
      Sun: ['09:00', '11:00', '16:00', '18:00'],
    },
    reviews: [
      {
        id: 'rev-b1',
        authorName: 'Brother Faisal Ahmed',
        location: 'Mississauga, Canada',
        rating: 5,
        courseTitle: 'After-School Hifz Track',
        quote:
          'Our 11-year-old memorized 6 Juz cleanly while keeping straight A’s at school thanks to Hafiz Bilal’s disciplined yet uplifting pace.',
        verifiedDate: 'October 2026',
      },
      {
        id: 'rev-b2',
        authorName: 'Dr. Adnan Siddiqui',
        location: 'Houston, TX · USA',
        rating: 5,
        courseTitle: 'Adult Hifz & Sabqi Retention',
        quote:
          'As a busy father working full-time, memorizing Surah Yaseen and Juz Amma felt daunting until Hafiz Bilal set up my 20-minute daily revision cycle.',
        verifiedDate: 'November 2026',
      },
      {
        id: 'rev-b3',
        authorName: 'Brother Tariq & Family',
        location: 'Manchester, UK',
        rating: 5,
        courseTitle: 'Juz Amma & Tajweed Polish',
        quote:
          'His weekly Sabaq, Sabqi, and Manzil tracker keeps us updated every Sunday without having to hover over our son.',
        verifiedDate: 'September 2026',
      },
      {
        id: 'rev-b4',
        authorName: 'Sister Salma Hussain',
        location: 'Singapore',
        rating: 5,
        courseTitle: 'Teen Hifz Mentoring',
        quote:
          'Hafiz Bilal connects wonderfully with teenage boys—firm about Makharij accuracy yet encouraging whenever school exams get busy.',
        verifiedDate: 'August 2026',
      },
      {
        id: 'rev-b5',
        authorName: 'Kamran & Ayesha Sheikh',
        location: 'Brisbane, Australia',
        rating: 5,
        courseTitle: 'Full Hifz Track',
        quote:
          'Our son has retained every single page memorized over the last year because Manzil revision is never skipped.',
        verifiedDate: 'July 2026',
      },
      {
        id: 'rev-b6',
        authorName: 'Brother Zeeshan Ali',
        location: 'Munich, Germany',
        rating: 5,
        courseTitle: 'Mushaf Fluency & Memorization',
        quote:
          'Consistent early morning European slots and crystal-clear Tajweed correction before each verse is memorized.',
        verifiedDate: 'June 2026',
      },
    ],
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'ft-ustadha-shazia',
    slug: 'ustadha-shazia-naureen',
    isFounder: false,
    priorityOrder: 5,
    active: true,
    name: 'Ustadha Shazia Naureen',
    initials: 'SN',
    title: 'Senior Female Hafizah & Islamic Studies Mentor',
    headline:
      'Hafizah & MA Islamic Studies graduate empowering sisters and teens with Hifz memorization, Tajweed, and practical Fiqh.',
    gender: 'female',
    credentials:
      'Hafizah-ul-Quran · MA Islamic Studies · 7+ Years Female Hifz & Islamic Upbringing',
    yearsExperience: 7,
    studentsTaught: 315,
    rating: 4.96,
    reviewCount: 79,
    ratingSummary: '4.96 / 5.0 · Cherished by sisters & teen girls across UK, US & Singapore',
    languages: ['English (Fluent)', 'Urdu', 'Arabic'],
    courseIds: ['quran-memorization', 'islamic-studies', 'understand-quran', 'asma-ul-husna'],
    specialties: [
      'Female Hifz & Revision Track',
      'Youth Islamic Studies & Identity',
      'Asma-ul-Husna & Tadabbur',
      'Understand Quran for Sisters',
    ],
    bio: 'Ustadha Shazia Naureen combines complete Hifz-ul-Quran mastery with an MA in Islamic Studies, offering girls and adult sisters a deeply inspiring mentorship experience. Whether guiding a 13-year-old through tough teenage faith questions or coaching mothers on Surah memorization, she brings clarity, warmth, and accountability.',
    methodology:
      'Pairs memorization and Tajweed polish with meaningful reflection on the verses memorized, connecting teen girls to Allah’s Book both verbally and spiritually.',
    achievements: [
      'MA Islamic Studies with distinction in Fiqh & Quranic Sciences',
      'Memorized the entire Quran with structured Ijazah-level revision',
      'Mentored 300+ female learners across London, New York, Sydney, and Singapore',
    ],
    tilawatSample: {
      title: 'Female Recitation & Reflection Sample · Surah Yaseen',
      surahLabel: 'Surah Yaseen (Opening Ayat)',
      mediaUrl: '',
      mediaType: 'sample',
      durationLabel: '02:10',
      description: 'Measured, articulate recitation modeling accurate Madd and stopping rules.',
    },
    courseDemos: [
      {
        id: 'demo-shazia-hifz',
        courseId: 'quran-memorization',
        courseTitle: 'Female Hifz & Islamic Studies',
        title: 'Balanced Sisters Hifz & Youth Identity Session',
        durationLabel: '03:55',
        mediaUrl: '',
        mediaType: 'sample',
        description:
          'How sisters balance home/work/school with joyful daily Quran memorization and Tadabbur.',
      },
    ],
    hourlyRatesByCurrency: {
      USD: 14,
      GBP: 11,
      CAD: 19,
      SGD: 19,
      AUD: 22,
      EUR: 13,
      AED: 52,
    },
    timezone: 'Asia/Karachi',
    availableSlotsByDay: {
      Mon: ['09:00', '11:00', '14:00', '16:00', '18:00', '20:00'],
      Tue: ['10:00', '14:00', '15:00', '17:00', '19:00', '20:00'],
      Wed: ['09:00', '14:00', '16:00', '18:00', '19:00', '21:00'],
      Thu: ['10:00', '11:00', '15:00', '17:00', '19:00', '20:00'],
      Fri: ['10:00', '14:00', '16:00', '18:00'],
      Sat: ['09:00', '10:00', '14:00', '16:00', '18:00'],
      Sun: ['10:00', '11:00', '15:00', '17:00'],
    },
    reviews: [
      {
        id: 'rev-s1',
        authorName: 'Sister Maryam R.',
        location: 'London, UK',
        rating: 5,
        courseTitle: 'Female Tajweed & Hifz Track',
        quote:
          'Finding an English-fluent female Hafizah with real empathy changed everything for my daughter and me. She has memorized 4 Juz with rock-solid confidence.',
        verifiedDate: 'November 2026',
      },
      {
        id: 'rev-s2',
        authorName: 'Sister Samira Javed',
        location: 'New Jersey, USA',
        rating: 5,
        courseTitle: 'Teen Girls Islamic Studies',
        quote:
          'My 14-year-old daughter finally feels confident asking tough questions about faith and modestly balancing Western high school.',
        verifiedDate: 'October 2026',
      },
      {
        id: 'rev-s3',
        authorName: 'Sister Khadija Omar',
        location: 'Calgary, Canada',
        rating: 5,
        courseTitle: 'Understand Quran for Sisters',
        quote:
          'Connecting Tadabbur meanings directly to Hifz verses made memorization deeply spiritual rather than mechanical.',
        verifiedDate: 'September 2026',
      },
      {
        id: 'rev-s4',
        authorName: 'Sister Nurul Huda',
        location: 'Singapore',
        rating: 5,
        courseTitle: 'Asma-ul-Husna & Tadabbur',
        quote:
          'Her MA in Islamic Studies shines through every reflection on Allah’s Beautiful Names and practical daily Du’a.',
        verifiedDate: 'August 2026',
      },
      {
        id: 'rev-s5',
        authorName: 'Sister Layla Darwish',
        location: 'Sydney, Australia',
        rating: 5,
        courseTitle: 'Sisters Hifz Revision',
        quote:
          'I resumed memorizing the Quran after a 6-year break; Ustadha Shazia rebuilt my Manzil without pressure or guilt.',
        verifiedDate: 'July 2026',
      },
      {
        id: 'rev-s6',
        authorName: 'Sister Aisha Benali',
        location: 'Brussels, Belgium',
        rating: 5,
        courseTitle: 'Female Tajweed & Islamic Fiqh',
        quote:
          'Clear English fluency, punctual sessions, and inspiring character role modeling for teenage sisters in Europe.',
        verifiedDate: 'June 2026',
      },
    ],
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

export function sortFeaturedTeachers(
  teachers: FeaturedTeacherProfile[]
): FeaturedTeacherProfile[] {
  return [...teachers].sort((a, b) => {
    if (a.isFounder !== b.isFounder) return a.isFounder ? -1 : 1;
    return (a.priorityOrder || 99) - (b.priorityOrder || 99);
  });
}
