import { LEVELS_101_TO_200 } from './interactiveLevels101To200';

export type SceneThemeId =
  | 'greetings'
  | 'numbers'
  | 'family'
  | 'time'
  | 'colors'
  | 'coffee'
  | 'food'
  | 'market'
  | 'clothes'
  | 'travel'
  | 'airport'
  | 'masjid'
  | 'weather'
  | 'health'
  | 'office'
  | 'phone'
  | 'celebration'
  | 'mastery';

export type VoiceProfileId =
  | 'elder-male'
  | 'elder-female'
  | 'adult-male'
  | 'adult-female'
  | 'young-male'
  | 'young-female'
  | 'child-male'
  | 'child-female';

export interface FamilyCastMember {
  id: string;
  name: string;
  arabicName: string;
  roleLabel: string;
  voiceProfile: VoiceProfileId;
}

export const FAMILY_CAST: FamilyCastMember[] = [
  { id: 'grandpa', name: 'Jaddī (Abu Tariq)', arabicName: 'الْجَدُّ أَبُو طَارِقٍ', roleLabel: 'Grandfather (Wise Elder)', voiceProfile: 'elder-male' },
  { id: 'grandma', name: 'Jaddatī (Umm Tariq)', arabicName: 'الْجَدَّةُ أُمُّ طَارِقٍ', roleLabel: 'Grandmother (Warm Elder)', voiceProfile: 'elder-female' },
  { id: 'father', name: 'Tariq (Abī)', arabicName: 'طَارِقٌ (الْأَبُ)', roleLabel: 'Father (Adult Male)', voiceProfile: 'adult-male' },
  { id: 'mother', name: 'Layla (Ummī)', arabicName: 'لَيْلَى (الْأُمُّ)', roleLabel: 'Mother (Adult Female)', voiceProfile: 'adult-female' },
  { id: 'son', name: 'Omar (Akhī)', arabicName: 'عُمَرُ (الْأَخُ الشَّابُّ)', roleLabel: 'Older Son (Young Male)', voiceProfile: 'young-male' },
  { id: 'daughter', name: 'Sarah (Ukhtī)', arabicName: 'سَارَةُ (الْأُخْتُ)', roleLabel: 'Older Daughter (Young Female)', voiceProfile: 'young-female' },
  { id: 'boy', name: 'Zaid (Ṭifl)', arabicName: 'زَيْدٌ (الِابْنُ الصَّغِيرُ)', roleLabel: 'Young Boy (Age 8)', voiceProfile: 'child-male' },
  { id: 'girl', name: 'Noor (Ṭiflah)', arabicName: 'نُورُ (الْبِنْتُ الصَّغِيرَةُ)', roleLabel: 'Young Girl (Age 7)', voiceProfile: 'child-female' },
];

export interface DialogueTurn {
  name: string;
  voiceProfile?: VoiceProfileId;
  arabic: string;
  transliteration: string;
  english: string;
}

export interface InteractiveStepCard {
  id: string;
  title: string;
  pageType?: 'vocab' | 'dialogue' | 'cultural-note';
  sceneTheme?: SceneThemeId;
  voiceProfile?: VoiceProfileId;
  partOfSpeechTag?: string;
  arabicScript?: string;
  transliteration?: string;
  translation: string;
  phoneticTip: string;
  speechText?: string;
  speakerA?: DialogueTurn;
  speakerB?: DialogueTurn;
}

export interface InteractiveQuizQuestion {
  id: string;
  exerciseType?: 'listen-pick' | 'meaning-pick' | 'picture-pick' | 'sentence-builder' | 'speak-practice';
  prompt: string;
  arabicPrompt?: string;
  speechPrompt?: string;
  voiceProfile?: VoiceProfileId;
  pictureTheme?: SceneThemeId;
  expectedSpeech?: string;
  options: string[];
  correctIndex: number;
  wordBank?: string[];
  correctSentence?: string;
  explanation: string;
}

export interface InteractiveLesson {
  id: string;
  title: string;
  subtitle: string;
  durationMinutes: number;
  xpReward: number;
  isFree: boolean;
  cards: InteractiveStepCard[];
  quiz: InteractiveQuizQuestion[];
}

export interface InteractiveLevel {
  id: string;
  levelNumber: number;
  title: string;
  subtitle: string;
  stageNumber?: number;
  stageTitle?: string;
  sceneTheme?: SceneThemeId;
  lessons: InteractiveLesson[];
}

export interface InteractiveCourse {
  id: string;
  slug: string;
  title: string;
  arabicTitle: string;
  category: string;
  badgeText: string;
  summary: string;
  targetAudience: string;
  levels: InteractiveLevel[];
  totalLevelsCount?: number;
  freeLessonsCount?: number;
  comingSoon?: boolean;
}

export interface AppSubscriptionPlan {
  id: 'app-monthly' | 'app-yearly';
  name: string;
  billingCycle: 'monthly' | 'yearly';
  priceUsd: number;
  compareAtUsd?: number;
  badgeText?: string;
  features: string[];
}

export const DEFAULT_APP_SUBSCRIPTION_PLANS: AppSubscriptionPlan[] = [
  {
    id: 'app-monthly',
    name: 'Monthly Spoken Arabic Pass',
    billingCycle: 'monthly',
    priceUsd: 12,
    compareAtUsd: 19,
    badgeText: 'Flexible Monthly',
    features: [
      'Unlock all 200 Levels of Spoken Arabic (Beginner to Mastery)',
      '1,800+ illustrated vocabulary, Parts of Speech, Verb & dialogue pages',
      'Multi-voice Al-Noor Family audio + mic speaking drills & XP tracking',
    ],
  },
  {
    id: 'app-yearly',
    name: 'Annual Spoken Arabic Pass',
    billingCycle: 'yearly',
    priceUsd: 89,
    compareAtUsd: 144,
    badgeText: 'Best Value · Save 38%',
    features: [
      'Full 12-month access to all 200 Spoken Arabic Mastery Levels',
      'Age & gender-matched native Fusha Arabic voices (slow & normal)',
      'Complete Parts of Speech, Verbs curriculum & family story dialogues',
    ],
  },
];

export const SPOKEN_ARABIC_STAGES: {
  stageNumber: number;
  title: string;
  arabicTitle: string;
  rangeLabel: string;
  description: string;
  accentBg: string;
  accentText: string;
}[] = [
  {
    stageNumber: 1,
    title: 'Stage 1 · Foundations & Warm Greetings',
    arabicTitle: 'الْمَرْحَلَةُ الْأُولَى · التَّحِيَّاتُ وَالْأَسَاسِيَّاتُ',
    rangeLabel: 'Levels 1–20',
    description:
      'Start speaking naturally from day one with peace greetings, introductions, numbers, family words, time, colors, and core everyday verbs.',
    accentBg: 'from-[#0B3B2E] to-[#175946]',
    accentText: 'text-[#F5D68E]',
  },
  {
    stageNumber: 2,
    title: 'Stage 2 · Food, Market & Daily Life',
    arabicTitle: 'الْمَرْحَلَةُ الثَّانِيَةُ · الطَّعَامُ وَالتَّسَوُّقُ',
    rangeLabel: 'Levels 21–40',
    description:
      'Order Arabic coffee and meals, shop confidently in the market, ask prices, bargain politely, describe things, and talk about routines & hobbies.',
    accentBg: 'from-[#8C5214] to-[#C28E2B]',
    accentText: 'text-white',
  },
  {
    stageNumber: 3,
    title: 'Stage 3 · City, Travel, Masjid & Health',
    arabicTitle: 'الْمَرْحَلَةُ الثَّالِثَةُ · السَّفَرُ وَالْمَدِينَةُ',
    rangeLabel: 'Levels 41–60',
    description:
      'Navigate taxis, airports, hotels, and directions; ask about prayer times at the Masjid; describe symptoms at the clinic; and handle emergencies.',
    accentBg: 'from-[#0F4C5C] to-[#1D7874]',
    accentText: 'text-[#F5D68E]',
  },
  {
    stageNumber: 4,
    title: 'Stage 4 · Study, Career & Real Conversations',
    arabicTitle: 'الْمَرْحَلَةُ الرَّابِعَةُ · الْعَمَلُ وَالْمُحَادَثَةُ',
    rangeLabel: 'Levels 61–80',
    description:
      'Speak comfortably in classrooms, offices, interviews, and community gatherings with past/future tense, hospitality etiquette, and clear opinions.',
    accentBg: 'from-[#1E3A5F] to-[#2B598A]',
    accentText: 'text-[#F5D68E]',
  },
  {
    stageNumber: 5,
    title: 'Stage 5 · Fluency, Idioms & Pro Dialogues',
    arabicTitle: 'الْمَرْحَلَةُ الْخَامِسَةُ · الطَّلَاقَةُ وَالْبَلَاغَةُ',
    rangeLabel: 'Levels 81–100',
    description:
      'Think and respond fluidly in Arabic using natural connectors, beloved proverbs, storytelling, persuasion, and real-life leadership dialogues.',
    accentBg: 'from-[#4A1C40] to-[#7B2D5D]',
    accentText: 'text-[#F5D68E]',
  },
  {
    stageNumber: 6,
    title: 'Stage 6 · Arabic Parts of Speech (Aqsam al-Kalam)',
    arabicTitle: 'الْمَرْحَلَةُ السَّادِسَةُ · أَقْسَامُ الْكَلَامِ الْعَرَبِيِّ',
    rangeLabel: 'Levels 101–120',
    description:
      'Master essential Arabic building blocks step by step: Ism (nouns), Fiʿl (verbs), Ḥarf (prepositions), pronouns, demonstratives, adjectives & question words.',
    accentBg: 'from-[#0B3B2E] to-[#246A56]',
    accentText: 'text-[#F5D68E]',
  },
  {
    stageNumber: 7,
    title: 'Stage 7 · Arabic Verbs Mastery (Beginner to Advanced)',
    arabicTitle: 'الْمَرْحَلَةُ السَّابِعَةُ · إِتْقَانُ الْأَفْعَالِ الْعَرَبِيَّةِ',
    rangeLabel: 'Levels 121–140',
    description:
      'Step-by-step mastery of Present (Muḍāriʿ), Past (Māḍī), Commands (Amr), Future (Sa-/Sawfa), negation, and natural family conversation conjugation.',
    accentBg: 'from-[#7C2D12] to-[#B45309]',
    accentText: 'text-[#FEF3C7]',
  },
  {
    stageNumber: 8,
    title: 'Stage 8 · Al-Noor Family Story: Daily Home & Life',
    arabicTitle: 'الْمَرْحَلَةُ الثَّامِنَةُ · قِصَّةُ عَائِلَةِ النُّورِ فِي الْحَيَاةِ الْيَوْمِيَّةِ',
    rangeLabel: 'Levels 141–160',
    description:
      'Follow Abu Tariq, Umm Tariq, Tariq, Layla, Omar, Sarah, Zaid, and Noor through real daily home conversations—mornings, cooking, homework, guests & weekends.',
    accentBg: 'from-[#14532D] to-[#15803D]',
    accentText: 'text-[#FDE68A]',
  },
  {
    stageNumber: 9,
    title: 'Stage 9 · Community, Travel, Umrah & Digital World',
    arabicTitle: 'الْمَرْحَلَةُ التَّاسِعَةُ · الْمُجْتَمَعُ وَالسَّفَرُ وَالتِّقْنِيَةُ',
    rangeLabel: 'Levels 161–180',
    description:
      'Accompany the Al-Noor family across clinics, banks, neighbors, Umrah journeys, airports, online calls, and thoughtful everyday problem solving.',
    accentBg: 'from-[#1E3A8A] to-[#0369A1]',
    accentText: 'text-[#F5D68E]',
  },
  {
    stageNumber: 10,
    title: 'Stage 10 · Grand Eloquent Fluency & Level 200 Mastery',
    arabicTitle: 'الْمَرْحَلَةُ الْعَاشِرَةُ · الطَّلَاقَةُ الْكُبْرَى — ٢٠٠ مُسْتَوًى',
    rangeLabel: 'Levels 181–200',
    description:
      'Speak effortless Fusha Arabic with confidence across proverbs, debates, heartfelt advice, cultural celebrations, and the grand Level 200 Graduation.',
    accentBg: 'from-[#581C87] to-[#9D174D]',
    accentText: 'text-[#FDE68A]',
  },
];

export type VocabTuple = [arabic: string, translit: string, english: string, tip: string];

export interface LevelSeedBlueprint {
  n: number;
  stage: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  theme: SceneThemeId;
  title: string;
  arabicTitle: string;
  grammarSpotlight?: string;
  vocab: [VocabTuple, VocabTuple, VocabTuple];
  dialogue: [
    aArabic: string,
    aTranslit: string,
    aEnglish: string,
    bArabic: string,
    bTranslit: string,
    bEnglish: string,
  ];
  wrongOptions: [string, string, string];
}

const LEVEL_BLUEPRINTS: LevelSeedBlueprint[] = [
  // =========================================================================
  // STAGE 1: LEVELS 1-20 (FOUNDATIONS & GREETINGS)
  // =========================================================================
  {
    n: 1,
    stage: 1,
    theme: 'greetings',
    title: 'Peace & Warm Welcomes',
    arabicTitle: 'السَّلَامُ وَالتَّرْحِيبُ',
    vocab: [
      ['السَّلَامُ عَلَيْكُمْ', 'As-salāmu ʿalaykum', 'Peace be upon you (Hello)', 'Always start warmly; stress the long ā in salām.'],
      ['وَعَلَيْكُمُ السَّلَامُ', 'Wa ʿalaykumu s-salām', 'And upon you be peace', 'The classic joyful reply to every Muslim greeting.'],
      ['أَهْلاً وَسَهْلاً', 'Ahlan wa sahlan', 'Welcome warmly!', 'Literal sense: you have arrived among family on smooth ground.'],
    ],
    dialogue: [
      'السَّلَامُ عَلَيْكُمْ يَا أَخِي!',
      'As-salāmu ʿalaykum yā akhī!',
      'Peace be upon you, my brother!',
      'وَعَلَيْكُمُ السَّلَامُ، أَهْلاً وَسَهْلاً بِكَ!',
      'Wa ʿalaykumu s-salām, ahlan wa sahlan bika!',
      'And upon you be peace, welcome!',
    ],
    wrongOptions: ['Where is the hotel?', 'How much is the coffee?', 'See you tomorrow morning'],
  },
  {
    n: 2,
    stage: 1,
    theme: 'greetings',
    title: 'Morning & Evening Greetings',
    arabicTitle: 'تَحِيَّاتُ الصَّبَاحِ وَالْمَسَاءِ',
    vocab: [
      ['صَبَاحُ الْخَيْرِ', 'Ṣabāḥu l-khayr', 'Good morning', 'Pronounce ṣād (ص) deep from the tongue roof, not light s.'],
      ['صَبَاحُ النُّورِ', 'Ṣabāḥu n-nūr', 'Morning of light (Reply)', 'Bright natural response when someone wishes you Good Morning.'],
      ['مَسَاءُ الْخَيْرِ', 'Masāʾu l-khayr', 'Good evening', 'Used anytime from afternoon sunset onward.'],
    ],
    dialogue: [
      'صَبَاحُ الْخَيْرِ يَا أُسْتَاذُ!',
      'Ṣabāḥu l-khayr yā ustādh!',
      'Good morning, Teacher!',
      'صَبَاحُ النُّورِ وَالسُّرُورِ!',
      'Ṣabāḥu n-nūr wa s-surūr!',
      'Morning of light and joy!',
    ],
    wrongOptions: ['Excuse me, please wait', 'I need cold water', 'Turn left here'],
  },
  {
    n: 3,
    stage: 1,
    theme: 'greetings',
    title: 'Asking How Someone Is',
    arabicTitle: 'السُّؤَالُ عَنِ الْحَالِ',
    vocab: [
      ['كَيْفَ حَالُكَ؟', 'Kayfa ḥāluka?', 'How are you? (to a man)', 'Say ḥāluki (حَالُكِ) when speaking to a woman or girl.'],
      ['الْحَمْدُ لِلَّهِ بِخَيْرٍ', 'Al-ḥamdu lillāh bi-khayr', 'Praise be to Allah, I am well', 'Keep the pharyngeal ḥāʾ (ح) crisp and breathy.'],
      ['وَأَنْتَ كَيْفَ حَالُكَ؟', 'Wa anta kayfa ḥāluka?', 'And how are you?', 'Polite follow-up after thanking Allah.'],
    ],
    dialogue: [
      'كَيْفَ حَالُكَ الْيَوْمَ؟',
      'Kayfa ḥāluka l-yawm?',
      'How are you today?',
      'الْحَمْدُ لِلَّهِ، أَنَا بِخَيْرٍ، وَأَنْتَ؟',
      'Al-ḥamdu lillāh, ana bi-khayr, wa anta?',
      'Praise be to Allah, I am fine, and you?',
    ],
    wrongOptions: ['My passport is ready', 'This apple is sweet', 'I work at a school'],
  },
  {
    n: 4,
    stage: 1,
    theme: 'greetings',
    title: 'Polite Words & Gratitude',
    arabicTitle: 'عِبَارَاتُ اللُّطْفِ وَالشُّكْرِ',
    vocab: [
      ['شُكْراً جَزِيلاً', 'Shukran jazīlan', 'Thank you very much', 'Used daily for any kindness or help.'],
      ['عَفْواً', 'ʿAfwan', 'You are welcome / Excuse me', 'Starts with deep throat ʿayn (ع).'],
      ['مِنْ فَضْلِكَ', 'Min faḍlika', 'Please (when asking politely)', 'Say min faḍliki when addressing a sister.'],
    ],
    dialogue: [
      'أَعْطِنِي الْمَاءَ مِنْ فَضْلِكَ.',
      'Aʿṭinī l-māʾa min faḍlik.',
      'Please hand me the water.',
      'تَفَضَّلْ! عَفْواً لَا شُكْرَ عَلَى وَاجِبٍ.',
      'Tafaḍḍal! ʿAfwan lā shukra ʿalā wājib.',
      'Here you go! You are very welcome.',
    ],
    wrongOptions: ['What time is the flight?', 'It is raining outside', 'Open the door quickly'],
  },
  {
    n: 5,
    stage: 1,
    theme: 'greetings',
    title: 'Introducing Yourself & Names',
    arabicTitle: 'التَّعْرِيفُ بِالنَّفْسِ',
    vocab: [
      ['مَا اسْمُكَ؟', 'Ma smuka?', 'What is your name? (m.)', 'Say ma smuki (مَا اسْمُكِ) to a female speaker.'],
      ['اسْمِي يُوسُفُ', 'Ismī Yūsuf', 'My name is Yusuf', 'Drop the first vowel smoothly in speech: Ismī...'],
      ['تَشَرَّفْتُ بِمَعْرِفَتِكَ', 'Tasharraftu bi-maʿrifatika', 'Pleased to meet you', 'A warm, respectful phrase in any Arab country.'],
    ],
    dialogue: [
      'أَهْلاً، مَا اسْمُكَ الْكَرِيمُ؟',
      'Ahlan, ma smuka l-karīm?',
      'Hello, what is your good name?',
      'اسْمِي عُمَرُ، تَشَرَّفْتُ بِمَعْرِفَتِكَ!',
      'Ismī ʿUmar, tasharraftu bi-maʿrifatika!',
      'My name is Umar, pleased to meet you!',
    ],
    wrongOptions: ['The soup is very hot', 'I lost my keys', 'Next to the mosque'],
  },
  {
    n: 6,
    stage: 1,
    theme: 'travel',
    title: 'Where Are You From?',
    arabicTitle: 'مِنْ أَيْنَ أَنْتَ؟',
    vocab: [
      ['مِنْ أَيْنَ أَنْتَ؟', 'Min ayna anta?', 'Where are you from?', 'Use anti (أَنْتِ) when speaking to a woman.'],
      ['أَنَا مِنْ بَرِيطَانْيَا', 'Ana min Barīṭānyā', 'I am from Britain', 'Replace with Amīrkā, Bākistān, Miṣr, etc.'],
      ['أَسْكُنُ فِي لَنْدَنَ', 'Askunu fī Landan', 'I live in London', 'Askunu means "I reside / live in".'],
    ],
    dialogue: [
      'مِنْ أَيْنَ أَنْتَ يَا صَدِيقِي؟',
      'Min ayna anta yā ṣadīqī?',
      'Where are you from, my friend?',
      'أَنَا مِنْ أَمْرِيكَا وَأَسْكُنُ فِي شِيكَاغُو.',
      'Ana min Amrīkā wa askunu fī Shīkāghū.',
      'I am from America and I live in Chicago.',
    ],
    wrongOptions: ['Turn right at the signal', 'Two cups of tea', 'I need a taxi'],
  },
  {
    n: 7,
    stage: 1,
    theme: 'greetings',
    title: 'Saying Goodbye & Duas',
    arabicTitle: 'الْوَدَاعُ وَالدُّعَاءُ',
    vocab: [
      ['مَعَ السَّلَامَةِ', 'Maʿa s-salāmah', 'Goodbye (Go with peace)', 'Always heard when departing a home, shop, or call.'],
      ['فِي أَمَانِ اللَّهِ', 'Fī amāni llāh', 'In the protection of Allah', 'Warm response back when someone says Maʿa s-salāmah.'],
      ['أَرَاكَ قَرِيباً', 'Arāka qarīban', 'See you soon!', 'Notice the heavy qāf (ق) in qarīban.'],
    ],
    dialogue: [
      'حَانَ وَقْتُ الذَّهَابِ، مَعَ السَّلَامَةِ!',
      'Ḥāna waqtu dh-dhahāb, maʿa s-salāmah!',
      'Time to go, goodbye!',
      'فِي أَمَانِ اللَّهِ، أَرَاكَ قَرِيباً إِنْ شَاءَ اللَّهُ.',
      'Fī amāni llāh, arāka qarīban in shāʾa llāh.',
      'In Allah’s protection, see you soon God willing.',
    ],
    wrongOptions: ['Bring two menus', 'How much is a ticket?', 'My brother is tall'],
  },
  {
    n: 8,
    stage: 1,
    theme: 'numbers',
    title: 'Numbers 1 to 10',
    arabicTitle: 'الْأَعْدَادُ مِن ١ إِلَى ١٠',
    vocab: [
      ['وَاحِدٌ · اِثْنَانِ · ثَلَاثَةٌ', 'Wāḥid · Ithnān · Thalāthah', 'One · Two · Three', 'Practice thalāthah with soft th as in "think".'],
      ['أَرْبَعَةٌ · خَمْسَةٌ · سِتَّةٌ', 'Arbaʿah · Khamsah · Sittah', 'Four · Five · Six', 'Used when counting books, minutes, cups, or prices.'],
      ['سَبْعَةٌ · ثَمَانِيَةٌ · تِسْعَةٌ · عَشَرَةٌ', 'Sabʿah · Thamāniyah · Tisʿah · ʿAsharah', 'Seven · Eight · Nine · Ten', 'Memorize 1–10 rhythmically in pairs!'],
    ],
    dialogue: [
      'كَمْ كِتَاباً عِنْدَكَ فِي الْحَقِيبَةِ؟',
      'Kam kitāban ʿindaka fī l-ḥaqībah?',
      'How many books do you have in the bag?',
      'عِنْدِي ثَلَاثَةُ كُتُبٍ وَقَلَمَانِ.',
      'ʿIndī thalāthatu kutubin wa qalamān.',
      'I have three books and two pens.',
    ],
    wrongOptions: ['Good evening everyone', 'The room is cold', 'My uncle lives far away'],
  },
  {
    n: 9,
    stage: 1,
    theme: 'numbers',
    title: 'Numbers 11 to 20 & Age',
    arabicTitle: 'الْأَعْدَادُ ١١-٢٠ وَالْعُمْرُ',
    vocab: [
      ['أَحَدَ عَشَرَ · اِثْنَا عَشَرَ', 'Aḥada ʿashar · Ithnā ʿashar', 'Eleven · Twelve', 'Notice ʿashar ends every teen number up to 19.'],
      ['خَمْسَةَ عَشَرَ · عِشْرُونَ', 'Khamsata ʿashar · ʿIshrūn', 'Fifteen · Twenty', 'ʿIshrūn is essential for prices, minutes, and age.'],
      ['كَمْ عُمْرُكَ؟', 'Kam ʿumruka?', 'How old are you?', 'Answer: ʿUmrī ʿishrūna sanah (I am 20 years old).'],
    ],
    dialogue: [
      'كَمْ عُمْرُ أَخِيكَ الصَّغِيرِ؟',
      'Kam ʿumru akhīka ṣ-ṣaghīr?',
      'How old is your younger brother?',
      'عُمْرُهُ اِثْنَتَا عَشْرَةَ سَنَةً.',
      'ʿUmruhu thnatā ʿashrata sanah.',
      'He is twelve years old.',
    ],
    wrongOptions: ['I prefer mint tea', 'Please close the window', 'Where is the exit?'],
  },
  {
    n: 10,
    stage: 1,
    theme: 'family',
    title: 'Family Members',
    arabicTitle: 'أَفْرَادُ الْعَائِلَةِ',
    vocab: [
      ['أَبِي وَأُمِّي', 'Abī wa ummī', 'My father and my mother', 'Adding -ī at the end means "my".'],
      ['أَخِي وَأُخْتِي', 'Akhī wa ukhtī', 'My brother and my sister', 'Akh (brother) + ī = my brother.'],
      ['جَدِّي وَجَدَّتِي', 'Jaddī wa jaddatī', 'My grandfather and grandmother', 'Families are central in every Arabic conversation!'],
    ],
    dialogue: [
      'هَلْ تَسْكُنُ مَعَ عَائِلَتِكَ؟',
      'Hal taskunu maʿa ʿāʾilatika?',
      'Do you live with your family?',
      'نَعَمْ، أَسْكُنُ مَعَ أَبِي وَأُمِّي وَأُخْتِي.',
      'Naʿam, askunu maʿa abī wa ummī wa ukhtī.',
      'Yes, I live with my father, mother, and sister.',
    ],
    wrongOptions: ['Turn left at the bridge', 'The bill please', 'Today is cloudy'],
  },
  {
    n: 11,
    stage: 1,
    theme: 'family',
    title: 'Pronouns: I, You, He, She, We',
    arabicTitle: 'الضَّمَائِرُ الشَّخْصِيَّةُ',
    vocab: [
      ['أَنَا · نَحْنُ', 'Ana · Naḥnu', 'I · We', 'Pronounce final a short in Ana (أَنَا).'],
      ['أَنْتَ · أَنْتِ · أَنْتُمْ', 'Anta · Anti · Antum', 'You (m.) · You (f.) · You (plural)', 'Always match verb & ending to gender cleanly.'],
      ['هُوَ · هِيَ · هُمْ', 'Huwa · Hiya · Hum', 'He · She · They', 'Foundation of every sentence you speak!'],
    ],
    dialogue: [
      'مَنْ هُوَ؟ هَلْ هُوَ مُعَلِّمُكَ؟',
      'Man huwa? Hal huwa muʿallimuka?',
      'Who is he? Is he your teacher?',
      'نَعَمْ، هُوَ مُعَلِّمُنَا وَنَحْنُ طُلَّابُهُ.',
      'Naʿam, huwa muʿallimunā wa naḥnu ṭullābuhu.',
      'Yes, he is our teacher and we are his students.',
    ],
    wrongOptions: ['Five kilos of oranges', 'The flight is delayed', 'Call the doctor'],
  },
  {
    n: 12,
    stage: 1,
    theme: 'colors',
    title: 'Pointing Words: This & That',
    arabicTitle: 'أَسْمَاءُ الْإِشَارَةِ',
    vocab: [
      ['هَذَا · هَذِهِ', 'Hādhā · Hādhihi', 'This (masculine) · This (feminine)', 'Use hādhihi for nouns ending in tāʾ marbūṭah (ة).'],
      ['ذَلِكَ · تِلْكَ', 'Dhālika · Tilka', 'That (masculine) · That (feminine)', 'Soft dh as in "this" (ذ).'],
      ['هُنَا · هُنَاكَ', 'Hunā · Hunāka', 'Here · Over there', 'Essential when pointing at items in a shop or room.'],
    ],
    dialogue: [
      'مَا هَذَا الشَّيْءُ هُنَاكَ؟',
      'Mā hādhā sh-shayʾu hunāk?',
      'What is that thing over there?',
      'هَذِهِ سَاعَةٌ جَمِيلَةٌ وَهَذَا قَلَمٌ.',
      'Hādhihi sāʿatun jamīlatun wa hādhā qalam.',
      'This is a beautiful watch and this is a pen.',
    ],
    wrongOptions: ['Good morning teacher', 'My passport is blue', 'I ate breakfast early'],
  },
  {
    n: 13,
    stage: 1,
    theme: 'greetings',
    title: 'Asking Questions: What, Where, Why',
    arabicTitle: 'أَدَوَاتُ الِاسْتِفْهَامِ',
    vocab: [
      ['مَا؟ · مَاذَا؟ · مَنْ؟', 'Mā? · Mādhā? · Man?', 'What? · What (verb)? · Who?', 'Mā before nouns ("What is your name?"); Mādhā before verbs ("What do you want?").'],
      ['أَيْنَ؟ · مَتَى؟', 'Ayna? · Matā?', 'Where? · When?', 'Short crisp questions you will use hourly.'],
      ['لِمَاذَا؟ · كَيْفَ؟ · كَمْ؟', 'Limādhā? · Kayfa? · Kam?', 'Why? · How? · How much/many?', 'Pair Kam with bi-kam (بِكَمْ) to ask any price!'],
    ],
    dialogue: [
      'أَيْنَ تَذْهَبُ وَمَتَى تَرْجِعُ؟',
      'Ayna tadh-habu wa matā tarjiʿ?',
      'Where are you going and when will you return?',
      'أَذْهَبُ إِلَى الْمَكْتَبَةِ وَأَرْجِعُ مَسَاءً.',
      'Adh-habu ilā l-maktabah wa arjiʿu masāʾan.',
      'I am going to the library and returning in the evening.',
    ],
    wrongOptions: ['My coffee has sugar', 'It is cold today', 'Welcome to my home'],
  },
  {
    n: 14,
    stage: 1,
    theme: 'time',
    title: 'Days of the Week',
    arabicTitle: 'أَيَّامُ الْأُسْبُوعِ',
    vocab: [
      ['السَّبْتُ · الْأَحَدُ · الْإِثْنَيْنِ', 'As-Sabt · Al-Aḥad · Al-Ithnayn', 'Saturday · Sunday · Monday', 'Sunday is literally "the First Day" (Aḥad) of the workweek.'],
      ['الثُّلَاثَاءُ · الْأَرْبِعَاءُ · الْخَمِيسُ', 'Ath-Thulāthāʾ · Al-Arbiʿāʾ · Al-Khamīs', 'Tuesday · Wednesday · Thursday', 'Notice numbers built inside: Three, Four, Five!'],
      ['يَوْمُ الْجُمُعَةِ', 'Yawmu l-Jumuʿah', 'Friday (Day of Gathering)', 'The blessed weekly day of Jumuʿah congregation.'],
    ],
    dialogue: [
      'مَتَى دَرْسُنَا الْقَادِمُ؟',
      'Matā darsunā l-qādim?',
      'When is our next lesson?',
      'يَوْمُ الْخَمِيسِ بَعْدَ صَلَاةِ الْعَصْرِ.',
      'Yawmu l-Khamīs baʿda ṣalāti l-ʿAṣr.',
      'On Thursday after Asr prayer.',
    ],
    wrongOptions: ['Seven red apples', 'Bring the bill please', 'Where is the airport?'],
  },
  {
    n: 15,
    stage: 1,
    theme: 'time',
    title: 'Telling Time: Hours & Half Past',
    arabicTitle: 'كَمِ السَّاعَةُ؟',
    vocab: [
      ['كَمِ السَّاعَةُ الْآنَ؟', 'Kami s-sāʿatu l-ān?', 'What time is it now?', 'Literally: How many is the hour now?'],
      ['السَّاعَةُ الثَّالِثَةُ تَمَاماً', 'As-sāʿatu th-thālithatu tamāman', 'It is three o’clock sharp', 'Tamāman = exactly / sharp.'],
      ['وَ النِّصْفُ · وَ الرُّبْعُ', 'Wa n-niṣf · Wa r-rubʿ', 'Half past (:30) · Quarter past (:15)', 'Use illā rubʿ (إِلَّا رُبْع) for quarter to (:45).'],
    ],
    dialogue: [
      'كَمِ السَّاعَةُ الْآنَ مِنْ فَضْلِكَ؟',
      'Kami s-sāʿatu l-ān min faḍlik?',
      'What time is it right now please?',
      'إِنَّهَا السَّاعَةُ الْخَامِسَةُ وَالنِّصْفُ.',
      'Innahā s-sāʿatu l-khāmisatu wa n-niṣf.',
      'It is half past five (5:30).',
    ],
    wrongOptions: ['I am from Canada', 'That shirt is large', 'I like hot tea'],
  },
  {
    n: 16,
    stage: 1,
    theme: 'colors',
    title: 'Colors All Around Us',
    arabicTitle: 'الْأَلْوَانُ الْأَسَاسِيَّةُ',
    vocab: [
      ['أَبْيَضُ · أَسْوَدُ · أَخْضَرُ', 'Abyaḍ · Aswad · Akhḍar', 'White · Black · Green', 'Notice how color adjectives start with a- pattern.'],
      ['أَحْمَرُ · أَزْرَقُ · أَصْفَرُ', 'Aḥmar · Azraq · Aṣfar', 'Red · Blue · Yellow', 'Feminine forms end with -āʾ: ḥamrāʾ, zarqāʾ, ṣafrāʾ.'],
      ['لَوْنِي الْمُفَضَّلُ الْأَخْضَرُ', 'Lawnī l-mufaḍḍalu l-akhḍar', 'My favorite color is green', 'Lawn = color; mufaḍḍal = favorite.'],
    ],
    dialogue: [
      'مَا لَوْنُ سَيَّارَتِكَ الْجَدِيدَةِ؟',
      'Mā lawnu sayyāratika l-jadīdah?',
      'What color is your new car?',
      'لَوْنُهَا أَزْرَقُ، وَأُحِبُّ اللَّوْنَ الْأَبْيَضَ أَيْضاً.',
      'Lawnuhā azraq, wa uḥibbu l-lawna l-abyaḍa ayḍan.',
      'Its color is blue, and I love white as well.',
    ],
    wrongOptions: ['What is your job?', 'Turn left at the hospital', 'My head hurts today'],
  },
  {
    n: 17,
    stage: 1,
    theme: 'family',
    title: 'Rooms Inside the House',
    arabicTitle: 'غُرَفُ الْبَيْتِ',
    vocab: [
      ['غُرْفَةُ النَّوْمِ · الصَّالَةُ', 'Ghurfatu n-nawm · Aṣ-ṣālah', 'Bedroom · Living room', 'Ghurfah means room; nawm means sleep.'],
      ['الْمَطْبَخُ · الْحَمَّامُ', 'Al-maṭbakh · Al-ḥammām', 'The kitchen · The bathroom', 'Maṭbakh comes from the root ṭ-b-kh (cooking!).'],
      ['الْحَدِيقَةُ · الشُّرْفَةُ', 'Al-ḥadīqah · Ash-shurfah', 'The garden · The balcony', 'Great words when hosting or renting.'],
    ],
    dialogue: [
      'بَيْتُكُمْ وَاسِعٌ وَجَمِيلٌ مَا شَاءَ اللَّهُ!',
      'Baytukum wāsiʿun wa jamīlun mā shāʾa llāh!',
      'Your house is spacious and beautiful, Ma sha Allah!',
      'شُكْراً، تَفَضَّلْ إِلَى الصَّالَةِ، الشَّايُ فِي الْمَطْبَخِ.',
      'Shukran, tafaḍḍal ilā ṣ-ṣālah, ash-shāyu fī l-maṭbakh.',
      'Thank you, come into the living room, the tea is in the kitchen.',
    ],
    wrongOptions: ['Board the plane at gate 4', 'I work on Monday', 'Twenty riyals only'],
  },
  {
    n: 18,
    stage: 1,
    theme: 'office',
    title: 'Everyday Objects',
    arabicTitle: 'الْأَشْيَاءُ الْيَوْمِيَّةُ',
    vocab: [
      ['كِتَابٌ · قَلَمٌ · دَفْتَرٌ', 'Kitāb · Qalam · Daftar', 'Book · Pen · Notebook', 'Essential trio of daily learning.'],
      ['مِفْتَاحٌ · هَاتِفٌ · نَظَّارَةٌ', 'Miftāḥ · Hātif · Naẓẓārah', 'Key · Phone · Glasses', 'Miftāḥ literally means "opener" (from fataḥa, to open).'],
      ['بَابٌ · نَافِذَةٌ · طَاوِلَةٌ', 'Bāb · Nāfidhah · Ṭāwilah', 'Door · Window · Table', 'Point and name objects around you right now!'],
    ],
    dialogue: [
      'أَيْنَ مِفْتَاحُ الْبَيْتِ وَهَاتِفِي؟',
      'Ayna miftāḥu l-bayti wa hātifī?',
      'Where is the house key and my phone?',
      'هُمَا عَلَى الطَّاوِلَةِ بِجَانِبِ الْكِتَابِ.',
      'Humā ʿalā ṭ-ṭāwilati bi-jānibi l-kitāb.',
      'They are on the table next to the book.',
    ],
    wrongOptions: ['It is half past nine', 'Good evening grandfather', 'This dates box is sweet'],
  },
  {
    n: 19,
    stage: 1,
    theme: 'greetings',
    title: 'Essential Action Verbs',
    arabicTitle: 'الْأَفْعَالُ الْأَسَاسِيَّةُ',
    vocab: [
      ['أُرِيدُ · أُحِبُّ · أَحْتَاجُ', 'Urīdu · Uḥibbu · Aḥtāju', 'I want · I like/love · I need', 'Three golden verbs for speaking immediately!'],
      ['أَذْهَبُ · آتِي · أَسْكُنُ', 'Adh-habu · Ātī · Askunu', 'I go · I come · I live', 'Prefix a- (أَ) marks "I do" in present tense.'],
      ['أَقْرَأُ · أَكْتُبُ · أَفْهَمُ', 'Aqraʾu · Aktubu · Afhamu', 'I read · I write · I understand', 'Say Lā afhamu (لَا أَفْهَمُ) for "I don’t understand".'],
    ],
    dialogue: [
      'مَاذَا تُرِيدُ أَنْ تَفْعَلَ الْيَوْمَ؟',
      'Mādhā turīdu an tafʿala l-yawm?',
      'What do you want to do today?',
      'أُرِيدُ أَنْ أَقْرَأَ الْعَرَبِيَّةَ وَأَتَحَدَّثَ بِهَا.',
      'Urīdu an aqraʾa l-ʿArabiyyata wa ataḥaddatha bihā.',
      'I want to read Arabic and speak with it.',
    ],
    wrongOptions: ['Yellow banana and dates', 'Room with two beds', 'Turn on the air conditioning'],
  },
  {
    n: 20,
    stage: 1,
    theme: 'mastery',
    title: 'Stage 1 Speaking Milestone',
    arabicTitle: 'تَحَدِّي الْمَرْحَلَةِ الْأُولَى',
    vocab: [
      ['تَشَرَّفْنَا بِكُمْ اليَوْمَ', 'Tasharrafnā bikum l-yawm', 'We were honored to meet you today', 'Plural polite warmth for welcoming a guest or friend.'],
      ['أَنَا أَتَعَلَّمُ الْعَرَبِيَّةَ', 'Ana ataʿallamu l-ʿArabiyyah', 'I am learning Arabic', 'Say this proudly whenever you practice with native speakers!'],
      ['تَكَلَّمْ مَعِي بِبُطْءٍ مِنْ فَضْلِكَ', 'Takallam maʿī bi-buṭʾin min faḍlik', 'Please speak slowly with me', 'Your magic sentence for real conversations!'],
    ],
    dialogue: [
      'أَهْلاً، مَا اسْمُكَ وَمِنْ أَيْنَ أَنْتَ؟',
      'Ahlan, ma smuka wa min ayna ant?',
      'Welcome, what is your name and where are you from?',
      'اسْمِي كَرِيمُ، أَنَا مِنْ لَنْدَنَ وَأَتَعَلَّمُ الْعَرَبِيَّةَ!',
      'Ismī Karīm, ana min Landan wa ataʿallamu l-ʿArabiyyah!',
      'My name is Karim, I am from London and I am learning Arabic!',
    ],
    wrongOptions: ['My tooth hurts very badly', 'Rent this car tomorrow', 'Passport control is closed'],
  },
];

// Cleanly add Levels 21–100 (Stages 2–5) with genuine spoken Arabic content
const MORE_LEVELS: LevelSeedBlueprint[] = [
  // =========================================================================
  // STAGE 2: LEVELS 21-40 (FOOD, MARKET & DAILY LIFE)
  // =========================================================================
  {
    n: 21,
    stage: 2,
    theme: 'coffee',
    title: 'Ordering Arabic Coffee & Mint Tea',
    arabicTitle: 'الْقَهْوَةُ وَالشَّايُ بِالنَّعْنَاعِ',
    vocab: [
      ['فِنْجَانُ قَهْوَةٍ عَرَبِيَّةٍ', 'Finjānu qahwatin ʿarabiyyah', 'A cup of Arabic coffee', 'Arabic hospitality begins with fragrant cardamom qahwah.'],
      ['شَايٌ بِالنَّعْنَاعِ', 'Shāyun bi-n-naʿnāʿ', 'Mint tea', 'Ask for bi-sukkar qalīl (بِسُكَّرٍ قَلِيلٍ) for light sugar.'],
      ['بِدُونِ سُكَّرٍ مِنْ فَضْلِكَ', 'Bidūni sukkari min faḍlik', 'Without sugar, please', 'Bidūni means "without".'],
    ],
    dialogue: [
      'مَاذَا تَشْرَبُ؟ قَهْوَةً أَمْ شَاياً؟',
      'Mādhā tashrab? Qahwatan am shāyan?',
      'What will you drink? Coffee or tea?',
      'شَاياً بِالنَّعْنَاعِ بِسُكَّرٍ قَلِيلٍ مِنْ فَضْلِكَ.',
      'Shāyan bi-n-naʿnāʿ bi-sukkari qalīl min faḍlik.',
      'Mint tea with a little sugar, please.',
    ],
    wrongOptions: ['Which gate is Flight 12?', 'I lost my umbrella', 'It is Friday afternoon'],
  },
  {
    n: 22,
    stage: 2,
    theme: 'food',
    title: 'Breakfast Table Essentials',
    arabicTitle: 'مَائِدَةُ الْفَطُورِ',
    vocab: [
      ['خُبْزٌ طَازَجٌ وَجُبْنٌ', 'Khubzun ṭāzajun wa jubn', 'Fresh bread and cheese', 'Ṭāzaj means fresh out of the oven or farm.'],
      ['بَيْضٌ · زَيْتُونٌ · عَسَلٌ', 'Bayḍ · Zaytūn · ʿAsal', 'Eggs · Olives · Honey', 'Classic Mediterranean and Middle Eastern morning foods.'],
      ['أَفْطَرْتُ قَبْلَ قَلِيلٍ', 'Afṭartu qabla qalīl', 'I had breakfast a little while ago', 'Afṭara is the verb for eating breakfast (same root as Iftar!).'],
    ],
    dialogue: [
      'هَلْ تَنَاوَلْتَ الْفَطُورَ الْيَوْمَ؟',
      'Hal tanāwalta l-faṭūra l-yawm?',
      'Did you have breakfast today?',
      'نَعَمْ، أَكَلْتُ خُبْزاً وَجُبْناً وَعَسَلاً.',
      'Naʿam, akaltu khubzan wa jubnan wa ʿasalan.',
      'Yes, I ate bread, cheese, and honey.',
    ],
    wrongOptions: ['Open the car door', 'I live on the third floor', 'Check your ticket number'],
  },
  {
    n: 23,
    stage: 2,
    theme: 'market',
    title: 'Fresh Fruits & Dates',
    arabicTitle: 'الْفَوَاكِهُ وَالتَّمْرُ',
    vocab: [
      ['تَمْرٌ · رُمَّانٌ · تِينٌ', 'Tamr · Rummān · Tīn', 'Dates · Pomegranate · Figs', 'All three cherished fruits mentioned in the Quran!'],
      ['تُفَّاحٌ · بُرْتُقَالٌ · مَوْزٌ', 'Tuffāḥ · Burtuqāl · Mawz', 'Apples · Oranges · Bananas', 'Notice "Burtuqāl" for orange comes from historic trade!'],
      ['عِنَبٌ حُلْوٌ جِدّاً', 'ʿInabun ḥulwun jiddan', 'Very sweet grapes', 'Ḥulw = sweet; jiddan = very.'],
    ],
    dialogue: [
      'هَلْ هَذَا التَّمْرُ طَازَجٌ؟',
      'Hal hādhā t-tamru ṭāzaj?',
      'Are these dates fresh?',
      'نَعَمْ، هُوَ طَازَجٌ وَحُلْوٌ جِدّاً!',
      'Naʿam, huwa ṭāzajun wa ḥulwun jiddan!',
      'Yes, they are fresh and very sweet!',
    ],
    wrongOptions: ['The train leaves at nine', 'I work as a doctor', 'Happy Eid to you'],
  },
  {
    n: 24,
    stage: 2,
    theme: 'food',
    title: 'Vegetables & Kitchen Herbs',
    arabicTitle: 'الْخَضْرَاوَاتُ الطَّازَجَةُ',
    vocab: [
      ['طَمَاطِمُ · خِيَارٌ · بَصَلٌ', 'Ṭamāṭim · Khiyār · Baṣal', 'Tomatoes · Cucumber · Onion', 'Staples of every fresh Arabic salad (Salaṭah).'],
      ['لَيْمُونٌ · ثُومٌ · زَيْتُ زَيْتُونٍ', 'Laymūn · Thūm · Zayt zaytūn', 'Lemon · Garlic · Olive oil', 'Zayt means oil; zaytūn means olives.'],
      ['أُحِبُّ السَّلَطَةَ الطَّازَجَةَ', 'Uḥibbu s-salaṭata ṭ-ṭāzajah', 'I love fresh salad', 'Remember tāʾ marbūṭah softens to -ah when pausing.'],
    ],
    dialogue: [
      'مَاذَا نَحْتَاجُ لِلسَّلَطَةِ؟',
      'Mādhā naḥtāju li-s-salaṭah?',
      'What do we need for the salad?',
      'نَحْتَاجُ طَمَاطِمَ وَخِيَاراً وَلَيْمُوناً.',
      'Naḥtāju ṭamāṭima wa khiyāran wa laymūnan.',
      'We need tomatoes, cucumber, and lemon.',
    ],
    wrongOptions: ['Where is the bus stop?', 'My flight is on Tuesday', 'Open page ten'],
  },
  {
    n: 25,
    stage: 2,
    theme: 'food',
    title: 'At the Restaurant: Menu & Ordering',
    arabicTitle: 'فِي الْمَطْعَمِ · طَلَبُ الطَّعَامِ',
    vocab: [
      ['قَائِمَةُ الطَّعَامِ مِنْ فَضْلِكَ', 'Qāʾimatu ṭ-ṭaʿāmi min faḍlik', 'The food menu, please', 'Qāʾimah means list or menu.'],
      ['أُرِيدُ أَرُزّاً وَدَجَاجاً مَشْوِيّاً', 'Urīdu aruzzan wa dajājan mashwiyyan', 'I want rice and grilled chicken', 'Mashwī means grilled over charcoal or flame.'],
      ['هَلْ عِنْدَكُمْ أَكْلٌ نَبَاتِيٌّ؟', 'Hal ʿindakum aklun nabātī?', 'Do you have vegetarian food?', 'Nabātī comes from nabāt (plant).'],
    ],
    dialogue: [
      'أَهْلاً بِكُمْ! مَاذَا تَطْلُبُونَ الْيَوْمَ؟',
      'Ahlan bikum! Mādhā taṭlubūna l-yawm?',
      'Welcome! What would you like to order today?',
      'أُرِيدُ دَجَاجاً مَشْوِيّاً وَأَرُزّاً وَعَصِيراً.',
      'Urīdu dajājan mashwiyyan wa aruzzan wa ʿaṣīran.',
      'I would like grilled chicken, rice, and juice.',
    ],
    wrongOptions: ['Good morning brother', 'My suitcase is heavy', 'I have an appointment'],
  },
  {
    n: 26,
    stage: 2,
    theme: 'food',
    title: 'Asking for the Bill & Payment',
    arabicTitle: 'طَلَبُ الْحِسَابِ وَالدَّفْعُ',
    vocab: [
      ['الْحِسَابَ مِنْ فَضْلِكَ', 'Al-ḥisāba min faḍlik', 'The bill / check, please', 'Say this politely when ready to pay at any cafe or restaurant.'],
      ['هَلْ تَقْبَلُونَ الْبِطَاقَةَ؟', 'Hal taqbalūna l-biṭāqah?', 'Do you accept card payment?', 'Biṭāqah = bank card / credit card.'],
      ['سَأَدْفَعُ نَقْداً', 'Sa-adfaʿu naqdan', 'I will pay in cash', 'Naqdan means cash!'],
    ],
    dialogue: [
      'لَوْ سَمَحْتَ، الْحِسَابَ مِنْ فَضْلِكَ.',
      'Law samaḥt, al-ḥisāba min faḍlik.',
      'Excuse me, the bill please.',
      'تَفَضَّلْ، هَلْ تَدْفَعُ بِالْبِطَاقَةِ أَمْ نَقْداً؟',
      'Tafaḍḍal, hal tadfaʿu bi-l-biṭāqati am naqdan?',
      'Here you are, will you pay by card or cash?',
    ],
    wrongOptions: ['Where is the pharmacy?', 'Nice to meet you', 'Look at the moon'],
  },
  {
    n: 27,
    stage: 2,
    theme: 'food',
    title: 'Describing Taste & Flavors',
    arabicTitle: 'وَصْفُ الطَّعْمِ وَالنَّكْهَةِ',
    vocab: [
      ['لَذِيذٌ جِدّاً!', 'Ladhīdhun jiddan!', 'Very delicious!', 'Remember the soft dh sound twice in ladhīdh!'],
      ['حَارٌّ · بَارِدٌ · دَافِئٌ', 'Ḥārr · Bārid · Dāfiʾ', 'Spicy / Hot · Cold · Warm', 'Used for both food temperature and spicy dishes!'],
      ['حُلْوٌ · مَالِحٌ · حَامِضٌ', 'Ḥulw · Māliḥ · Ḥāmiḍ', 'Sweet · Salty · Sour', 'Describe every meal naturally like a local foodie.'],
    ],
    dialogue: [
      'كَيْفَ طَعْمُ الشُّورْبَةِ؟',
      'Kayfa ṭaʿmu sh-shūrbah?',
      'How does the soup taste?',
      'إِنَّهَا دَافِئَةٌ وَلَذِيذَةٌ جِدّاً!',
      'Innahā dāfiʾatun wa ladhīdhatun jiddan!',
      'It is warm and very delicious!',
    ],
    wrongOptions: ['Turn left after the bank', 'My jacket is blue', 'It is six o’clock'],
  },
  {
    n: 28,
    stage: 2,
    theme: 'food',
    title: 'Kitchen Utensils & Tableware',
    arabicTitle: 'أَدَوَاتُ الْمَطْبَخِ وَالْمَائِدَةِ',
    vocab: [
      ['مِلْعَقَةٌ · شَوْكَةٌ · سِكِّينٌ', 'Milʿaqah · Shawkah · Sikkīn', 'Spoon · Fork · Knife', 'Ask for an extra spoon: Milʿaqah iḍāfiyyah min faḍlik.'],
      ['طَبَقٌ · كُوبٌ · إِبْرِيقٌ', 'Ṭabaq · Kūb · Ibrīq', 'Plate · Glass/Cup · Pitcher/Kettle', 'Clean words you use every mealtime.'],
      ['مِنْدِيلٌ نَظِيفٌ', 'Mindīlun naẓīf', 'A clean napkin / tissue', 'Mindīl means tissue or napkin.'],
    ],
    dialogue: [
      'هَلْ يُمْكِنُنِي الْحُصُولُ عَلَى مِلْعَقَةٍ؟',
      'Hal yumkinunī l-ḥuṣūlu ʿalā milʿaqah?',
      'May I have a spoon please?',
      'بِالتَّأْكِيدِ، تَفَضَّلْ مِلْعَقَةً وَمِنْدِيلاً.',
      'Bi-t-taʾkīd, tafaḍḍal milʿaqatan wa mindīlan.',
      'Certainly, here are a spoon and a napkin.',
    ],
    wrongOptions: ['I arrived yesterday night', 'My grandfather is wise', 'Today is Wednesday'],
  },
  {
    n: 29,
    stage: 2,
    theme: 'market',
    title: 'At the Grocery Market',
    arabicTitle: 'فِي السُّوقِ وَالْبَقَّالَةِ',
    vocab: [
      ['بِكَمْ هَذَا؟', 'Bi-kam hādhā?', 'How much is this?', 'The single most useful market phrase in Arabic!'],
      ['أُرِيدُ كِيلُو وَاحِداً', 'Urīdu kīlū wāḥidan', 'I want one kilogram', 'Used for fruits, dates, cheese, and meat.'],
      ['هَلْ عِنْدَكَ كِيسٌ؟', 'Hal ʿindaka kīs?', 'Do you have a bag?', 'Kīs means shopping bag!'],
    ],
    dialogue: [
      'بِكَمْ كِيلُو التُّفَّاحِ الْأَحْمَرِ؟',
      'Bi-kam kīlū t-tuffāḥi l-aḥmar?',
      'How much is a kilo of red apples?',
      'بِعَشَرَةِ رِيَالَاتٍ فَقَطْ!',
      'Bi-ʿasharati riyālātin faqaṭ!',
      'Only ten riyals!',
    ],
    wrongOptions: ['Where is the doctor?', 'Good night mother', 'My meeting is at noon'],
  },
  {
    n: 30,
    stage: 2,
    theme: 'numbers',
    title: 'Numbers 30 to 1000 & Money',
    arabicTitle: 'الْأَعْدَادُ الْكَبِيرَةُ وَالنُّقُودُ',
    vocab: [
      ['ثَلَاثُونَ · أَرْبَعُونَ · خَمْسُونَ', 'Thalāthūn · Arbaʿūn · Khamsūn', 'Thirty · Forty · Fifty', 'Just add -ūn to the root number!'],
      ['مِئَةٌ · مِئَتَانِ · خَمْسُمِئَةٍ', 'Miʾah · Miʾatān · Khamsumiʾah', '100 · 200 · 500', 'Miʾatān = two hundred (dual ending -ān).'],
      ['أَلْفٌ', 'Alf', 'One thousand (1,000)', 'Plural: Ālāf (آلَاف).'],
    ],
    dialogue: [
      'كَمِ السِّعْرُ الْإِجْمَالِيُّ مِنْ فَضْلِكَ؟',
      'Kami s-siʿru l-ijmālī min faḍlik?',
      'What is the total price please?',
      'الْمَجْمُوعُ مِئَةٌ وَخَمْسُونَ دُولَاراً.',
      'Al-majmūʿu miʾatun wa khamsūna dūlāran.',
      'The total is one hundred and fifty dollars.',
    ],
    wrongOptions: ['I woke up at Fajr', 'Look out the window', 'Let us walk together'],
  },
  {
    n: 31,
    stage: 2,
    theme: 'clothes',
    title: 'Clothing & Traditional Wear',
    arabicTitle: 'الْمَلَابِسُ وَالْأَزْيَاءُ',
    vocab: [
      ['قَمِيصٌ · بَنْطَلُونٌ · حِذَاءٌ', 'Qamīṣ · Banṭalūn · Ḥidhāʾ', 'Shirt · Trousers · Shoes', 'Fun fact: "Qamīṣ" is even mentioned in Surah Yusuf!'],
      ['ثَوْبٌ · عَبَاءَةٌ · حِجَابٌ', 'Thawb · ʿAbāʾah · Ḥijāb', 'Thobe · Abaya · Hijab', 'Traditional modest clothing worn proudly across the Arab world.'],
      ['سُتْرَةٌ دَافِئَةٌ', 'Sutratun dāfiʾah', 'A warm jacket / coat', 'Essential when winter evenings cool down.'],
    ],
    dialogue: [
      'أَبْحَثُ عَنْ قَمِيصٍ أَبْيَضَ وَحِذَاءٍ.',
      'Abḥathu ʿan qamīṣin abyaḍa wa ḥidhāʾ.',
      'I am looking for a white shirt and shoes.',
      'تَفَضَّلْ، قِسْمُ الْمَلَابِسِ الرِّجَالِيَّةِ هُنَا.',
      'Tafaḍḍal, qismu l-malābisi r-rijāliyyati hunā.',
      'Here you are, the men’s clothing section is right here.',
    ],
    wrongOptions: ['How is the weather?', 'Order pizza for lunch', 'Turn off the light'],
  },
  {
    n: 32,
    stage: 2,
    theme: 'clothes',
    title: 'Sizes & Trying Things On',
    arabicTitle: 'الْمَقَاسَاتُ وَالْقِيَاسُ',
    vocab: [
      ['صَغِيرٌ · وَسَطٌ · كَبِيرٌ', 'Ṣaghīr · Wasaṭ · Kabīr', 'Small · Medium · Large', 'Ask easily: Hal ʿindakum maqāsun akbar? (Do you have a larger size?)'],
      ['أَيْنَ غُرْفَةُ الْقِيَاسِ؟', 'Ayna ghurfatu l-qiyās?', 'Where is the fitting room?', 'Qiyās means measuring / trying on.'],
      ['هَذَا مُنَاسِبٌ تَمَاماً', 'Hādhā munāsibun tamāman', 'This fits / suits perfectly', 'Munāsib = suitable / good fit.'],
    ],
    dialogue: [
      'هَلْ عِنْدَكُمْ مَقَاسٌ أَكْبَرُ مِنْ هَذَا؟',
      'Hal ʿindakum maqāsun akbaru min hādhā?',
      'Do you have a larger size than this?',
      'نَعَمْ، جَرِّبْ هَذَا، هُوَ مَقَاسٌ كَبِيرٌ.',
      'Naʿam, jarrib hādhā, huwa maqāsun kabīr.',
      'Yes, try this one, it is a large size.',
    ],
    wrongOptions: ['Good afternoon friend', 'Bring two plates of salad', 'Go straight ahead'],
  },
  {
    n: 33,
    stage: 2,
    theme: 'market',
    title: 'Bargaining Politely in the Souk',
    arabicTitle: 'التَّفَاوُضُ فِي السُّوقِ',
    vocab: [
      ['هَذَا غَالٍ قَلِيلاً', 'Hādhā ghālin qalīlan', 'This is a little expensive', 'Gentle, friendly phrase—never rude!'],
      ['هَلْ هُنَاكَ خَصْمٌ؟', 'Hal hunāka khaṣm?', 'Is there a discount?', 'Khaṣm = discount.'],
      ['أَعْطِنِي سِعْراً جَيِّداً', 'Aʿṭinī siʿran jayyidan', 'Give me a good price', 'Keep smiling while negotiating—it is part of warm souk culture!'],
    ],
    dialogue: [
      'السَّجَّادَةُ جَمِيلَةٌ، لَكِنَّهَا غَالِيَةٌ قَلِيلاً.',
      'As-sajjādatu jamīlah, lākinnahā ghāliyatun qalīlan.',
      'The rug is beautiful, though it is a bit expensive.',
      'لِأَجْلِكَ، سَأَعْمَلُ لَكَ خَصْماً جَيِّداً!',
      'Li-ajlika, sa-aʿmalu laka khaṣman jayyidan!',
      'For you, I will make a great discount for you!',
    ],
    wrongOptions: ['My brother is a student', 'I stayed at a hotel', 'It starts at ten'],
  },
  {
    n: 34,
    stage: 2,
    theme: 'family',
    title: 'Describing People & Character',
    arabicTitle: 'وَصْفُ النَّاسِ وَالصِّفَاتِ',
    vocab: [
      ['كَرِيمٌ · لَطِيفٌ · صَادِقٌ', 'Karīm · Laṭīf · Ṣādiq', 'Generous · Kind · Truthful', 'Highest praised character qualities in Arabic.'],
      ['طَوِيلٌ · قَصِيرٌ · نَشِيطٌ', 'Ṭawīl · Qaṣīr · Nashīṭ', 'Tall · Short · Energetic/Active', 'Add -ah (ة) for feminine adjectives: ṭawīlah, nashīṭah.'],
      ['مُجْتَهِدٌ وَذَكِيٌّ', 'Mujtahidun wa dhakī', 'Hardworking and smart', 'Great encouragement for kids and students!'],
    ],
    dialogue: [
      'كَيْفَ هُوَ زَمِيلُكَ فِي الْعَمَلِ؟',
      'Kayfa huwa zamīluka fī l-ʿamal?',
      'How is your colleague at work?',
      'هُوَ رَجُلٌ كَرِيمٌ وَصَادِقٌ وَمُجْتَهِدٌ جِدّاً.',
      'Huwa rajulun karīmun wa ṣādiqun wa mujtahidun jiddan.',
      'He is a generous, honest, and very hardworking man.',
    ],
    wrongOptions: ['Five hundred riyals please', 'Open the pharmacy door', 'Take a yellow taxi'],
  },
  {
    n: 35,
    stage: 2,
    theme: 'masjid',
    title: 'Morning & Evening Daily Routine',
    arabicTitle: 'الرُّوتِينُ الْيَوْمِيُّ',
    vocab: [
      ['أَسْتَيْقِظُ بَاكِراً', 'Astayqiẓu bākiran', 'I wake up early', 'Start your day describing your real morning steps!'],
      ['أَتَوَضَّأُ وَأُصَلِّي الْفَجْرَ', 'Atawaḍḍaʾu wa uṣallī l-Fajr', 'I make Wudu and pray Fajr', 'Every Muslim learner’s cherished daily routine.'],
      ['أَنَامُ مُبَكِّراً', 'Anāmu mubakkiran', 'I go to sleep early', 'Anāmu = I sleep.'],
    ],
    dialogue: [
      'مَتَى تَسْتَيْقِظُ كُلَّ صَبَاحٍ؟',
      'Matā tastayqiẓu kulla ṣabāḥ?',
      'When do you wake up every morning?',
      'أَسْتَيْقِظُ قَبْلَ الْفَجْرِ وَأُصَلِّي ثُمَّ أَقْرَأُ الْقُرْآنَ.',
      'Astayqiẓu qabla l-Fajr wa uṣallī thumma aqraʾu l-Qurʾān.',
      'I wake up before Fajr, pray, and then read the Quran.',
    ],
    wrongOptions: ['Where is the baggage claim?', 'These oranges are sour', 'Check the receipt'],
  },
  {
    n: 36,
    stage: 2,
    theme: 'family',
    title: 'Household Chores & Tidying Up',
    arabicTitle: 'تَرْتِيبُ الْبَيْتِ',
    vocab: [
      ['أُرَتِّبُ الْغُرْفَةَ', 'Urattibu l-ghurfata', 'I tidy / organize the room', 'Urattibu = I arrange neatly.'],
      ['أَغْسِلُ الصُّحُونَ', 'Aghsilu ṣ-ṣuḥūn', 'I wash the dishes', 'Ṣaḥn (plate) -> plural ṣuḥūn (dishes).'],
      ['الْبَيْتُ نَظِيفٌ وَمُرَتَّبٌ', 'Al-baytu naẓīfun wa murattab', 'The house is clean and tidy', 'Naẓīf = clean!'],
    ],
    dialogue: [
      'هَلْ تُسَاعِدُ فِي أَعْمَالِ الْبَيْتِ؟',
      'Hal tusāʿidu fī aʿmāli l-bayt?',
      'Do you help with housework?',
      'نَعَمْ، أُرَتِّبُ غُرْفَتِي وَأَغْسِلُ الصُّحُونَ.',
      'Naʿam, urattibu ghurfatī wa aghsilu ṣ-ṣuḥūn.',
      'Yes, I tidy my room and wash the dishes.',
    ],
    wrongOptions: ['Take the metro line two', 'My fever is gone', 'Let us book a hotel'],
  },
  {
    n: 37,
    stage: 2,
    theme: 'office',
    title: 'Hobbies & Weekend Activities',
    arabicTitle: 'الْهِوَايَاتُ وَأَوْقَاتُ الْفَرَاغِ',
    vocab: [
      ['مَا هِوَايَتُكَ الْمُفَضَّلَةُ؟', 'Mā hiwāyatuka l-mufaḍḍalah?', 'What is your favorite hobby?', 'Hiwāyah means hobby or passion.'],
      ['أُحِبُّ الْقِرَاءَةَ وَالسَّفَرَ', 'Uḥibbu l-qirāʾata wa s-safar', 'I love reading and traveling', 'Great conversation starter when meeting new friends.'],
      ['فِي عُطْلَةِ نِهَايَةِ الْأُسْبُوعِ', 'Fī ʿuṭlati nihāyati l-usbūʿ', 'On the weekend', 'ʿUṭlah means holiday or time off.'],
    ],
    dialogue: [
      'مَاذَا تَفْعَلُ فِي عُطْلَةِ نِهَايَةِ الْأُسْبُوعِ؟',
      'Mādhā tafʿalu fī ʿuṭlati nihāyati l-usbūʿ?',
      'What do you do on the weekend?',
      'أَزُورُ أَقَارِبِي وَأَقْرَأُ كِتَاباً مُفِيداً.',
      'Azūru aqāribī wa aqraʾu kitāban mufīdan.',
      'I visit my relatives and read a beneficial book.',
    ],
    wrongOptions: ['Two tickets to Jeddah', 'Do you accept cash?', 'Add lemon to the salad'],
  },
  {
    n: 38,
    stage: 2,
    theme: 'celebration',
    title: 'Sports & Staying Active',
    arabicTitle: 'الرِّيَاضَةُ وَالنَّشَاطُ',
    vocab: [
      ['كُرَةُ الْقَدَمِ · السِّبَاحَةُ', 'Kuratu l-qadam · As-sibāḥah', 'Football (Soccer) · Swimming', 'Kurah = ball; qadam = foot.'],
      ['أُمَارِسُ الرِّيَاضَةَ كُلَّ يَوْمٍ', 'Umārisu r-riyāḍata kulla yawm', 'I exercise every day', 'Riyāḍah means sports / physical exercise.'],
      ['الْمَشْيُ مُفِيدٌ لِلصِّحَّةِ', 'Al-mashyu mufīdun li-ṣ-ṣiḥḥah', 'Walking is healthy / beneficial', 'Ṣiḥḥah = health!'],
    ],
    dialogue: [
      'أَيَّ رِيَاضَةٍ تُفَضِّلُ؟',
      'Ayya riyāḍatin tufaḍḍil?',
      'Which sport do you prefer?',
      'أُحِبُّ السِّبَاحَةَ وَالْمَشْيَ فِي الصَّبَاحِ.',
      'Uḥibbu s-sibāḥata wa l-mashya fī ṣ-ṣabāḥ.',
      'I love swimming and walking in the morning.',
    ],
    wrongOptions: ['Where is the currency exchange?', 'Passport number please', 'Put the milk in the fridge'],
  },
  {
    n: 39,
    stage: 2,
    theme: 'greetings',
    title: 'Expressing Emotions & Feelings',
    arabicTitle: 'الْمَشَاعِرُ وَالْأَحَاسِيسُ',
    vocab: [
      ['سَعِيدٌ · مُتَحَمِّسٌ · مُرْتَاحٌ', 'Saʿīd · Mutaḥammis · Murtāḥ', 'Happy · Excited · Relaxed/At ease', 'Use saʿīdah / mutaḥammisah for feminine.'],
      ['مُتْعَبٌ قَلِيلاً', 'Mutʿabun qalīlan', 'A little tired', 'Natural phrase after a long workday or journey.'],
      ['لَا تَقْلَقْ، كُلُّ شَيْءٍ بِخَيْرٍ', 'Lā taqlaq, kullu shayʾin bi-khayr', 'Don’t worry, everything is fine', 'Warm reassuring phrase for friends and family.'],
    ],
    dialogue: [
      'أَنْتَ تَبْدُو سَعِيداً جِدّاً الْيَوْمَ!',
      'Anta tabdū saʿīdan jiddan l-yawm!',
      'You look very happy today!',
      'نَعَمْ، أَنَا مُتَحَمِّسٌ لِأَنَّنِي أَتَقَدَّمُ فِي الْعَرَبِيَّةِ!',
      'Naʿam, ana mutaḥammisun li-annanī ataqaddamu fī l-ʿArabiyyah!',
      'Yes, I am excited because I am making progress in Arabic!',
    ],
    wrongOptions: ['Medium size shirt', 'Three hundred dollars', 'Turn right at the corner'],
  },
  {
    n: 40,
    stage: 2,
    theme: 'mastery',
    title: 'Stage 2 Daily Conversation Checkpoint',
    arabicTitle: 'تَحَدِّي الْمَرْحَلَةِ الثَّانِيَةِ',
    vocab: [
      ['مَا أَلَذَّ هَذَا الطَّعَامَ!', 'Mā aladhdha hādhā ṭ-ṭaʿām!', 'How delicious this food is!', 'Exclamation style: Mā + a-pattern + noun!'],
      ['بِكَمْ هَذَا كُلُّهُ؟', 'Bi-kam hādhā kulluhu?', 'How much is all of this together?', 'At checkout when buying several groceries or clothes.'],
      ['جَزَاكَ اللَّهُ خَيْراً', 'Jazāka llāhu khayran', 'May Allah reward you with goodness', 'The finest expression of gratitude in Arabic!'],
    ],
    dialogue: [
      'الطَّعَامُ لَذِيذٌ جِدّاً، كَمِ الْحِسَابُ كُلُّهُ؟',
      'Aṭ-ṭaʿāmu ladhīdhun jiddan, kami l-ḥisābu kulluh?',
      'The food is very delicious, how much is the whole bill?',
      'خَمْسُونَ رِيَالاً، بِالْهَنَاءِ وَالشِّفَاءِ!',
      'Khamsūna riyālan, bi-l-hanāʾi wa sh-shifāʾ!',
      'Fifty riyals, enjoy your meal in health!',
    ],
    wrongOptions: ['My passport expired yesterday', 'Gate seven is downstairs', 'See you at the office'],
  },

  // =========================================================================
  // STAGE 3: LEVELS 41-60 (CITY, TRAVEL, MASJID & HEALTH)
  // =========================================================================
  {
    n: 41,
    stage: 3,
    theme: 'travel',
    title: 'Asking & Giving Directions',
    arabicTitle: 'السُّؤَالُ عَنِ الِاتِّجَاهَاتِ',
    vocab: [
      ['يَمِينٌ · يَسَارٌ · إِلَى الْأَمَامِ', 'Yamīn · Yasār · Ilā l-amām', 'Right · Left · Straight ahead', 'Follow with ʿalā l-yamīn (on the right) or ilā l-yasār (to the left).'],
      ['بِجَانِبِ · مُقَابِلَ · قَرِيبٌ مِنْ', 'Bi-jānibi · Muqābila · Qarībun min', 'Next to · Opposite · Close to', 'Pinpoint landmarks with confidence.'],
      ['لَوْ سَمَحْتَ، أَيْنَ السُّوقُ؟', 'Law samaḥt, ayna s-sūq?', 'Excuse me, where is the market?', 'Always start politely with Law samaḥt!'],
    ],
    dialogue: [
      'لَوْ سَمَحْتَ، أَيْنَ مَحَطَّةُ الْحَافِلَاتِ؟',
      'Law samaḥt, ayna maḥaṭṭatu l-ḥāfilāt?',
      'Excuse me, where is the bus station?',
      'امْشِ إِلَى الْأَمَامِ ثُمَّ خُذِ الْيَمِينَ، إِنَّهَا مُقَابِلَ الْمَسْجِدِ.',
      'Imshi ilā l-amām thumma khudhi l-yamīn, innahā muqābila l-masjid.',
      'Walk straight ahead then take a right, it is opposite the mosque.',
    ],
    wrongOptions: ['Milk and eggs please', 'My favorite color is red', 'Two cups of coffee'],
  },
  {
    n: 42,
    stage: 3,
    theme: 'travel',
    title: 'Taking a Taxi & Rideshare',
    arabicTitle: 'رُكُوبُ سَيَّارَةِ الْأُجْرَةِ',
    vocab: [
      ['إِلَى الْمَطَارِ مِنْ فَضْلِكَ', 'Ilā l-maṭāri min faḍlik', 'To the airport, please', 'Say Ilā + place name when getting into any cab.'],
      ['تَوَقَّفْ هُنَا مِنْ فَضْلِكَ', 'Tawaqqaf hunā min faḍlik', 'Please stop here', 'When you reach your exact destination.'],
      ['كَمِ الْأُجْرَةُ؟', 'Kami l-ujrah?', 'How much is the fare?', 'Ask clearly before starting a meter-free trip!'],
    ],
    dialogue: [
      'السَّلَامُ عَلَيْكُمْ، إِلَى الْفُنْدُقِ الْمَرْكَزِيِّ مِنْ فَضْلِكَ.',
      'As-salāmu ʿalaykum, ilā l-funduqi l-markazī min faḍlik.',
      'Peace be upon you, to the Central Hotel please.',
      'أَهْلاً، الطَّرِيقُ سَالِكٌ وَسَنَصِلُ خِلَالَ عَشْرِ دَقَائِقَ.',
      'Ahlan, aṭ-ṭarīqu sālikun wa sanaṣilu khilāla ʿashri daqāʾiq.',
      'Welcome, the road is clear and we will arrive within ten minutes.',
    ],
    wrongOptions: ['This apple is fresh', 'I wake up at five', 'My sister is happy'],
  },
  {
    n: 43,
    stage: 3,
    theme: 'travel',
    title: 'Public Bus & Metro Station',
    arabicTitle: 'الْحَافِلَةُ وَمَحَطَّةُ الْمِتْرُو',
    vocab: [
      ['تَذْكِرَةُ ذَهَابٍ وَعَوْدَةٍ', 'Tadhkiratu dhahābin wa ʿawdah', 'Round-trip ticket', 'Dhahāb = going; ʿawdah = returning.'],
      ['مَتَى يَصِلُ الْقِطَارُ؟', 'Matā yaṣilu l-qiṭār?', 'When does the train arrive?', 'Qiṭār = train; ḥāfilah = bus.'],
      ['أَيُّ رَصِيفٍ؟', 'Ayyu raṣīf?', 'Which platform?', 'Essential at busy metro and rail hubs.'],
    ],
    dialogue: [
      'أُرِيدُ تَذْكِرَةَ ذَهَابٍ وَعَوْدَةٍ إِلَى الْمَرْكَزِ.',
      'Urīdu tadhkirata dhahābin wa ʿawdatin ilā l-markaz.',
      'I want a round-trip ticket to downtown.',
      'تَفَضَّلْ، الْقِطَارُ يَنْطَلِقُ مِنَ الرَّصِيفِ الثَّانِي.',
      'Tafaḍḍal, al-qiṭāru yanṭaliqu mina r-raṣīfi th-thānī.',
      'Here you are, the train departs from platform two.',
    ],
    wrongOptions: ['Bring warm soup', 'Wash the plates', 'Orange shirt medium'],
  },
  {
    n: 44,
    stage: 3,
    theme: 'airport',
    title: 'Airport Check-in & Luggage',
    arabicTitle: 'فِي الْمَطَارِ وَتَسْجِيلُ الْحَقَائِبِ',
    vocab: [
      ['جَوَازُ السَّفَرِ وَالتَّذْكِرَةُ', 'Jawāzu s-safari wa t-tadhkirah', 'Passport and ticket', 'Jawāz literally means permit to cross.'],
      ['حَقِيبَةُ السَّفَرِ · بَوَّابَةُ الصُّعُودِ', 'Ḥaqībatu s-safar · Bawwābatu ṣ-ṣuʿūd', 'Suitcase · Boarding gate', 'Bawwābah = gate.'],
      ['بِطَاقَةُ الصُّعُودِ', 'Biṭāqatu ṣ-ṣuʿūd', 'Boarding pass', 'Hand over jawāz + biṭāqah at the counter.'],
    ],
    dialogue: [
      'جَوَازُ السَّفَرِ مِنْ فَضْلِكَ، كَمْ حَقِيبَةً مَعَكَ؟',
      'Jawāzu s-safari min faḍlik, kam ḥaqībatan maʿak?',
      'Passport please, how many bags do you have?',
      'مَعِي حَقِيبَةٌ وَاحِدَةٌ فَقَطْ، أَيْنَ بَوَّابَةُ الصُّعُودِ؟',
      'Maʿī ḥaqībatun wāḥidatun faqaṭ, ayna bawwābatu ṣ-ṣuʿūd?',
      'I have only one bag, where is the boarding gate?',
    ],
    wrongOptions: ['A kilo of bananas', 'My friend is generous', 'Close the window'],
  },
  {
    n: 45,
    stage: 3,
    theme: 'airport',
    title: 'Passport Control & Arrival',
    arabicTitle: 'الْجَوَازَاتُ وَالْوُصُولُ',
    vocab: [
      ['مَا غَرَضُ الزِّيَارَةِ؟', 'Mā gharaḍu z-ziyārah?', 'What is the purpose of your visit?', 'Answer clearly: Siyāḥah (Tourism), ʿUmrah, or ʿAmal (Work).'],
      ['سَأُقِيمُ أُسْبُوعاً وَاحِداً', 'Sa-uqīmu usbūʿan wāḥidan', 'I will stay for one week', 'Uqīmu = I stay / reside temporarily.'],
      ['مَرْحَباً بِكُمْ فِي بَلَدِنَا', 'Marḥaban bikum fī baladinā', 'Welcome to our country!', 'Friendly immigration greeting upon stamping.'],
    ],
    dialogue: [
      'مَا غَرَضُ زِيَارَتِكَ وَكَمْ سَتُقِيمُ؟',
      'Mā gharaḍu ziyāratika wa kam satuqīm?',
      'What is the purpose of your visit and how long will you stay?',
      'زِيَارَةُ عُمْرَةٍ وَسِيَاحَةٍ لِمُدَّةِ عَشَرَةِ أَيَّامٍ.',
      'Ziyāratu ʿUmratin wa siyāḥatin li-muddati ʿasharati ayyām.',
      'Umrah and tourism visit for a duration of ten days.',
    ],
    wrongOptions: ['This tea is very hot', 'Two spoons please', 'The bedroom is blue'],
  },
  {
    n: 46,
    stage: 3,
    theme: 'travel',
    title: 'Hotel Check-in & Reservations',
    arabicTitle: 'حَجْزُ الْفُنْدُقِ',
    vocab: [
      ['لَدَيَّ حَجْزٌ بِاسْمِ...', 'Ladayya ḥajzun bi-smi...', 'I have a reservation under the name...', 'Ḥajz = booking / reservation.'],
      ['غُرْفَةٌ بِسَرِيرَيْنِ', 'Ghurfatun bi-sarīrayn', 'A room with two beds', 'Sarīr = bed; -ayn makes any noun two ("two beds").'],
      ['هَلِ الْفَطُورُ مَشْمُولٌ؟', 'Hali l-faṭūru mashmūl?', 'Is breakfast included?', 'Mashmūl = included!'],
    ],
    dialogue: [
      'مَسَاءُ الْخَيْرِ، لَدَيَّ حَجْزٌ لِثَلَاثِ لَيَالٍ.',
      'Masāʾu l-khayr, ladayya ḥajzun li-thalāthi layāl.',
      'Good evening, I have a booking for three nights.',
      'أَهْلاً بِكَ! تَفَضَّلْ مِفْتَاحَ الْغُرْفَةِ رَقْمَ ٢٠٤.',
      'Ahlan bika! Tafaḍḍal miftāḥa l-ghurfati raqm 204.',
      'Welcome! Here is the key for room number 204.',
    ],
    wrongOptions: ['Buy tomatoes at the market', 'My sister reads daily', 'It is cloudy today'],
  },
  {
    n: 47,
    stage: 3,
    theme: 'phone',
    title: 'Hotel Room Requests & Wi-Fi',
    arabicTitle: 'خَدَمَاتُ الْغُرْفَةِ وَالْإِنْتَرْنِتُ',
    vocab: [
      ['مَا كَلِمَةُ السِّرِّ لِلْوَايْ فَايْ؟', 'Mā kalimatu s-sirri li-l-wāy fāy?', 'What is the Wi-Fi password?', 'Kalimatu s-sirr literally means "the secret word"!'],
      ['أَحْتَاجُ مِنْشَفَةً إِضَافِيَّةً', 'Aḥtāju minshafatan iḍāfiyyah', 'I need an extra towel', 'Minshafah = towel; iḍāfiyyah = extra.'],
      ['التَّكْيِيفُ لَا يَعْمَلُ جَيِّداً', 'At-takyīfu lā yaʿmalu jayyidan', 'The air conditioning is not working well', 'Takyīf = AC / climate control.'],
    ],
    dialogue: [
      'مِنْ فَضْلِكَ، مَا رَمْزُ الْوَايْ فَايْ؟',
      'Min faḍlik, mā ramzu l-wāy fāy?',
      'Please, what is the Wi-Fi code?',
      'الرَّمْزُ مَكْتُوبٌ عَلَى بِطَاقَةِ الْغُرْفَةِ.',
      'Ar-ramzu maktūbun ʿalā biṭāqati l-ghurfah.',
      'The code is written on the room key card.',
    ],
    wrongOptions: ['Fresh dates and honey', 'Football match on Sunday', 'How tall is he?'],
  },
  {
    n: 48,
    stage: 3,
    theme: 'travel',
    title: 'City Landmarks & Important Places',
    arabicTitle: 'مَعَالِمُ الْمَدِينَةِ',
    vocab: [
      ['الْمَسْجِدُ · الْمُسْتَشْفَى · الصَّيْدَلِيَّةُ', 'Al-masjid · Al-mustashfā · Aṣ-ṣaydaliyyah', 'Mosque · Hospital · Pharmacy', 'Mustashfā comes from shifāʾ (healing!).'],
      ['الْمَتْحَفُ · الْمَكْتَبَةُ · الْحَدِيقَةُ', 'Al-matḥaf · Al-maktabah · Al-ḥadīqah', 'Museum · Library/Bookstore · Park', 'Places to visit and explore with family.'],
      ['مَرْكَزُ التَّسَوُّقِ قَرِيبٌ', 'Markazu t-tasawwuqi qarīb', 'The shopping mall is nearby', 'Tasawwuq = shopping.'],
    ],
    dialogue: [
      'هَلْ يَوْجَدُ مَتْحَفٌ أَوْ حَدِيقَةٌ قَرِيبَةٌ؟',
      'Hal yūjadu matḥafun aw ḥadīqatun qarībah?',
      'Is there a museum or park nearby?',
      'نَعَمْ، الْحَدِيقَةُ الْكَبِيرَةُ بَعْدَ الْمَسْجِدِ مُبَاشَرَةً.',
      'Naʿam, al-ḥadīqatu l-kabīratu baʿda l-masjidi mubāsharatan.',
      'Yes, the big park is right after the mosque.',
    ],
    wrongOptions: ['I ate cheese for breakfast', 'The shirt is small', 'Fourteen apples please'],
  },
  {
    n: 49,
    stage: 3,
    theme: 'masjid',
    title: 'At the Masjid & Prayer Times',
    arabicTitle: 'فِي الْمَسْجِدِ وَأَوْقَاتُ الصَّلَاةِ',
    vocab: [
      ['أَيْنَ مَكَانُ الْوُضُوءِ؟', 'Ayna makānu l-wuḍūʾ?', 'Where is the Wudu area?', 'Clean essential question at any Masjid or airport prayer hall.'],
      ['مَتَى يُؤَذَّنُ لِلْعَصْرِ؟', 'Matā yuʾadhdhanu li-l-ʿAṣr?', 'When is the Adhan for Asr?', 'Replace al-ʿAṣr with aẓ-Ẓuhr, al-Maghrib, or al-ʿIshāʾ.'],
      ['تَقَبَّلَ اللَّهُ صَلَاتَكُمْ', 'Taqabbala llāhu ṣalātakum', 'May Allah accept your prayer', 'Warm dua shared after finishing Salah beside someone.'],
    ],
    dialogue: [
      'السَّلَامُ عَلَيْكُمْ، أَيْنَ مَكَانُ الْوُضُوءِ مِنْ فَضْلِكَ؟',
      'As-salāmu ʿalaykum, ayna makānu l-wuḍūʾi min faḍlik?',
      'Peace be upon you, where is the Wudu area please?',
      'عَلَى يَسَارِكَ بِجَانِبِ الْبَابِ الرَّئِيسِيِّ.',
      'ʿAlā yasārika bi-jānibi l-bābi r-raʾīsī.',
      'On your left next to the main door.',
    ],
    wrongOptions: ['I want grilled chicken', 'Pay with cash please', 'My shoes are brown'],
  },
  {
    n: 50,
    stage: 3,
    theme: 'weather',
    title: 'Weather Forecast & Four Seasons',
    arabicTitle: 'الطَّقْسُ وَالْفُصُولُ الْأَرْبَعَةُ',
    vocab: [
      ['الْجَوُّ مُشْمِسٌ وَدَافِئٌ', 'Al-jawwu mushmisun wa dāfiʾ', 'The weather is sunny and warm', 'Mushmis comes from shams (sun).'],
      ['الْجَوُّ مُمْطِرٌ وَبَارِدٌ', 'Al-jawwu mumṭirun wa bārid', 'The weather is rainy and cold', 'Mumṭir comes from maṭar (rain).'],
      ['الرَّبِيعُ · الصَّيْفُ · الْخَرِيفُ · الشِّتَاءُ', 'Ar-rabīʿ · Aṣ-ṣayf · Al-kharīf · Ash-shitāʾ', 'Spring · Summer · Autumn · Winter', 'All four seasons cleanly mastered!'],
    ],
    dialogue: [
      'كَيْفَ الطَّقْسُ فِي مَدِينَتِكَ الْيَوْمَ؟',
      'Kayfa ṭ-ṭaqsu fī madīnatika l-yawm?',
      'How is the weather in your city today?',
      'الطَّقْسُ لَطِيفٌ جِدّاً وَالسَّمَاءُ صَافِيَةٌ.',
      'Aṭ-ṭaqsu laṭīfun jiddan wa s-samāʾu ṣāfiyah.',
      'The weather is very pleasant and the sky is clear.',
    ],
    wrongOptions: ['Passport and boarding gate', 'Discount on trousers', 'My brother is an engineer'],
  },
  {
    n: 51,
    stage: 3,
    theme: 'health',
    title: 'Body Parts Vocabulary',
    arabicTitle: 'أَعْضَاءُ الْجِسْمِ',
    vocab: [
      ['رَأْسٌ · عَيْنٌ · أُذُنٌ', 'Raʾs · ʿAyn · Udhun', 'Head · Eye · Ear', 'Pairs like eye/ear/hand are grammatically feminine in Arabic!'],
      ['يَدٌ · قَدَمٌ · ظَهْرٌ', 'Yad · Qadam · Ẓahr', 'Hand · Foot · Back', 'Point and say yadī (my hand) or ẓahrī (my back).'],
      ['قَلْبٌ سَلِيمٌ', 'Qalbun salīm', 'A sound / healthy heart', 'Qalb = heart; salīm = sound and healthy.'],
    ],
    dialogue: [
      'هَلْ تُؤْلِمُكَ قَدَمُكَ بَعْدَ الْمَشْيِ؟',
      'Hal tuʾlimuka qadamuka baʿda l-mashy?',
      'Does your foot hurt after walking?',
      'قَلِيلاً، سَأَرْتَاحُ ثُمَّ تَتَحَسَّنُ إِنْ شَاءَ اللَّهُ.',
      'Qalīlan, sa-artāḥu thumma tataḥassanu in shāʾa llāh.',
      'A little, I will rest and it will feel better God willing.',
    ],
    wrongOptions: ['Bring two menus please', 'Where is platform three?', 'The garden is large'],
  },
  {
    n: 52,
    stage: 3,
    theme: 'health',
    title: 'Describing Symptoms at the Clinic',
    arabicTitle: 'فِي الْعِيَادَةِ · وَصْفُ الْأَعْرَاضِ',
    vocab: [
      ['أَشْعُرُ بِصُدَاعٍ شَدِيدٍ', 'Ashʿuru bi-ṣudāʿin shadīd', 'I have a strong headache', 'Ṣudāʿ = headache; ashʿuru bi- = I feel...'],
      ['عِنْدِي حَرَارَةٌ وَزُكَامٌ', 'ʿIndī ḥarāratun wa zukām', 'I have a fever and a cold', 'Ḥarārah literally means heat/temperature.'],
      ['حَلْقِي يُؤْلِمُنِي', 'Ḥalqī yuʾlimunī', 'My throat hurts', 'Yuʾlimunī = causes me pain.'],
    ],
    dialogue: [
      'مِمَّ تَشْكُو يَا أَخِي؟',
      'Mimma tashkū yā akhī?',
      'What brings you in / what is bothering you?',
      'أَشْعُرُ بِصُدَاعٍ وَحَرَارَةٍ مُنْذُ الْأَمْسِ.',
      'Ashʿuru bi-ṣudāʿin wa ḥarāratin mundhu l-ams.',
      'I have had a headache and fever since yesterday.',
    ],
    wrongOptions: ['Turn left at the market', 'I ordered mint tea', 'My favorite color is blue'],
  },
  {
    n: 53,
    stage: 3,
    theme: 'health',
    title: 'Doctor Visit & Medical Advice',
    arabicTitle: 'نَصَائِحُ الطَّبِيبِ',
    vocab: [
      ['خُذْ هَذَا الدَّوَاءَ بَعْدَ الْأَكْلِ', 'Khudh hādhā d-dawāʾa baʿda l-akl', 'Take this medicine after eating', 'Dawāʾ = medicine; akl = food/eating.'],
      ['اشْرَبْ كَثِيراً مِنَ الْمَاءِ', 'Ishrab kathīran mina l-māʾ', 'Drink plenty of water', 'Kathīran = a lot / plenty.'],
      ['لَا بَأْسَ طَهُورٌ إِنْ شَاءَ اللَّهُ', 'Lā baʾsa ṭahūrun in shāʾa llāh', 'No harm, a purification God willing', 'Beautiful prophetic comforting phrase when visiting a patient!'],
    ],
    dialogue: [
      'كَمْ مَرَّةً آَخُذُ هَذَا الدَّوَاءَ؟',
      'Kam marratan ākhudhu hādhā d-dawāʾ?',
      'How many times should I take this medicine?',
      'ثَلَاثَ مَرَّاتٍ يَوْمِيّاً بَعْدَ كُلِّ وَجْبَةٍ.',
      'Thalātha marrātin yawmiyyan baʿda kulli wajbah.',
      'Three times daily after every meal.',
    ],
    wrongOptions: ['Book a double room', 'Check-in starts at two', 'Five kilos of oranges'],
  },
  {
    n: 54,
    stage: 3,
    theme: 'health',
    title: 'At the Pharmacy',
    arabicTitle: 'فِي الصَّيْدَلِيَّةِ',
    vocab: [
      ['أُرِيدُ دَوَاءً لِلزُّكَامِ', 'Urīdu dawāʾan li-z-zukām', 'I want medicine for a cold', 'Quick over-the-counter pharmacy phrase.'],
      ['هَلْ يَحْتَاجُ وَصْفَةً طِبِّيَّةً؟', 'Hal yaḥtāju waṣfatan ṭibbiyyah?', 'Does it require a medical prescription?', 'Waṣfah ṭibbiyyah = doctor’s prescription.'],
      ['أَيْنَ أَقْرَبُ صَيْدَلِيَّةٍ مَفْتُوحَةٍ؟', 'Ayna aqrabu ṣaydaliyyatin maftūḥah?', 'Where is the nearest open pharmacy?', 'Aqrab = nearest; maftūḥah = open!'],
    ],
    dialogue: [
      'لَوْ سَمَحْتَ، أُرِيدُ مُسَكِّناً لِلصُّدَاعِ.',
      'Law samaḥt, urīdu musakkinan li-ṣ-ṣudāʿ.',
      'Excuse me, I need a pain reliever for a headache.',
      'تَفَضَّلْ، خُذْ قُرْصاً وَاحِداً مَعَ كُوبِ مَاءٍ.',
      'Tafaḍḍal, khudh qurṣan wāḥidan maʿa kūbi māʾ.',
      'Here you go, take one tablet with a glass of water.',
    ],
    wrongOptions: ['Welcome to our house', 'My brother plays football', 'It costs ten dollars'],
  },
  {
    n: 55,
    stage: 3,
    theme: 'health',
    title: 'Urgent & Emergency Help',
    arabicTitle: 'حَالَاتُ الطَّوَارِئِ',
    vocab: [
      ['أَحْتَاجُ مُسَاعَدَةً فَوْراً!', 'Aḥtāju musāʿadatan fawran!', 'I need help immediately!', 'Musāʿadah = help; fawran = right away.'],
      ['اتَّصِلْ بِالْإِسْعَافِ · بِالشُّرْطَةِ', 'Ittaṣil bi-l-isʿāf · bi-sh-shurṭah', 'Call the ambulance · Call the police', 'Keep calm and pronounce cleanly.'],
      ['ضَاعَتْ حَقِيبَتِي', 'Ḍāʿat ḥaqībatī', 'My bag is lost / missing', 'Ḍāʿa / ḍāʿat = got lost.'],
    ],
    dialogue: [
      'عَفْواً، ضَاعَ جَوَازُ سَفَرِي فِي الْمَحَطَّةِ!',
      'ʿAfwan, ḍāʿa jawāzu safarī fī l-maḥaṭṭah!',
      'Excuse me, my passport got lost at the station!',
      'لَا تَقْلَقْ، سَنَتَّصِلُ بِمَكْتَبِ الْمَفْقُودَاتِ فَوْراً.',
      'Lā taqlaq, sanattaṣilu bi-maktabi l-mafqūdāti fawran.',
      'Do not worry, we will call the lost-and-found office right away.',
    ],
    wrongOptions: ['Mint tea with honey', 'What a sunny morning', 'Read chapter three'],
  },
  {
    n: 56,
    stage: 3,
    theme: 'office',
    title: 'Post Office & Parcel Delivery',
    arabicTitle: 'الْبَرِيدُ وَإِرْسَالُ الطُّرُودِ',
    vocab: [
      ['أُرِيدُ إِرْسَالَ هَذَا الطَّرْدِ', 'Urīdu irsāla hādhā ṭ-ṭard', 'I want to send this parcel', 'Ṭard = parcel/package; risālah = letter.'],
      ['مَا هُوَ الْعُنْوَانُ وَالرَّمْزُ الْبَرِيدِيُّ؟', 'Mā huwa l-ʿunwānu wa r-ramzu l-barīdī?', 'What is the address and postal code?', 'Essential for receiving deliveries and online orders.'],
      ['مَتَى يَصِلُ الطَّرْدُ؟', 'Matā yaṣilu ṭ-ṭard?', 'When will the package arrive?', 'Great for couriers!'],
    ],
    dialogue: [
      'أُرِيدُ إِرْسَالَ هَذَا الطَّرْدِ إِلَى مَكَّةَ.',
      'Urīdu irsāla hādhā ṭ-ṭardi ilā Makkah.',
      'I want to send this package to Makkah.',
      'بِالتَّأْكِيدِ، اكْتُبِ الْعُنْوَانَ هُنَا وَسَيَصِلُ خِلَالَ يَوْمَيْنِ.',
      'Bi-t-taʾkīd, uktubi l-ʿunwāna hunā wa sayaṣilu khilāla yawmayn.',
      'Certainly, write the address here and it will arrive within two days.',
    ],
    wrongOptions: ['Warm jacket large size', 'Fresh olive oil', 'My fever is lower'],
  },
  {
    n: 57,
    stage: 3,
    theme: 'office',
    title: 'Bank & Currency Exchange',
    arabicTitle: 'الْبَنْكُ وَصَرْفُ الْعُمْلَاتِ',
    vocab: [
      ['أُرِيدُ صَرْفَ الدُّولَارِ إِلَى الرِّيَالِ', 'Urīdu ṣarfa d-dūlār ilā r-riyāl', 'I want to exchange Dollars to Riyals', 'Ṣarrāf = currency exchange shop.'],
      ['أَيْنَ أَقْرَبُ صَرَّافٍ آلِيٍّ؟', 'Ayna aqrabu ṣarrāfin ālī?', 'Where is the nearest ATM?', 'Ṣarrāf ālī = automated teller machine (ATM).'],
      ['مَا سِعْرُ الصَّرْفِ الْيَوْمَ؟', 'Mā siʿru ṣ-ṣarfi l-yawm?', 'What is the exchange rate today?', 'Siʿr aṣ-ṣarf = exchange rate.'],
    ],
    dialogue: [
      'لَوْ سَمَحْتَ، كَمْ سِعْرُ صَرْفِ الدُّولَارِ الْيَوْمَ؟',
      'Law samaḥt, kam siʿru ṣarfi d-dūlāri l-yawm?',
      'Excuse me, what is the Dollar exchange rate today?',
      'سِعْرُ الصَّرْفِ ثَلَاثَةُ رِيَالَاتٍ وَخَمْسٌ وَسَبْعُونَ هَلَلَةً.',
      'Siʿru ṣ-ṣarfi thalāthatu riyālātin wa khamsun wa sabʿūna halalah.',
      'The exchange rate is 3.75 Riyals.',
    ],
    wrongOptions: ['Turn left at the garden', 'My grandfather loves dates', 'Close the bedroom door'],
  },
  {
    n: 58,
    stage: 3,
    theme: 'phone',
    title: 'Buying a SIM Card & Data Plan',
    arabicTitle: 'شَرِيحَةُ الْهَاتِفِ وَالْبَيَانَاتُ',
    vocab: [
      ['أُرِيدُ شَرِيحَةَ اتِّصَالٍ مَعَ إِنْتَرْنِتٍ', 'Urīdu sharīḥata ttiṣālin maʿa intarnit', 'I want a SIM card with internet', 'Sharīḥah literally means slice/chip (SIM card!).'],
      ['بَاقَةُ بَيَانَاتٍ شَهْرِيَّةٌ', 'Bāqatu bayānātin shahriyyah', 'A monthly data bundle', 'Bāqah = bundle/bouquet/package.'],
      ['الشَّبَكَةُ سَرِيعَةٌ هُنَا', 'Ash-shabakatu sarīʿatun hunā', 'The network is fast here', 'Shabakah = network; sarīʿah = fast.'],
    ],
    dialogue: [
      'أَحْتَاجُ شَرِيحَةَ إِنْتَرْنِتٍ لِمُدَّةِ شَهْرٍ.',
      'Aḥtāju sharīḥata intarnit li-muddati shahr.',
      'I need an internet SIM card for one month.',
      'تَفَضَّلْ، هَذِهِ بَاقَةٌ مُمْتَازَةٌ مَعَ عِشْرِينَ جِيجَا بَايْتْ.',
      'Tafaḍḍal, hādhihi bāqatun mumtāzatun maʿa ʿishrīn gigabyte.',
      'Here you are, this is an excellent plan with 20 GB.',
    ],
    wrongOptions: ['Bring two forks please', 'It is snowing today', 'My mother cooks rice'],
  },
  {
    n: 59,
    stage: 3,
    theme: 'travel',
    title: 'Car Rental & Gas Station',
    arabicTitle: 'اسْتِئْجَارُ سَيَّارَةٍ وَمَحَطَّةُ الْوَقُودِ',
    vocab: [
      ['أُرِيدُ اسْتِئْجَارَ سَيَّارَةٍ', 'Urīdu stiʾjāra sayyārah', 'I want to rent a car', 'Rukhṣatu l-qiyādah = driver’s license.'],
      ['امْلَأِ الْخَزَّانَ بِالْوَقُودِ', 'Imlaʾi l-khazzāna bi-l-waqūd', 'Fill the tank with fuel', 'Say "Full" or "Mumlīʾ" at any gas station.'],
      ['الْمَوْقِفُ مَجَّانِيٌّ', 'Al-mawqifu majjānī', 'The parking is free', 'Mawqif = parking spot; majjānī = free of charge.'],
    ],
    dialogue: [
      'السَّلَامُ عَلَيْكُمْ، امْلَأِ الْخَزَّانَ مِنْ فَضْلِكَ.',
      'As-salāmu ʿalaykum, imlaʾi l-khazzāna min faḍlik.',
      'Peace be upon you, fill up the tank please.',
      'حَاضِرٌ، هَلْ تُرِيدُ بِنْزِينَ ٩١ أَمْ ٩٥؟',
      'Ḥāḍir, hal turīdu binzīn 91 am 95?',
      'Right away, would you like 91 or 95 octane?',
    ],
    wrongOptions: ['I have two brothers', 'This book is thick', 'Happy morning'],
  },
  {
    n: 60,
    stage: 3,
    theme: 'mastery',
    title: 'Stage 3 Travel Fluency Milestone',
    arabicTitle: 'تَحَدِّي السَّفَرِ وَالْمَدِينَةِ',
    vocab: [
      ['وَصَلْنَا بِحَمْدِ اللَّهِ سَالِمِينَ', 'Waṣalnā bi-ḥamdi llāhi sālimīn', 'We arrived safely, praise Allah', 'Traditional traveler’s announcement to family back home.'],
      ['سَفَراً سَعِيداً وَعَوْداً حَمِيداً', 'Safaran saʿīdan wa ʿawdan ḥamīdan', 'Have a blessed trip and safe return', 'Classic warm send-off for any traveler.'],
      ['اسْتَمْتَعْتُ بِالرِّحْلَةِ كَثِيراً', 'Istamtaʿtu bi-r-riḥlati kathīran', 'I enjoyed the journey very much', 'Riḥlah = trip / journey.'],
    ],
    dialogue: [
      'أَهْلاً بِعَوْدَتِكَ! كَيْفَ كَانَتِ الرِّحْلَةُ؟',
      'Ahlan bi-ʿawdatika! Kayfa kānati r-riḥlah?',
      'Welcome back! How was the journey?',
      'كَانَتْ رَائِعَةً، تَكَلَّمْتُ الْعَرَبِيَّةَ فِي الْمَطَارِ وَالسُّوقِ!',
      'Kānat rāʾiʿatan, takallamtu l-ʿArabiyyata fī l-maṭāri wa s-sūq!',
      'It was wonderful, I spoke Arabic at the airport and the market!',
    ],
    wrongOptions: ['Salt and pepper please', 'Green trousers medium', 'Six minus two equals four'],
  },

  // =========================================================================
  // STAGE 4: LEVELS 61-80 (STUDY, CAREER & SOCIAL CONVERSATIONS)
  // =========================================================================
  {
    n: 61,
    stage: 4,
    theme: 'office',
    title: 'School & Classroom Phrases',
    arabicTitle: 'فِي الْفَصْلِ الدِّرَاسِيِّ',
    vocab: [
      ['عِنْدِي سُؤَالٌ لَوْ سَمَحْتَ', 'ʿIndī suʾālun law samaḥt', 'I have a question, please', 'Raise your hand and speak clearly in any class!'],
      ['هَلْ يُمْكِنُكَ إِعَادَةُ الشَّرْحِ؟', 'Hal yumkinuka iʿādatu sh-sharḥ?', 'Could you repeat the explanation?', 'Iʿādah = repeating; sharḥ = explanation.'],
      ['الْآنَ فَهِمْتُ جَيِّداً!', 'Al-āna fahimtu jayyidan!', 'Now I understand well!', 'Your teacher will love hearing this!'],
    ],
    dialogue: [
      'هَلِ الدَّرْسُ وَاضِحٌ لِلْجَمِيعِ؟',
      'Hali d-darsu wāḍiḥun li-l-jamīʿ?',
      'Is the lesson clear for everyone?',
      'عَفْواً أُسْتَاذُ، هَلْ تُعِيدُ هَذِهِ الْجُمْلَةَ؟',
      'ʿAfwan ustādh, hal tuʿīdu hādhihi l-jumlah?',
      'Excuse me Teacher, could you repeat this sentence?',
    ],
    wrongOptions: ['Fill the fuel tank', 'How much are the figs?', 'Passport gate five'],
  },
  {
    n: 62,
    stage: 4,
    theme: 'office',
    title: 'University & Academic Majors',
    arabicTitle: 'الْجَامِعَةُ وَالتَّخَصُّصَاتُ',
    vocab: [
      ['مَا تَخَصُّصُكَ فِي الْجَامِعَةِ؟', 'Mā takhaṣṣuṣuka fī l-jāmiʿah?', 'What is your major at university?', 'Takhaṣṣuṣ = academic specialty/major.'],
      ['أَدْرُسُ الْهَنْدَسَةَ · الطِّبَّ · اللُّغَةَ الْعَرَبِيَّةَ', 'Adrusu l-handasah · aṭ-ṭibb · al-ʿArabiyyah', 'I study Engineering · Medicine · Arabic', 'Swap in any field effortlessly.'],
      ['تَخَرَّجْتُ الْعَامَ الْمَاضِي', 'Takharrajtu l-ʿāma l-māḍī', 'I graduated last year', 'Takharrajtu = I graduated.'],
    ],
    dialogue: [
      'فِي أَيِّ كُلِّيَّةٍ تَدْرُسِينَ؟',
      'Fī ayyi kulliyyatin tadrusīn?',
      'Which faculty/college do you study in?',
      'أَدْرُسُ عُلُومَ الْحَاسُوبِ فِي الْجَامِعَةِ.',
      'Adrusu ʿulūma l-ḥāsūbi fī l-jāmiʿah.',
      'I study Computer Science at the university.',
    ],
    wrongOptions: ['Two hot breads', 'My shoe is black', 'Call an ambulance'],
  },
  {
    n: 63,
    stage: 4,
    theme: 'office',
    title: 'Professions & Careers',
    arabicTitle: 'الْمِهَنُ وَالْوَظَائِفُ',
    vocab: [
      ['مُعَلِّمٌ · طَبِيبٌ · مُهَنْدِسٌ', 'Muʿallim · Ṭabīb · Muhandis', 'Teacher · Doctor · Engineer', 'Prefix mu- often signals a person who performs that role.'],
      ['مُبَرْمِجٌ · تَاجِرٌ · مُحَاسِبٌ', 'Mubarmij · Tājir · Muḥāsib', 'Programmer · Merchant · Accountant', 'Modern and classic careers in Arabic.'],
      ['أَعْمَلُ فِي شَرِكَةٍ دَوْلِيَّةٍ', 'Aʿmalu fī sharikatin dawliyyah', 'I work at an international company', 'Sharikah = company.'],
    ],
    dialogue: [
      'مَا مِهْنَتُكَ يَا أَخِي؟',
      'Mā mihnatuka yā akhī?',
      'What is your profession, my brother?',
      'أَعْمَلُ مُهَنْدِساً، وَأَخِي طَبِيبُ أَسْنَانٍ.',
      'Aʿmalu muhandisan, wa akhī ṭabību asnān.',
      'I work as an engineer, and my brother is a dentist.',
    ],
    wrongOptions: ['Seven green apples', 'Turn right at the signal', 'Good evening aunt'],
  },
  {
    n: 64,
    stage: 4,
    theme: 'office',
    title: 'Job Interview Confidence',
    arabicTitle: 'الْمُقَابَلَةُ الشَّخْصِيَّةُ لِلْعَمَلِ',
    vocab: [
      ['لَدَيَّ خِبْرَةُ خَمْسِ سَنَوَاتٍ', 'Ladayya khibratu khamsi sanawāt', 'I have five years of experience', 'Khibrah = work experience.'],
      ['أُجِيدُ الْعَمَلَ ضِمْنَ فَرِيقٍ', 'Ujīdu l-ʿamala ḍimna farīq', 'I excel at working in a team', 'Ujīdu = I do skillfully / masterfully.'],
      ['أَتَطَلَّعُ لِلِانْضِمَامِ إِلَى فَرِيقِكُمْ', 'Ataṭallaʿu li-l-inḍimāmi ilā farīqikum', 'I look forward to joining your team', 'Polite, confident interview closing line.'],
    ],
    dialogue: [
      'حَدِّثْنَا عَنْ خِبْرَتِكَ السَّابِقَةِ مِنْ فَضْلِكَ.',
      'Ḥaddithnā ʿan khibratika s-sābiqati min faḍlik.',
      'Tell us about your previous experience please.',
      'لَدَيَّ خِبْرَةٌ فِي التَّعْلِيمِ وَإِدَارَةِ الْمَشَارِيعِ.',
      'Ladayya khibratun fī t-taʿlīmi wa idārati l-mashārīʿ.',
      'I have experience in teaching and project management.',
    ],
    wrongOptions: ['Bring two towels', 'A cup of coffee', 'Where is the park?'],
  },
  {
    n: 65,
    stage: 4,
    theme: 'office',
    title: 'Office Meetings & Scheduling',
    arabicTitle: 'الِاجْتِمَاعَاتُ وَجَدْوَلَةُ الْمَوَاعِيدِ',
    vocab: [
      ['مَوْعِدُ الِاجْتِمَاعِ غَداً', 'Mawʿidu l-ijtimāʿi ghadan', 'The meeting time is tomorrow', 'Mawʿid = appointment / scheduled time.'],
      ['هَلْ نَبْدَأُ جَدْوَلَ الْأَعْمَالِ؟', 'Hal nabdaʾu jadwala l-aʿmāl?', 'Shall we start the agenda?', 'Jadwal al-aʿmāl = agenda / schedule of work.'],
      ['شُكْراً عَلَى حُضُورِكُمْ', 'Shukran ʿalā ḥuḍūrikum', 'Thank you for attending', 'Ḥuḍūr = attendance / presence.'],
    ],
    dialogue: [
      'مَتَى يَبْدَأُ الِاجْتِمَاعُ الشَّهْرِيُّ؟',
      'Matā yabdaʾu l-ijtimāʿu sh-shahrī?',
      'When does the monthly meeting start?',
      'السَّاعَةَ الْعَاشِرَةَ صَبَاحاً عَبْرَ الزُّومْ.',
      'As-sāʿata l-ʿāshirata ṣabāḥan ʿabra z-zūm.',
      'At ten in the morning via Zoom.',
    ],
    wrongOptions: ['I prefer apples', 'How much is the rug?', 'Rainy winter season'],
  },
  {
    n: 66,
    stage: 4,
    theme: 'phone',
    title: 'Phone Calls & Messages',
    arabicTitle: 'الْمُكَالَمَاتُ وَالرَّسَائِلُ',
    vocab: [
      ['أَلُو، السَّلَامُ عَلَيْكُمْ، مَنْ مَعِي؟', 'Alū, as-salāmu ʿalaykum, man maʿī?', 'Hello, peace be upon you, who is speaking?', 'Man maʿī literally asks "Who is with me?".'],
      ['الصَّوْتُ يَتَقَطَّعُ قَلِيلاً', 'Aṣ-ṣawtu yataqaṭṭaʿu qalīlan', 'The audio is breaking up a bit', 'Great real-world line for video or phone calls!'],
      ['سَأُعَاوِدُ الِاتِّصَالَ بِكَ لَاحِقاً', 'Sa-uʿāwidu l-ittiṣāla bika lāḥiqan', 'I will call you back later', 'Lāḥiqan = later on.'],
    ],
    dialogue: [
      'أَلُو، السَّلَامُ عَلَيْكُمْ، هَلْ تَسْمَعُنِي جَيِّداً؟',
      'Alū, as-salāmu ʿalaykum, hal tasmaʿunī jayyidan?',
      'Hello, peace be upon you, can you hear me clearly?',
      'وَعَلَيْكُمُ السَّلَامُ، نَعَمْ أَسْمَعُكَ بِوُضُوحٍ تَامٍّ.',
      'Wa ʿalaykumu s-salām, naʿam asmaʿuka bi-wuḍūḥin tāmm.',
      'And upon you be peace, yes I hear you completely clearly.',
    ],
    wrongOptions: ['Two bags of dates', 'Hot chicken soup', 'Passport check here'],
  },
  {
    n: 67,
    stage: 4,
    theme: 'time',
    title: 'Making & Rescheduling Appointments',
    arabicTitle: 'حَجْزُ الْمَوَاعِيدِ وَتَعْدِيلُهَا',
    vocab: [
      ['هَلْ يُنَاسِبُكَ يَوْمُ الْخَمِيسِ؟', 'Hal yunāsibuka yawmu l-Khamīs?', 'Does Thursday suit you?', 'Yunāsibuka = suits/fits you.'],
      ['أَوَدُّ تَأْجِيلَ الْمَوْعِدِ', 'Awaddu taʾjīla l-mawʿid', 'I would like to postpone the appointment', 'Taʾjīl = rescheduling/postponing.'],
      ['سَأَكُونُ هُنَاكَ فِي الْوَقْتِ الْمُحَدَّدِ', 'Sa-akūnu hunāka fī l-waqti l-muḥaddad', 'I will be there on time', 'Waqti l-muḥaddad = exact appointed time.'],
    ],
    dialogue: [
      'هَلْ نَلْتَقِي يَوْمَ الثُّلَاثَاءِ السَّاعَةَ الرَّابِعَةَ؟',
      'Hal naltaqī yawma th-Thulāthāʾi s-sāʿata r-rābiʿah?',
      'Shall we meet Tuesday at four o’clock?',
      'نَعَمْ، هَذَا الْمَوْعِدُ يُنَاسِبُنِي جِدّاً.',
      'Naʿam, hādhā l-mawʿidu yunāsibunī jiddan.',
      'Yes, that time works very well for me.',
    ],
    wrongOptions: ['Where is the bathroom?', 'Red trousers small', 'Warm cinnamon tea'],
  },
  {
    n: 68,
    stage: 4,
    theme: 'coffee',
    title: 'Inviting Guests & Arab Hospitality',
    arabicTitle: 'الْكَرَمُ وَاسْتِقْبَالُ الضُّيُوفِ',
    vocab: [
      ['الْبَيْتُ بَيْتُكَ!', 'Al-baytu baytuka!', 'Make yourself at home! (Our house is yours)', 'Heartfelt cornerstone of Arab hospitality!'],
      ['نَوَّرْتُمُ الْبَيْتَ بِزِيَارَتِكُمْ', 'Nawwartumu l-bayta bi-ziyāratikum', 'You brightened our home with your visit', 'From nūr (light!).'],
      ['تَفَضَّلْ عَلَى الْعَشَاءِ عِنْدَنَا', 'Tafaḍḍal ʿalā l-ʿashāʾi ʿindanā', 'Please join us for dinner', 'Warm invitation you will hear often!'],
    ],
    dialogue: [
      'أَهْلاً وَسَهْلاً، نَوَّرْتَ بَيْتَنَا يَا أَخِي!',
      'Ahlan wa sahlan, nawwarta baytanā yā akhī!',
      'Welcome, you brightened our house my brother!',
      'النُّورُ نُورُكُمْ، بَارَكَ اللَّهُ فِيكُمْ عَلَى كَرَمِكُمْ.',
      'An-nūru nūrukum, bāraka llāhu fīkum ʿalā karamikum.',
      'The light is yours, may Allah bless you for your generosity.',
    ],
    wrongOptions: ['Buy a SIM card', 'Left at the roundabout', 'Headache since morning'],
  },
  {
    n: 69,
    stage: 4,
    theme: 'celebration',
    title: 'Eid & Celebration Wishes',
    arabicTitle: 'التَّهَانِي فِي الْأَعْيَادِ وَالْمُنَاسَبَاتِ',
    vocab: [
      ['عِيدٌ مُبَارَكٌ! تَقَبَّلَ اللَّهُ مِنَّا وَمِنْكُمْ', 'ʿĪdun mubārak! Taqabbala llāhu minnā wa minkum', 'Blessed Eid! May Allah accept from us & you', 'Sunnah greeting for Eid al-Fitr and Eid al-Adha.'],
      ['كُلُّ عَامٍ وَأَنْتُمْ بِخَيْرٍ', 'Kullu ʿāmin wa antum bi-khayr', 'Wishing you goodness every year!', 'Appropriate for Eid, Ramadan, and family milestones.'],
      ['أَلْفُ مَبْرُوكٍ!', 'Alfu mabrūk!', 'A thousand congratulations!', 'Say this for graduations, weddings, or new babies!'],
    ],
    dialogue: [
      'عِيدٌ مُبَارَكٌ! كُلُّ عَامٍ وَأَنْتُمْ بِخَيْرٍ!',
      'ʿĪdun mubārak! Kullu ʿāmin wa antum bi-khayr!',
      'Eid Mubarak! Wishing you goodness every year!',
      'وَأَنْتُمْ بِخَيْرٍ وَصِحَّةٍ وَسَعَادَةٍ!',
      'Wa antum bi-khayrin wa ṣiḥḥatin wa saʿādah!',
      'And to you in goodness, health, and happiness!',
    ],
    wrongOptions: ['How much is two kilos?', 'The train is late', 'Turn on the computer'],
  },
  {
    n: 70,
    stage: 4,
    theme: 'health',
    title: 'Visiting the Sick & Comforting Duas',
    arabicTitle: 'عِيَادَةُ الْمَرِيضِ وَالدُّعَاءُ',
    vocab: [
      ['شَفَاكَ اللَّهُ وَعَافَاكَ', 'Shafāka llāhu wa ʿāfāk', 'May Allah heal you and grant wellness', 'Heartwarming dua for any unwell friend or relative.'],
      ['أَتَمَنَّى لَكَ الشِّفَاءَ الْعَاجِلَ', 'Atamannā laka sh-shifāʾa l-ʿājil', 'I wish you a speedy recovery', 'ʿĀjil = swift / urgent.'],
      ['أَجْرٌ وَعَافِيَةٌ إِنْ شَاءَ اللَّهُ', 'Ajrun wa ʿāfiyatun in shāʾa llāh', 'Reward and wellness, God willing', 'Reminds the patient of spiritual reward.'],
    ],
    dialogue: [
      'سَمِعْتُ أَنَّ وَالِدَكَ مَرِيضٌ، كَيْفَ حَالُهُ الْآنَ؟',
      'Samiʿtu anna wālidaka marīḍ, kayfa ḥāluhu l-ān?',
      'I heard your father is unwell, how is he now?',
      'الْحَمْدُ لِلَّهِ تَحَسَّنَ كَثِيراً، شُكْراً لِدُعَائِكُمْ.',
      'Al-ḥamdu lillāh taḥassana kathīran, shukran li-duʿāʾikum.',
      'Alhamdulillah he improved a lot, thank you for your prayers.',
    ],
    wrongOptions: ['Airport terminal two', 'Grilled meat and rice', 'Red apples kilo'],
  },
  {
    n: 71,
    stage: 4,
    theme: 'greetings',
    title: 'Polite Apologies & Resolving Issues',
    arabicTitle: 'الِاعْتِذَارُ اللَّطِيفُ',
    vocab: [
      ['أَعْتَذِرُ عَنِ التَّأْخِيرِ', 'Aʿtadhiru ʿani t-taʾkhīr', 'I apologize for being late', 'Taʾkhīr = delay / lateness.'],
      ['آسِفٌ، لَمْ أَقْصِدْ ذَلِكَ', 'Āsif, lam aqṣid dhālik', 'I am sorry, I did not mean that', 'Shows sincerity and humility immediately.'],
      ['لَا بَأْسَ، حَصَلَ خَيْرٌ', 'Lā baʾs, ḥaṣala khayr', 'No problem, all is good!', 'Gracious way to accept an apology in Arabic.'],
    ],
    dialogue: [
      'أَعْتَذِرُ بِشِدَّةٍ عَنِ التَّأْخِيرِ، كَانَ هُنَاكَ زِحَامٌ.',
      'Aʿtadhiru bi-shiddatin ʿani t-taʾkhīr, kāna hunāka ziḥām.',
      'I sincerely apologize for the delay, there was heavy traffic.',
      'لَا عَلَيْكَ، حَصَلَ خَيْرٌ، تَفَضَّلْ بِالْجُلُوسِ.',
      'Lā ʿalayk, ḥaṣala khayr, tafaḍḍal bi-l-julūs.',
      'Don’t worry, all is good, please have a seat.',
    ],
    wrongOptions: ['Ten riyals cash', 'Room with breakfast', 'Cold winter wind'],
  },
  {
    n: 72,
    stage: 4,
    theme: 'celebration',
    title: 'Making Suggestions & Group Plans',
    arabicTitle: 'الِاقْتِرَاحَاتُ وَالتَّخْطِيطُ',
    vocab: [
      ['مَا رَأْيُكَ أَنْ نَذْهَبَ إِلَى...؟', 'Mā raʾyuka an nadh-haba ilā...?', 'What do you think if we go to...?', 'Raʾy = opinion / idea.'],
      ['فِكْرَةٌ مُمْتَازَةٌ!', 'Fikratun mumtāzah!', 'An excellent idea!', 'Fikrah = idea; mumtāzah = outstanding.'],
      ['هَيَّا بِنَا نَبْدَأُ!', 'Hayyā binā nabdaʾ!', 'Let’s get started!', 'Energetic phrase for teams, study groups, or family outings.'],
    ],
    dialogue: [
      'مَا رَأْيُكَ أَنْ نَتَنَاوَلَ الْغَدَاءَ مَعاً بَعْدَ الصَّلَاةِ؟',
      'Mā raʾyuka an natanāwala l-ghadāʾa maʿan baʿda ṣ-ṣalāh?',
      'What do you think about having lunch together after prayer?',
      'فِكْرَةٌ رَائِعَةٌ! هَيَّا بِنَا.',
      'Fikratun rāʾiʿah! Hayyā binā.',
      'Wonderful idea! Let’s go.',
    ],
    wrongOptions: ['Where is the ATM?', 'My neck hurts', 'Gate six boarding'],
  },
  {
    n: 73,
    stage: 4,
    theme: 'office',
    title: 'Sharing Clear Opinions',
    arabicTitle: 'التَّعْبِيرُ عَنِ الرَّأْيِ',
    vocab: [
      ['فِي رَأْيِي الشَّخْصِيِّ...', 'Fī raʾyī sh-shakhṣī...', 'In my personal opinion...', 'Smooth professional opener for any discussion.'],
      ['أَعْتَقِدُ أَنَّ هَذَا أَفْضَلُ', 'Aʿtaqidu anna hādhā afḍal', 'I believe this is better', 'Aʿtaqidu = I think / believe.'],
      ['مِنْ وِجْهَةِ نَظَرِي...', 'Min wijhati naẓarī...', 'From my point of view...', 'Elevated speaking polish!'],
    ],
    dialogue: [
      'مَا رَأْيُكَ فِي التَّعَلُّمِ عَبْرَ الْإِنْتَرْنِتِ؟',
      'Mā raʾyuka fī t-taʿallumi ʿabra l-intarnit?',
      'What is your opinion on online learning?',
      'فِي رَأْيِي، إِنَّهُ مَرِنٌ وَفَعَّالٌ جِدّاً لِلْعَائِلَاتِ.',
      'Fī raʾyī, innahu marinun wa faʿʿālun jiddan li-l-ʿāʾilāt.',
      'In my opinion, it is flexible and very effective for families.',
    ],
    wrongOptions: ['Three lemons please', 'Look at the clock', 'Good morning grandfather'],
  },
  {
    n: 74,
    stage: 4,
    theme: 'office',
    title: 'Agreeing & Disagreeing Respectfully',
    arabicTitle: 'الْمُوَافَقَةُ وَالِاخْتِلَافُ بِأَدَبٍ',
    vocab: [
      ['أَتَّفِقُ مَعَكَ تَمَاماً', 'Attafiqu maʿaka tamāman', 'I agree with you completely', 'Attafiqu = I agree.'],
      ['كَلَامُكَ صَحِيحٌ مِئَةً بِالْمِئَةِ', 'Kalāmuka ṣaḥīḥun miʾatan bi-l-miʾah', 'Your words are 100% true', 'Expressive everyday approval.'],
      ['أَحْتَرِمُ وِجْهَةَ نَظَرِكَ وَلَكِنْ...', 'Aḥtarimu wijhata naẓarika wa lākin...', 'I respect your viewpoint, however...', 'Courteous Arabic way to share a different view.'],
    ],
    dialogue: [
      'أَظُنُّ أَنَّ التَّدْرِيبَ الْيَوْمِيَّ أَهَمُّ مِنَ الْحِفْظِ فَقَطْ.',
      'Aẓunnu anna t-tadrība l-yawmī ahammu mina l-ḥifẓi faqaṭ.',
      'I think daily speaking practice is more important than memorizing alone.',
      'أَتَّفِقُ مَعَكَ تَمَاماً، التَّطْبِيقُ يَصْنَعُ الطَّلَاقَةَ.',
      'Attafiqu maʿaka tamāman, at-taṭbīqu yaṣnaʿu ṭ-ṭalāqah.',
      'I completely agree with you, practice creates fluency.',
    ],
    wrongOptions: ['Red and yellow flowers', 'Take a left at the bridge', 'Passport and bag'],
  },
  {
    n: 75,
    stage: 4,
    theme: 'travel',
    title: 'Past Tense Storytelling',
    arabicTitle: 'الْحَدِيثُ عَنِ الْمَاضِي',
    vocab: [
      ['ذَهَبْتُ أَمْسِ · رَأَيْتُ', 'Dhahabtu amsi · Raʾaytu', 'I went yesterday · I saw', 'Suffix -tu (تُ) marks "I did" in past tense!'],
      ['اشْتَرَيْتُ · تَحَدَّثْتُ مَعَ', 'Ishtaraytu · Taḥaddathtu maʿa', 'I bought · I spoke with', 'Tell stories of your day effortlessly.'],
      ['قَضَيْنَا وَقْتاً جَمِيلاً', 'Qaḍaynā waqtan jamīlan', 'We spent a lovely time', 'Suffix -nā (نَا) marks "we did".'],
    ],
    dialogue: [
      'أَيْنَ ذَهَبْتَ أَمْسِ مَسَاءً؟',
      'Ayna dhahabta amsi masāʾan?',
      'Where did you go yesterday evening?',
      'ذَهَبْتُ إِلَى الْمَكْتَبَةِ وَاشْتَرَيْتُ قَامُوساً عَرَبِيّاً.',
      'Dhahabtu ilā l-maktabati wa shtaraytu qāmūsan ʿArabiyyan.',
      'I went to the bookstore and bought an Arabic dictionary.',
    ],
    wrongOptions: ['Bring cold water', 'One room two beds', 'How old are you?'],
  },
  {
    n: 76,
    stage: 4,
    theme: 'time',
    title: 'Future Plans & Life Goals',
    arabicTitle: 'الْخُطَطُ الْمُسْتَقْبَلِيَّةُ',
    vocab: [
      ['سَأُسَافِرُ الشَّهْرَ الْقَادِمَ', 'Sa-usāfiru sh-shahra l-qādim', 'I will travel next month', 'Prefix sa- (سَـ) turns any present verb into future tense!'],
      ['أَنْوِي أَنْ أَحْفَظَ وَأَتَعَلَّمَ', 'Anwī an aḥfaẓa wa ataʿallam', 'I intend to memorize and learn', 'Anwī = I intend (from niyyah!).'],
      ['بِإِذْنِ اللَّهِ سَنَنْجَحُ', 'Bi-idhni llāhi sananjaḥ', 'By Allah’s permission, we will succeed', 'Combine planning with reliance on Allah!'],
    ],
    dialogue: [
      'مَا خُطَّتُكَ لِلصَّيْفِ الْقَادِمِ؟',
      'Mā khuṭṭatuka li-ṣ-ṣayfi l-qādim?',
      'What is your plan for next summer?',
      'سَأُسَافِرُ إِلَى الْمَدِينَةِ الْمُنَوَّرَةِ بِإِذْنِ اللَّهِ.',
      'Sa-usāfiru ilā l-Madīnati l-Munawwarati bi-idhni llāh.',
      'I will travel to Madinah al-Munawwarah, God willing.',
    ],
    wrongOptions: ['Salty olives and bread', 'Where is the police?', 'Large blue coat'],
  },
  {
    n: 77,
    stage: 4,
    theme: 'office',
    title: 'Conditional Sentences ("If...")',
    arabicTitle: 'أُسْلُوبُ الشَّرْطِ (إِذَا وَلَوْ)',
    vocab: [
      ['إِذَا دَرَسْتَ جَيِّداً نَجَحْتَ', 'Idhā darasta jayyidan najaḥt', 'If you study well, you succeed', 'Idhā = when / if (realistic condition).'],
      ['لَوْ كَانَ عِنْدِي وَقْتٌ لَجِئْتُ', 'Law kāna ʿindī waqtun la-jiʾt', 'If I had time, I would come', 'Law = hypothetical "if".'],
      ['إِنْ شَاءَ اللَّهُ سَيَتَيَسَّرُ الْأَمْرُ', 'In shāʾa llāhu sayatayassaru l-amr', 'If Allah wills, things will become easy', 'Notice "in" literally means "if"!'],
    ],
    dialogue: [
      'هَلْ سَتَحْضُرُ الدَّوْرَةَ التَّدْرِيبِيَّةَ؟',
      'Hal sataḥḍuru d-dawrata t-tadrībiyyah?',
      'Will you attend the training course?',
      'إِذَا انْتَهَيْتُ مِنَ الْعَمَلِ بَاكِراً سَأَحْضُرُ بِلَا شَكٍّ.',
      'Idhā ntahaytu mina l-ʿamali bākiran sa-aḥḍuru bi-lā shakk.',
      'If I finish work early, I will attend without a doubt.',
    ],
    wrongOptions: ['A kilo of pomegranates', 'Good afternoon friend', 'My phone is off'],
  },
  {
    n: 78,
    stage: 4,
    theme: 'numbers',
    title: 'Comparisons: Better, Bigger, Best',
    arabicTitle: 'الْمُقَارَنَةُ وَالتَّفْضِيلُ',
    vocab: [
      ['أَكْبَرُ مِنْ · أَجْمَلُ مِنْ', 'Akbaru min · Ajmalu min', 'Bigger than · More beautiful than', 'Just put a- pattern + min ("than")!'],
      ['أَفْضَلُ · أَسْهَلُ · أَسْرَعُ', 'Afḍal · As-hal · Asraʿ', 'Better · Easier · Faster', 'Super natural for comparing options in shops or life.'],
      ['الْأَفْضَلُ عَلَى الْإِطْلَاقِ', 'Al-afḍalu ʿalā l-iṭlāq', 'The absolute best', 'Al- + comparative = "the best / biggest"!'],
    ],
    dialogue: [
      'أَيُّ الطَّرِيقَيْنِ أَسْرَعُ إِلَى الْمَسْجِدِ؟',
      'Ayyu ṭ-ṭarīqayni asraʿu ilā l-masjid?',
      'Which of the two roads is faster to the mosque?',
      'الطَّرِيقُ الْأَيْمَنُ أَقْصَرُ وَأَهْدَأُ مِنَ الشَّارِعِ الرَّئِيسِيِّ.',
      'Aṭ-ṭarīqu l-aymanu aqṣaru wa ahdaʾu mina sh-shāriʿi r-raʾīsī.',
      'The right-side road is shorter and quieter than the main street.',
    ],
    wrongOptions: ['Open the medicine bottle', 'Today is Thursday', 'Sweet mint tea'],
  },
  {
    n: 79,
    stage: 4,
    theme: 'office',
    title: 'Natural Sentence Connectors',
    arabicTitle: 'أَدَوَاتُ الرَّبْطِ وَالتَّعْبِيرِ',
    vocab: [
      ['لِأَنَّ · لِذَلِكَ', 'Li-anna · Li-dhālik', 'Because · Therefore', 'Turn short phrases into connected fluent paragraphs!'],
      ['بِالرَّغْمِ مِنْ · وَلَكِنْ', 'Bi-r-raghmi min · Wa lākin', 'Despite · However / But', 'Contrast ideas cleanly when speaking.'],
      ['بِالْإِضَافَةِ إِلَى ذَلِكَ', 'Bi-l-iḍāfati ilā dhālik', 'In addition to that', 'Elevated fluency connector.'],
    ],
    dialogue: [
      'لِمَاذَا اخْتَرْتَ هَذِهِ الْأَكَادِيمِيَّةَ؟',
      'Limādhā khtarta hādhihi l-akādīmiyyah?',
      'Why did you choose this academy?',
      'لِأَنَّ الْمُعَلِّمِينَ مُتْقِنُونَ، وَلِذَلِكَ أَتَقَدَّمُ بِسُرْعَةٍ.',
      'Li-anna l-muʿallimīna mutqinūn, wa li-dhālika ataqaddamu bi-surʿah.',
      'Because the teachers are skilled, and therefore I advance quickly.',
    ],
    wrongOptions: ['Bring two menus', 'Ten dollars change', 'Headache and cough'],
  },
  {
    n: 80,
    stage: 4,
    theme: 'mastery',
    title: 'Stage 4 Career & Dialogue Checkpoint',
    arabicTitle: 'تَحَدِّي الْمُحَادَثَةِ الْمُتَقَدِّمَةِ',
    vocab: [
      ['تَعَلُّمُ الْعَرَبِيَّةِ يَفْتَحُ أَبْوَابَ الْفَهْمِ', 'Taʿallumu l-ʿArabiyyati yaftaḥu abwāba l-fahm', 'Learning Arabic opens the doors of understanding', 'Realize how naturally you now build full ideas!'],
      ['أَشْعُرُ بِالثِّقَةِ عِنْدَمَا أَتَكَلَّمُ', 'Ashʿuru bi-th-thiqati ʿindamā atakallam', 'I feel confident when I speak', 'Thiqah = confidence!'],
      ['اسْتَمِرَّ وَلَا تَتَوَقَّفْ', 'Istamirra wa lā tatawaqqaf', 'Keep going and never stop!', 'Words of encouragement for every learner.'],
    ],
    dialogue: [
      'أَصْبَحَتْ عَرَبِيَّتُكَ طَلِيقَةً جِدّاً مَا شَاءَ اللَّهُ!',
      'Aṣbaḥat ʿArabiyyatuka ṭalīqatan jiddan mā shāʾa llāh!',
      'Your Arabic has become very fluent, Ma sha Allah!',
      'الْفَضْلُ لِلَّهِ ثُمَّ لِلْمُمَارَسَةِ الْمُسْتَمِرَّةِ كُلَّ يَوْمٍ.',
      'Al-faḍlu lillāhi thumma li-l-mumārasati l-mustamirrati kulla yawm.',
      'Grace belongs to Allah, then consistent daily practice.',
    ],
    wrongOptions: ['How much is the orange juice?', 'Turn left after the park', 'One small black shoe'],
  },

  // =========================================================================
  // STAGE 5: LEVELS 81-100 (ADVANCED FLUENCY, IDIOMS & REAL SIMULATIONS)
  // =========================================================================
  {
    n: 81,
    stage: 5,
    theme: 'greetings',
    title: 'Natural Arabic Discourse Fillers',
    arabicTitle: 'كَلِمَاتُ الرَّبْطِ الْيَوْمِيَّةُ',
    vocab: [
      ['يَعْنِي · بِصَرَاحَةٍ', 'Yaʿnī · Bi-ṣarāḥah', 'I mean / Like · Honestly speaking', 'Two phrases native speakers weave into nearly every chat!'],
      ['طَبْعاً · بِلَا شَكٍّ', 'Ṭabʿan · Bi-lā shakk', 'Of course · Without a doubt', 'Instant warm agreement with a speaker.'],
      ['عَلَى كُلِّ حَالٍ', 'ʿAlā kulli ḥāl', 'In any case / Anyway', 'Smooth way to pivot a conversation topic.'],
    ],
    dialogue: [
      'هَلِ الْعَرَبِيَّةُ صَعْبَةٌ كَمَا يَقُولُ الْبَعْضُ؟',
      'Hali l-ʿArabiyyatu ṣaʿbatun kamā yaqūlu l-baʿḍ?',
      'Is Arabic difficult as some people say?',
      'بِصَرَاحَةٍ لَا، طَبْعاً تَحْتَاجُ تَدْرِيباً، وَلَكِنَّهَا مُمْتِعَةٌ جِدّاً.',
      'Bi-ṣarāḥatin lā, ṭabʿan taḥtāju tadrīban, wa lākinnahā mumtiʿatun jiddan.',
      'Honestly no, of course it needs practice, yet it is very enjoyable.',
    ],
    wrongOptions: ['Check-in desk number three', 'Four glasses of water', 'Wear your warm coat'],
  },
  {
    n: 82,
    stage: 5,
    theme: 'celebration',
    title: 'Beloved Everyday Idioms — Part 1',
    arabicTitle: 'تَعْبِيرَاتٌ عَرَبِيَّةٌ مَحْبُوبَةٌ ١',
    vocab: [
      ['عَلَى رَأْسِي وَعَيْنِي', 'ʿAlā raʾsī wa ʿaynī', 'With utmost pleasure! (On my head & eye)', 'Highest sign of readiness to help a friend or guest.'],
      ['اللَّهُ يُعْطِيكَ الْعَافِيَةَ', 'Allāhu yuʿṭīka l-ʿāfiyah', 'May Allah grant you strength & wellness', 'Say this to anyone working hard—teachers, drivers, shopkeepers!'],
      ['مَا شَاءَ اللَّهُ تَبَارَكَ اللَّهُ', 'Mā shāʾa llāhu tabāraka llāh', 'What Allah has willed! (Blessings)', 'Praise beauty, skill, or children with barakah.'],
    ],
    dialogue: [
      'تَعِبْتَ مَعَنَا الْيَوْمَ، اللَّهُ يُعْطِيكَ الْعَافِيَةَ!',
      'Taʿibta maʿanā l-yawm, Allāhu yuʿṭīka l-ʿāfiyah!',
      'You worked hard with us today, may Allah give you strength!',
      'وَيُعَافِيكَ يَا رَبِّ، خِدْمَتُكُمْ عَلَى رَأْسِي وَعَيْنِي.',
      'Wa yuʿāfīka yā rabb, khidmatukum ʿalā raʾsī wa ʿaynī.',
      'And grant you wellness too, serving you is my honor.',
    ],
    wrongOptions: ['Passport stamp required', 'Milk is in aisle two', 'Monday comes after Sunday'],
  },
  {
    n: 83,
    stage: 5,
    theme: 'celebration',
    title: 'Beloved Everyday Idioms — Part 2',
    arabicTitle: 'تَعْبِيرَاتٌ عَرَبِيَّةٌ مَحْبُوبَةٌ ٢',
    vocab: [
      ['تَوَكَّلْنَا عَلَى اللَّهِ', 'Tawakkalnā ʿalā llāh', 'We place our trust in Allah (Let’s go!)', 'Said before starting a journey, project, or exam.'],
      ['خَيْراً إِنْ شَاءَ اللَّهُ', 'Khayran in shāʾa llāh', 'Good news / All will be well God willing', 'Optimistic reply to any surprising news.'],
      ['وَلَا يَهُمُّكَ!', 'Wa lā yahummuk!', 'Don’t sweat it / No problem at all!', 'Friendly reassurance when someone apologizes.'],
    ],
    dialogue: [
      'أَسْقَطْتُ الْكُوبَ بِدُونِ قَصْدٍ، أَعْتَذِرُ!',
      'Asqaṭtu l-kūba bidūni qaṣd, aʿtadhir!',
      'I accidentally knocked the cup over, I apologize!',
      'وَلَا يَهُمُّكَ أَبَداً، فِدَاكَ، كُلُّ شَيْءٍ بَسِيطٌ.',
      'Wa lā yahummuka abadan, fidāk, kullu shayʾin basīṭ.',
      'Never mind at all, it’s nothing, easy to fix!',
    ],
    wrongOptions: ['Where is the bus ticket?', 'Cold weather tomorrow', 'My desk is brown'],
  },
  {
    n: 84,
    stage: 5,
    theme: 'mastery',
    title: 'Classic Arabic Proverbs & Wisdom',
    arabicTitle: 'الْأَمْثَالُ وَالْحِكَمُ الْعَرَبِيَّةُ',
    vocab: [
      ['مَنْ جَدَّ وَجَدَ', 'Man jadda wajad', 'Whoever strives diligently finds (succeeds)', 'Famous rhythmic rhyme every Arabic speaker knows!'],
      ['الصَّبْرُ مِفْتَاحُ الْفَرَجِ', 'Aṣ-ṣabru miftāḥu l-faraj', 'Patience is the key to relief', 'Recall miftāḥ (key) from Level 18!'],
      ['خَيْرُ الْكَلَامِ مَا قَلَّ وَدَلَّ', 'Khayru l-kalāmi mā qalla wa dall', 'The best speech is brief yet meaningful', 'Wisdom for eloquent speaking.'],
    ],
    dialogue: [
      'أَحْيَاناً أَشْعُرُ أَنَّ الطَّرِيقَ طَوِيلٌ.',
      'Aḥyānan ashʿuru anna ṭ-ṭarīqa ṭawīl.',
      'Sometimes I feel the road is long.',
      'تَذَكَّرْ أَنَّ الصَّبْرَ مِفْتَاحُ الْفَرَجِ، وَمَنْ جَدَّ وَجَدَ!',
      'Tadhakkar anna ṣ-ṣabra miftāḥu l-faraj, wa man jadda wajad!',
      'Remember patience is the key to relief, and whoever strives succeeds!',
    ],
    wrongOptions: ['Take two tablets daily', 'Twenty dollars total', 'Turn right at the bakery'],
  },
  {
    n: 85,
    stage: 5,
    theme: 'travel',
    title: 'Understanding Regional Dialect Bridges',
    arabicTitle: 'جُسُورُ اللَّهَجَاتِ الْعَرَبِيَّةِ',
    vocab: [
      ['كَيْفَ حَالُكَ؟ / شْلُونَكْ؟ / إِزَيَّكْ؟', 'Kayfa ḥāluk? / Shlūnak? / Izayyak?', 'MSA / Gulf / Egyptian: How are you?', 'Notice how Standard Arabic lets you understand EVERY region!'],
      ['مَاذَا؟ / إِيشْ؟ / شُو؟', 'Mādhā? / Īsh? / Shū?', 'MSA / Gulf / Levantine: What?', 'Recognize all three naturally without confusion.'],
      ['أُرِيدُ / أَبْغَى / بَدِّي / عَايِزْ', 'Urīdu / Abghā / Baddī / ʿĀyiz', 'MSA / Gulf / Levantine / Egyptian: I want', 'Speaking MSA earns universal respect everywhere!'],
    ],
    dialogue: [
      'أَهْلاً بِكَ! شُو أَخْبَارَكْ؟ أَوْ كَيْفَ حَالُكَ؟',
      'Ahlan bika! Shū akhbārak? Aw kayfa ḥāluk?',
      'Welcome! What’s new, or how are you?',
      'بِخَيْرٍ وَالْحَمْدُ لِلَّهِ، أَفْهَمُ الْفُصْحَى وَاللَّهَجَاتِ الْقَرِيبَةَ!',
      'Bi-khayrin wa l-ḥamdu lillāh, afhamu l-fuṣḥā wa l-lahajāti l-qarībah!',
      'Well praise Allah, I understand Fus-ha and everyday dialects!',
    ],
    wrongOptions: ['Fruit juice without ice', 'Open your notebook', 'My room is upstairs'],
  },
  {
    n: 86,
    stage: 5,
    theme: 'family',
    title: 'Renting an Apartment & Signing Leases',
    arabicTitle: 'اسْتِئْجَارُ شَقَّةٍ سَكَنِيَّةٍ',
    vocab: [
      ['أَبْحَثُ عَنْ شَقَّةٍ مَفْرُوشَةٍ', 'Abḥathu ʿan shaqqatin mafrūshah', 'I am looking for a furnished apartment', 'Shaqqah = apartment; mafrūshah = furnished.'],
      ['كَمِ الْإِيجَارُ الشَّهْرِيُّ؟', 'Kami l-ījāru sh-shahrī?', 'What is the monthly rent?', 'Ījār = rent!'],
      ['هَلِ الْكَهْرَبَاءُ وَالْمَاءُ ضِمْنَ الْعَقْدِ؟', 'Hali l-kahrabāʾu wa l-māʾu ḍimna l-ʿaqd?', 'Are electricity and water included in the contract?', 'ʿAqd = lease / legal contract.'],
    ],
    dialogue: [
      'كَمْ غُرْفَةً فِي هَذِهِ الشَّقَّةِ وَكَمِ الْإِيجَارُ؟',
      'Kam ghurfatan fī hādhihi sh-shaqqati wa kami l-ījār?',
      'How many rooms are in this apartment and what is the rent?',
      'فِيهَا غُرْفَتَا نَوْمٍ وَصَالَةٌ، وَالْإِيجَارُ مَعْقُولٌ جِدّاً.',
      'Fīhā ghurfatā nawmin wa ṣālah, wa l-ījāru maʿqūlun jiddan.',
      'It has two bedrooms and a living room, and the rent is very reasonable.',
    ],
    wrongOptions: ['Order mint tea', 'Goodbye at the airport', 'White shirt large'],
  },
  {
    n: 87,
    stage: 5,
    theme: 'phone',
    title: 'Technology, Apps & Digital Literacy',
    arabicTitle: 'التِّقْنِيَةُ وَالتَّطْبِيقَاتُ',
    vocab: [
      ['تَطْبِيقٌ · رَابِطٌ · تَحْمِيلٌ', 'Taṭbīq · Rābiṭ · Taḥmīl', 'App · Link · Download', 'Tech Arabic builds cleanly from classic roots!'],
      ['ارْسِلْ لِي الرَّابِطَ عَبْرَ الْوَاتْسَابْ', 'Arsil lī r-rābiṭa ʿabra l-Wātsāb', 'Send me the link via WhatsApp', 'Used billions of times daily across the Arab world.'],
      ['الْحِسَابُ مَحْمِيٌّ بِكَلِمَةِ مَرُورٍ', 'Al-ḥisābu maḥmiyyun bi-kalimati murūr', 'The account is protected by a password', 'Kalimatu murūr = password.'],
    ],
    dialogue: [
      'هَلْ حَمَّلْتَ تَطْبِيقَ التَّعَلُّمِ الْجَدِيدَ؟',
      'Hal ḥammalta taṭbīqa t-taʿallumi l-jadīd?',
      'Did you download the new learning app?',
      'نَعَمْ، وَأُشَارِكُ الرَّابِطَ مَعَ عَائِلَتِي الْآنَ.',
      'Naʿam, wa ushāriku r-rābiṭa maʿa ʿāʾilatī l-ān.',
      'Yes, and I am sharing the link with my family right now.',
    ],
    wrongOptions: ['Where is the olive oil?', 'Summer is sunny', 'Go straight ten meters'],
  },
  {
    n: 88,
    stage: 5,
    theme: 'office',
    title: 'Media & Arabic News Headlines',
    arabicTitle: 'الْأَخْبَارُ وَالْإِعْلَامُ',
    vocab: [
      ['نَشْرَةُ الْأَخْبَارِ الرَّئِيسِيَّةُ', 'Nashratu l-akhbāri r-raʾīsiyyah', 'Main news bulletin', 'Khabar (news item) -> plural akhbār (news).'],
      ['مُؤْتَمَرٌ دَوْلِيٌّ · اقْتِصَادٌ · تَعْلِيمٌ', 'Muʾtamarun dawlī · Iqtiṣād · Taʿlīm', 'International conference · Economy · Education', 'Recognize top Arabic news vocabulary immediately.'],
      ['بِحَسَبِ الْمَصَادِرِ الرَّسْمِيَّةِ', 'Bi-ḥasabi l-maṣādiri r-rasmiyyah', 'According to official sources', 'Classic journalistic Arabic phrasing.'],
    ],
    dialogue: [
      'هَلْ تَابَعْتَ أَخْبَارَ الْمُؤْتَمَرِ الْيَوْمَ؟',
      'Hal tābaʿta akhbāra l-muʾtamari l-yawm?',
      'Did you follow news of the conference today?',
      'نَعَمْ، رَكَّزُوا عَلَى التَّعْلِيمِ وَالتِّكْنُولُوجْيَا الْحَدِيثَةِ.',
      'Naʿam, rakkazū ʿalā t-taʿlīmi wa t-tiknūlūjyā l-ḥadīthah.',
      'Yes, they focused on education and modern technology.',
    ],
    wrongOptions: ['Bring cold juice', 'Eight plus two equals ten', 'Good night sister'],
  },
  {
    n: 89,
    stage: 5,
    theme: 'weather',
    title: 'Nature, Seas & Desert Landscapes',
    arabicTitle: 'الطَّبِيعَةُ وَالْمَنَاظِرُ الْخَلَّابَةُ',
    vocab: [
      ['الْبَحْرُ · الْجَبَلُ · الصَّحْرَاءُ', 'Al-baḥr · Al-jabal · Aṣ-ṣaḥrāʾ', 'The sea · The mountain · The desert', 'Timeless Quranic and travel geography words.'],
      ['شُرُوقُ الشَّمْسِ · غُرُوبُ الشَّمْسِ', 'Shurūqu sh-shams · Ghurūbu sh-shams', 'Sunrise · Sunset', 'Ghurūb comes from the same root as Maghrib!'],
      ['مَا أَجْمَلَ خَلْقَ اللَّهِ!', 'Mā ajmala khalqa llāh!', 'How magnificent Allah’s creation is!', 'Reflect and admire nature in Arabic.'],
    ],
    dialogue: [
      'أَيُّهُمَا تُفَضِّلُ: الْبَحْرَ أَمِ الْجِبَالَ؟',
      'Ayyuhumā tufaḍḍil: al-baḥra ami l-jibāl?',
      'Which do you prefer: the sea or the mountains?',
      'أُحِبُّ مُشَاهَدَةَ غُرُوبِ الشَّمْسِ عَلَى شَاطِئِ الْبَحْرِ.',
      'Uḥibbu mushāhadata ghurūbi sh-shamsi ʿalā shāṭiʾi l-baḥr.',
      'I love watching the sunset along the seashore.',
    ],
    wrongOptions: ['My passport gate changed', 'Buy cheese and olives', 'Take medicine twice'],
  },
  {
    n: 90,
    stage: 5,
    theme: 'coffee',
    title: 'Dining Etiquette & Gracious Hosting',
    arabicTitle: 'آدَابُ الضِّيَافَةِ وَالْمَائِدَةِ',
    vocab: [
      ['بِسْمِ اللَّهِ — بِالْهَنَاءِ وَالشِّفَاءِ', 'Bismillāh — Bi-l-hanāʾi wa sh-shifāʾ', 'In Allah’s name — May it bring joy & health', 'How hosts welcome everyone to begin eating.'],
      ['أَكْرَمَكُمُ اللَّهُ وَزَادَكُمْ مِنْ فَضْلِهِ', 'Akramakumu llāhu wa zādakum min faḍlih', 'May Allah honor you & increase His bounty', 'Traditional heartfelt thank-you to your host after dinner!'],
      ['تَفَضَّلْ، مَا زِلْنَا فِي الْبِدَايَةِ', 'Tafaḍḍal, mā zilnā fī l-bidāyah', 'Please eat more, we have just begun!', 'Hosts always encourage guests warmly to eat comfortably.'],
    ],
    dialogue: [
      'الْحَمْدُ لِلَّهِ، طَعَامٌ رَائِعٌ، أَكْرَمَكُمُ اللَّهُ!',
      'Al-ḥamdu lillāh, ṭaʿāmun rāʾiʿ, akramakumu llāh!',
      'Praise Allah, wonderful meal, may Allah honor you!',
      'وَأَنْتُمْ كَذَلِكَ، بِالْهَنَاءِ وَالْعَافِيَةِ عَلَى قُلُوبِكُمْ.',
      'Wa antum kadhālik, bi-l-hanāʾi wa l-ʿāfiyati ʿalā qulūbikum.',
      'And you likewise, wishing health and joy to your hearts.',
    ],
    wrongOptions: ['Exchange euros here', 'Turn left toward hospital', 'Password is too short'],
  },
  {
    n: 91,
    stage: 5,
    theme: 'office',
    title: 'Explaining Complex Ideas Step-by-Step',
    arabicTitle: 'تَرْتِيبُ الْأَفْكَارِ وَالشَّرْحُ',
    vocab: [
      ['أَوَّلاً · ثَانِياً · أَخِيراً', 'Awwalan · Thāniyan · Akhīran', 'Firstly · Secondly · Finally', 'Structure clear explanations effortlessly.'],
      ['خُلَاصَةُ الْقَوْلِ أَنَّ...', 'Khulāṣatu l-qawli anna...', 'The bottom line / summary is that...', 'Executive clarity when wrapping up an argument.'],
      ['بِكَلِمَاتٍ أُخْرَى...', 'Bi-kalimātin ukhrā...', 'In other words...', 'Rephrase clearly whenever someone needs another angle.'],
    ],
    dialogue: [
      'كَيْفَ نَبْدَأُ مَشْرُوعَ التَّعَلُّمِ الْجَدِيدَ؟',
      'Kayfa nabdaʾu mashrūʿa t-taʿallumi l-jadīd?',
      'How do we start the new learning project?',
      'أَوَّلاً نُحَدِّدُ الْهَدَفَ، وَثَانِياً نَلْتَزِمُ بِخَمْسِ عَشْرَةَ دَقِيقَةً يَوْمِيّاً.',
      'Awwalan nuḥaddidu l-hadaf, wa thāniyan naltazimu bi-15 daqīqatan yawmiyyan.',
      'First we set the goal, and second we commit 15 minutes daily.',
    ],
    wrongOptions: ['Two kilos of tomatoes', 'Small white shoes', 'Where is platform one?'],
  },
  {
    n: 92,
    stage: 5,
    theme: 'office',
    title: 'Persuasion & Polite Negotiation',
    arabicTitle: 'الْإِقْنَاعُ وَالتَّفَاوُضُ',
    vocab: [
      ['أَقْتَرِحُ حَلّاً وَسَطاً يُرْضِي الْجَمِيعَ', 'Aqtariḥu ḥallan wasaṭan yurḍī l-jamīʿ', 'I suggest a middle ground that satisfies everyone', 'Ḥall wasaṭ = win-win compromise!'],
      ['مَا الْفَائِدَةُ الْمُشْتَرَكَةُ؟', 'Mā l-fāʾidatu l-mushtarakah?', 'What is the mutual benefit?', 'Keep discussions constructive and respectful.'],
      ['دَعْنَا نُنَاقِشُ التَّفَاصِيلَ بِهُدُوءٍ', 'Daʿnā nunāqishu t-tafāṣīla bi-hudūʾ', 'Let’s discuss the details calmly', 'Hudūʾ = calm / serenity.'],
    ],
    dialogue: [
      'السِّعْرُ أَعْلَى مِنَ الْمِيزَانِيَّةِ، مَا رَأْيُكَ؟',
      'As-siʿru aʿlā mina l-mīzāniyyah, mā raʾyuk?',
      'The price is above budget, what do you think?',
      'أَقْتَرِحُ حَلّاً وَسَطاً بِخَصْمِ عَشَرَةٍ بِالْمِئَةِ مَعَ خِدْمَةٍ إِضَافِيَّةٍ.',
      'Aqtariḥu ḥallan wasaṭan bi-khaṣmi 10% maʿa khidmatin iḍāfiyyah.',
      'I propose a compromise of 10% discount plus an added service.',
    ],
    wrongOptions: ['It is half past four', 'Drink warm honey milk', 'My cousin arrived today'],
  },
  {
    n: 93,
    stage: 5,
    theme: 'office',
    title: 'Business Partnerships & Agreements',
    arabicTitle: 'الشَّرَاكَةُ وَالِاتِّفَاقِيَّاتُ',
    vocab: [
      ['اتِّفَاقِيَّةُ شَرَاكَةٍ وَاضِحَةٌ', 'Ittifāqiyyatu sharākatin wāḍiḥah', 'A clear partnership agreement', 'Sharākah = partnership; ittifāqiyyah = agreement.'],
      ['نَحْتَرِمُ الشُّرُوطَ وَالْمَوَاعِيدَ', 'Naḥtarimu sh-shurūṭa wa l-mawāʿīd', 'We honor the terms and deadlines', 'Shurūṭ = terms / conditions.'],
      ['بِالتَّوْفِيقِ فِي هَذَا الْمَشْرُوعِ', 'Bi-t-tawfīqi fī hādhā l-mashrūʿ', 'Wishing you Allah’s success in this project', 'Islamic business blessings built into speech.'],
    ],
    dialogue: [
      'هَلْ تَمَّتْ مُرَاجَعَةُ بُنُودِ الِاتِّفَاقِيَّةِ؟',
      'Hal tammat murājaʿatu bunūdi l-ittifāqiyyah?',
      'Have the clauses of the agreement been reviewed?',
      'نَعَمْ، كُلُّ الشُّرُوطِ وَاضِحَةٌ وَعَادِلَةٌ، تَوَكَّلْنَا عَلَى اللَّهِ.',
      'Naʿam, kullu sh-shurūṭi wāḍiḥatun wa ʿādilah, tawakkalnā ʿalā llāh.',
      'Yes, all terms are clear and fair, let us proceed trusting Allah.',
    ],
    wrongOptions: ['Green salad without onion', 'Check your boarding gate', 'Open window two'],
  },
  {
    n: 94,
    stage: 5,
    theme: 'greetings',
    title: 'Giving Sincere Advice & Mentorship',
    arabicTitle: 'النَّصِيحَةُ وَالتَّوْجِيهُ',
    vocab: [
      ['أَنْصَحُكَ أَنْ تَبْدَأَ بِالْأَهَمِّ', 'Anṣaḥuka an tabdaʾa bi-l-ahamm', 'I advise you to start with the most important', 'From naṣīḥah (sincere good counsel).'],
      ['لَا تَتَرَدَّدْ فِي طَلَبِ الْمُسَاعَدَةِ', 'Lā tataraddad fī ṭalabi l-musāʿadah', 'Do not hesitate to ask for help', 'Encouraging phrasing for teammates or youth.'],
      ['لَعَلَّ فِي ذَلِكَ خَيْراً كَبِيراً', 'Laʿalla fī dhālika khayran kabīran', 'Perhaps there is great good in that', 'Inspires perspective and optimism.'],
    ],
    dialogue: [
      'أَخَافُ أَنْ أُخْطِئَ عِنْدَمَا أَتَكَلَّمُ أَمَامَ النَّاسِ.',
      'Akhāfu an ukhṭiʾa ʿindamā atakallamu amāma n-nās.',
      'I am afraid of making mistakes when speaking before people.',
      'لَا تَتَرَدَّدْ، الْخَطَأُ جُزْءٌ مِنَ التَّعَلُّمِ وَتَكَلَّمْ بِثِقَةٍ!',
      'Lā tataraddad, al-khaṭaʾu juzʾun mina t-taʿallumi wa takallam bi-thiqah!',
      'Don’t hesitate, mistakes are part of learning—speak with confidence!',
    ],
    wrongOptions: ['Where is the fruit stall?', 'Bring a clean fork', 'Today is winter'],
  },
  {
    n: 95,
    stage: 5,
    theme: 'celebration',
    title: 'Warm Humor & Delightful Phrases',
    arabicTitle: 'اللُّطْفُ وَالْبَهْجَةُ فِي الْحَدِيثِ',
    vocab: [
      ['أَضْحَكَ اللَّهُ سِنَّكَ!', 'Aḍḥaka llāhu sinnak!', 'May Allah always keep you smiling!', 'Beloved prophetic phrase of joyful humor.'],
      ['يَا سَلَامُ! مَا أَرْوَعَ هَذَا!', 'Yā salām! Mā arwaʿa hādhā!', 'Wow! How wonderful is this!', 'Spontaneous exclamation of delight.'],
      ['الْوَقْتُ يَمُرُّ سَرِيعاً مَعَكُمْ', 'Al-waqtu yamurru sarīʿan maʿakum', 'Time flies quickly with you', 'Sweet compliment at the end of a friendly gathering.'],
    ],
    dialogue: [
      'هَلْ صَدَّقْتَ أَنَّنَا تَحَدَّثْنَا سَاعَةً كَامِلَةً بِالْعَرَبِيَّةِ؟',
      'Hal ṣaddaqta annanā taḥaddathnā sāʿatan kāmilatan bi-l-ʿArabiyyah?',
      'Can you believe we spoke a full hour in Arabic?',
      'يَا سَلَامُ! الْوَقْتُ يَمُرُّ سَرِيعاً عِنْدَمَا تَكُونُ الصُّحْبَةُ جَمِيلَةً.',
      'Yā salām! Al-waqtu yamurru sarīʿan ʿindamā takūnu ṣ-ṣuḥbatu jamīlah.',
      'Wonderful! Time flies when the company is so pleasant.',
    ],
    wrongOptions: ['Pay at counter four', 'Exchange currency here', 'Passport validity check'],
  },
  {
    n: 96,
    stage: 5,
    theme: 'office',
    title: 'Giving a Short Formal Presentation',
    arabicTitle: 'التَّقْدِيمُ وَالْإِلْقَاءُ أَمَامَ الْجُمْهُورِ',
    vocab: [
      ['السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ، أَشْكُرُكُمْ عَلَى حُضُورِكُمْ', 'As-salāmu ʿalaykum... ashkurukum ʿalā ḥuḍūrikum', 'Peace be upon you, thank you for your attendance', 'Polished formal opening for talks, workshops, or speeches.'],
      ['يُسْعِدُنِي أَنْ أُقَدِّمَ لَكُمُ الْيَوْمَ...', 'Yusʿidunī an uqaddima lakumu l-yawm...', 'I am delighted to present to you today...', 'Smooth confident speaker transition.'],
      ['شُكْراً لِحُسْنِ اسْتِمَاعِكُمْ', 'Shukran li-ḥusni stimāʿikum', 'Thank you for your attentive listening', 'Graceful closing to any talk or speech!'],
    ],
    dialogue: [
      'يُسْعِدُنِي أَنْ أُقَدِّمَ لَكُمْ تَجْرِبَتِي فِي تَعَلُّمِ الْعَرَبِيَّةِ.',
      'Yusʿidunī an uqaddima lakum tajribatī fī taʿallumi l-ʿArabiyyah.',
      'I am delighted to present my Arabic learning journey to you.',
      'تَفَضَّلْ، نَحْنُ نَسْتَمِعُ إِلَيْكَ بِكُلِّ اهْتِمَامٍ.',
      'Tafaḍḍal, naḥnu nastamiʿu ilayka bi-kulli htimām.',
      'Go ahead, we are listening to you with full attention.',
    ],
    wrongOptions: ['My fever stopped', 'Black jacket small', 'Open the kitchen window'],
  },
  {
    n: 97,
    stage: 5,
    theme: 'phone',
    title: 'Rapid Listening & Direct Comprehension',
    arabicTitle: 'الِاسْتِمَاعُ السَّرِيعُ وَالْفَهْمُ الْمُبَاشِرُ',
    vocab: [
      ['فَهِمْتُ الْمَعْنَى مِنْ أَوَّلِ مَرَّةٍ', 'Fahimtu l-maʿnā min awwali marrah', 'I understood the meaning the very first time', 'Train your ear to process full phrases cleanly at native speed.'],
      ['لَا أَحْتَاجُ إِلَى التَّرْجَمَةِ الْآنَ', 'Lā aḥtāju ilā t-tarjamati l-ān', 'I don’t need translation right now', 'Thinking directly in Arabic!'],
      ['سُرْعَةُ الْبَدِيهَةِ فِي الرَّدِّ', 'Surʿatu l-badīhati fī r-radd', 'Quick wit in responding', 'Instant response fluency drill!'],
    ],
    dialogue: [
      'كَيْفَ تَطَوَّرَتْ مَهَارَةُ الِاسْتِمَاعِ عِنْدَكَ؟',
      'Kayfa taṭawwarat mahāratu l-istimāʿi ʿindak?',
      'How did your listening skill develop?',
      'بِالِاسْتِمَاعِ الْيَوْمِيِّ وَتَكْرَارِ الْحِوَارَاتِ بِصَوْتٍ مَسْمُوعٍ.',
      'Bi-l-istimāʿi l-yawmī wa takrāri l-ḥiwārāti bi-ṣawtin masmūʿ.',
      'Through daily listening and repeating dialogues aloud.',
    ],
    wrongOptions: ['Take five green apples', 'The taxi stopped here', 'My bedroom is tidy'],
  },
  {
    n: 98,
    stage: 5,
    theme: 'market',
    title: 'Full Simulator: Travel & Souk Conversation',
    arabicTitle: 'مُحَاكَاةُ السَّفَرِ وَالتَّسَوُّقِ',
    vocab: [
      ['وَصَلْتُ إِلَى الْمَدِينَةِ وَأَبْحَثُ عَنِ السُّوقِ الْقَدِيمِ', 'Waṣaltu ilā l-madīnati wa abḥathu ʿani s-sūqi l-qadīm', 'I arrived in the city and am looking for the old market', 'Combines past tense, directions, and local culture!'],
      ['هَذِهِ الْهَدَايَا لِعَائِلَتِي فِي الْبَلَدِ', 'Hādhihi l-hadāyā li-ʿāʾilatī fī l-balad', 'These gifts are for my family back home', 'Hadāyā = gifts (plural of hadiyyah).'],
      ['أَشْكُرُكَ عَلَى كَرَمِ الضِّيَافَةِ', 'Ashkuruka ʿalā karami ḍ-ḍiyāfah', 'I thank you for generous hospitality', 'Perfect closing line anywhere!'],
    ],
    dialogue: [
      'لَوْ سَمَحْتَ، كَيْفَ أَصِلُ إِلَى السُّوقِ الْقَدِيمِ لِشِرَاءِ الْهَدَايَا؟',
      'Law samaḥt, kayfa aṣilu ilā s-sūqi l-qadīmi li-shirāʾi l-hadāyā?',
      'Excuse me, how do I reach the old souk to buy gifts?',
      'خُذْ أَوَّلَ شَارِعٍ يَمِيناً، سَتَجِدُ أَفْضَلَ التُّمُورِ وَالْقَهْوَةِ هُنَاكَ!',
      'Khudh awwala shāriʿin yamīnan, satajidu afḍala t-tumūri wa l-qahwati hunāk!',
      'Take the first street on the right, you will find the finest dates and coffee there!',
    ],
    wrongOptions: ['Take three pills daily', 'Meeting postponed to Sunday', 'Password reset link'],
  },
  {
    n: 99,
    stage: 5,
    theme: 'office',
    title: 'Full Simulator: Career & Community',
    arabicTitle: 'مُحَاكَاةُ الْعَمَلِ وَالْمُجْتَمَعِ',
    vocab: [
      ['نَعْمَلُ مَعاً لِخِدْمَةِ الْمُجْتَمَعِ', 'Naʿmalu maʿan li-khidmati l-mujtamaʿ', 'We work together to serve the community', 'Mujtamaʿ = community / society.'],
      ['التَّعَاوُنُ هُوَ أَسَاسُ النَّجَاحِ', 'At-taʿāwunu huwa asāsu n-najāḥ', 'Cooperation is the foundation of success', 'Taʿāwun = mutual cooperation!'],
      ['يُمْكِنُنَا التَّنْسِيقُ عَبْرَ مَكْتَبِنَا', 'Yumkinunā t-tansīqu ʿabra maktabinā', 'We can coordinate through our office', 'Tansīq = coordination.'],
    ],
    dialogue: [
      'كَيْفَ نُنَظِّمُ بَرْنَامَجَ الشَّبَابِ هَذَا الشَّهْرَ؟',
      'Kayfa nunaẓẓimu barnāmaja sh-shabābi hādhā sh-shahr?',
      'How shall we organize the youth program this month?',
      'سَأُعِدُّ جَدْوَلَ الْأَعْمَالِ وَنَبْدَأُ التَّنْسِيقَ يَوْمَ الْإِثْنَيْنِ بِإِذْنِ اللَّهِ.',
      'Sa-uʿiddu jadwala l-aʿmāli wa nabdaʾu t-tansīqa yawma l-Ithnayn bi-idhni llāh.',
      'I will prepare the schedule and we will start coordinating Monday God willing.',
    ],
    wrongOptions: ['Lemon and olive oil', 'Cold sunny mountain', 'Two beds room key'],
  },
  {
    n: 100,
    stage: 5,
    theme: 'mastery',
    title: 'Grand Arabic Speaking Graduation Mastery',
    arabicTitle: 'شَهَادَةُ إِتْقَانِ الْمُحَادَثَةِ الْعَرَبِيَّةِ — الْمُسْتَوَى ١٠٠',
    vocab: [
      ['الْحَمْدُ لِلَّهِ أَتْمَمْتُ مِئَةَ مُسْتَوًى!', 'Al-ḥamdu lillāh atmamtu miʾata mustawan!', 'Praise be to Allah, I completed 100 levels!', 'Celebrate your extraordinary achievement in Spoken Arabic!'],
      ['أَتَحَدَّثُ الْعَرَبِيَّةَ بِطَلَاقَةٍ وَثِقَةٍ', 'Ataḥaddathu l-ʿArabiyyata bi-ṭalāqatin wa thiqah', 'I speak Arabic fluently and confidently', 'You now hold practical tools for daily life, travel, work, and community!'],
      ['لِسَانٌ عَرَبِيٌّ مُبِينٌ', 'Lisānun ʿArabiyyun mubīn', 'A clear, eloquent Arabic tongue', 'May Allah bless your journey with the Quran and the Arabic language!'],
    ],
    dialogue: [
      'مُبَارَكٌ إِتْمَامُ الْمُسْتَوَى الْمِئَةِ! كَيْفَ تَشْعُرُ الْآنَ؟',
      'Mubārakun itmāmu l-mustawā l-miʾah! Kayfa tashʿuru l-ān?',
      'Congratulations on completing Level 100! How do you feel now?',
      'الْحَمْدُ لِلَّهِ، أَصْبَحْتُ أَتَحَدَّثُ الْعَرَبِيَّةَ فِي كُلِّ مَوْقِفٍ بِثِقَةٍ وَفَرَحٍ!',
      'Al-ḥamdu lillāh, aṣbaḥtu ataḥaddathu l-ʿArabiyyata fī kulli mawqifin bi-thiqatin wa faraḥ!',
      'Praise be to Allah, I now speak Arabic in every situation with confidence and joy!',
    ],
    wrongOptions: ['I only know number one', 'Please repeat my ticket', 'Where is the salt?'],
  },
];

const ALL_200_BLUEPRINTS: LevelSeedBlueprint[] = [
  ...LEVEL_BLUEPRINTS,
  ...MORE_LEVELS,
  ...LEVELS_101_TO_200,
];

function inferDialogueCast(
  bp: LevelSeedBlueprint
): [FamilyCastMember, FamilyCastMember] {
  const [aAr, , , bAr] = bp.dialogue;
  const full = `${aAr} ${bAr}`;

  // Pick speaker A & speaker B based on cues in the Arabic lines so gender & age match voice profiles!
  if (full.includes('نُورُ') && (full.includes('جَدَّتِي') || full.includes('جَدِّي'))) {
    const elder = full.includes('جَدَّتِي') ? FAMILY_CAST[1] : FAMILY_CAST[0];
    return [FAMILY_CAST[7], elder];
  }
  if (full.includes('زَيْدُ') && (full.includes('جَدَّتِي') || full.includes('جَدِّي'))) {
    const elder = full.includes('جَدَّتِي') ? FAMILY_CAST[1] : FAMILY_CAST[0];
    return [FAMILY_CAST[6], elder];
  }
  if (full.includes('نُورُ') && full.includes('أُمِّي')) {
    return [FAMILY_CAST[7], FAMILY_CAST[3]];
  }
  if (full.includes('زَيْدُ') && full.includes('أَبِي')) {
    return [FAMILY_CAST[0].name === 'Jaddī (Abu Tariq)' && full.includes('زَيْدُ') ? FAMILY_CAST[2] : FAMILY_CAST[2], FAMILY_CAST[6]];
  }
  if (full.includes('زَيْدُ') && full.includes('عُمَرُ')) {
    return [FAMILY_CAST[4], FAMILY_CAST[6]];
  }
  if (full.includes('سَارَةُ') && full.includes('أُمِّي')) {
    return [FAMILY_CAST[3], FAMILY_CAST[5]];
  }
  if (full.includes('سَارَةُ') && full.includes('عُمَرُ')) {
    return [FAMILY_CAST[4], FAMILY_CAST[5]];
  }
  if (full.includes('لَيْلَى') && full.includes('طَارِقُ')) {
    return [FAMILY_CAST[2], FAMILY_CAST[3]];
  }
  if (full.includes('أُسْتَاذُ') || full.includes('طَالِب')) {
    return [FAMILY_CAST[2], FAMILY_CAST[4]];
  }

  // Rotate naturally across Al-Noor Family pairs so every stage showcases male, female, youth, and elder Arabic voices
  const pairs: [number, number][] = [
    [2, 3], // Tariq (adult-male) & Layla (adult-female)
    [3, 5], // Layla (adult-female) & Sarah (young-female)
    [0, 4], // Abu Tariq (elder-male) & Omar (young-male)
    [1, 7], // Umm Tariq (elder-female) & Noor (child-female)
    [4, 5], // Omar (young-male) & Sarah (young-female)
    [2, 6], // Tariq (adult-male) & Zaid (child-male)
  ];
  const [idxA, idxB] = pairs[bp.n % pairs.length];
  return [FAMILY_CAST[idxA], FAMILY_CAST[idxB]];
}

function buildGrammarSpotlightForLevel(bp: LevelSeedBlueprint): {
  tag: string;
  title: string;
  body: string;
} {
  if (bp.grammarSpotlight) {
    return {
      tag:
        bp.stage === 6
          ? 'Parts of Speech · أَقْسَامُ الْكَلَامِ'
          : bp.stage === 7
            ? 'Arabic Verbs Step-by-Step · الْأَفْعَالُ'
            : bp.stage >= 8
              ? 'Al-Noor Family Story · عَائِلَةُ النُّورِ'
              : 'Grammar & Speaking Key',
      title: 'Language Pattern & Grammar Insight',
      body: bp.grammarSpotlight,
    };
  }
  const stageDefaults: Record<number, { tag: string; body: string }> = {
    1: {
      tag: 'Part of Speech: Pronouns & Nouns',
      body: 'Match masculine (-ka) and feminine (-ki) endings cleanly, and listen for long vowels ā, ī, ū.',
    },
    2: {
      tag: 'Part of Speech: Adjectives & Requests',
      body: 'In Arabic, the noun comes first and the descriptive word follows right after it (e.g., shāy sākhin).',
    },
    3: {
      tag: 'Part of Speech: Place & Motion Particles',
      body: 'Prepositions like ilā (to), fī (in), ʿalā (on), and amāma (in front of) steer travel & masjid speech smoothly.',
    },
    4: {
      tag: 'Verbs & Professional Expression',
      body: 'Use present prefix a-/na- for I/We, and add sa- (سَـ) directly on the front to express tomorrow plans.',
    },
    5: {
      tag: 'Eloquent Flow & Sentence Connectors',
      body: 'Join thoughts seamlessly with wa (and), thumma (then), lākin (but), and li-anna (because).',
    },
  };
  const d = stageDefaults[bp.stage] || stageDefaults[1];
  return { tag: d.tag, title: 'Parts of Speech & Speaking Key', body: d.body };
}

function buildLevelFromBlueprint(bp: LevelSeedBlueprint): InteractiveLevel {
  const stageMeta =
    SPOKEN_ARABIC_STAGES.find((s) => s.stageNumber === bp.stage) ||
    SPOKEN_ARABIC_STAGES[0];

  const [v1, v2, v3] = bp.vocab;
  const [aAr, aTr, aEn, bAr, bTr, bEn] = bp.dialogue;
  const [castA, castB] = inferDialogueCast(bp);
  const spotlight = buildGrammarSpotlightForLevel(bp);

  // Rotate card voices across adult female, adult male, and youth voices
  const cardVoices: VoiceProfileId[] = [
    bp.n % 2 === 0 ? 'adult-female' : 'young-female',
    bp.n % 2 === 0 ? 'adult-male' : 'elder-male',
    bp.n % 3 === 0 ? 'elder-female' : 'young-male',
  ];

  // Follow-up second family conversation practicing Key Expression 2 & 3 naturally
  const followUpCastA = FAMILY_CAST[(bp.n + 3) % FAMILY_CAST.length];
  const followUpCastB = FAMILY_CAST[(bp.n + 5) % FAMILY_CAST.length];
  const followAAr = `${v2[0]} — هَلْ هَذَا وَاضِحٌ؟`;
  const followATr = `${v2[1]} — Hal hādhā wāḍiḥ?`;
  const followAEn = `${v2[2]} — Is this clear?`;
  const followBAr = `نَعَمْ! ${v3[0]}.`;
  const followBTr = `Naʿam! ${v3[1]}.`;
  const followBEn = `Yes! ${v3[2]}.`;

  // Word bank tiles for sentence-builder drill
  const cleanTokens = v1[0]
    .replace(/[؟!،.·]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const wordBank =
    cleanTokens.length >= 2 && cleanTokens.length <= 7
      ? cleanTokens
      : cleanTokens.length > 7
        ? cleanTokens.slice(0, 6)
        : [v1[0], v2[0]].filter(Boolean);

  const shuffledTiles =
    wordBank.length > 1
      ? [...wordBank.slice(1), wordBank[0]]
      : wordBank;

  const lessonId = `sa-lvl-${String(bp.n).padStart(3, '0')}`;

  return {
    id: `level-${bp.n}`,
    levelNumber: bp.n,
    title: bp.title,
    subtitle: bp.arabicTitle,
    stageNumber: bp.stage,
    stageTitle: stageMeta.title,
    sceneTheme: bp.theme,
    lessons: [
      {
        id: lessonId,
        title: `Level ${bp.n} · ${bp.title}`,
        subtitle: `${bp.arabicTitle} — Al-Noor Family Story, Voice & Drills`,
        durationMinutes: bp.n >= 100 ? 9 : bp.n >= 40 ? 7 : 5,
        xpReward: 40 + (bp.stage - 1) * 10,
        isFree: bp.n <= 3,
        cards: [
          {
            id: `${lessonId}-p1`,
            title: 'Key Expression 1 · Listen & Visual',
            pageType: 'vocab',
            sceneTheme: bp.theme,
            voiceProfile: cardVoices[0],
            partOfSpeechTag: spotlight.tag,
            arabicScript: v1[0],
            transliteration: v1[1],
            translation: v1[2],
            phoneticTip: v1[3],
            speechText: v1[0],
          },
          {
            id: `${lessonId}-p2`,
            title: 'Key Expression 2 · Everyday Use',
            pageType: 'vocab',
            sceneTheme: bp.theme,
            voiceProfile: cardVoices[1],
            arabicScript: v2[0],
            transliteration: v2[1],
            translation: v2[2],
            phoneticTip: v2[3],
            speechText: v2[0],
          },
          {
            id: `${lessonId}-p3`,
            title: 'Key Expression 3 · Fluency Builder',
            pageType: 'vocab',
            sceneTheme: bp.theme,
            voiceProfile: cardVoices[2],
            arabicScript: v3[0],
            transliteration: v3[1],
            translation: v3[2],
            phoneticTip: v3[3],
            speechText: v3[0],
          },
          {
            id: `${lessonId}-p4`,
            title: spotlight.title,
            pageType: 'cultural-note',
            sceneTheme: bp.theme,
            voiceProfile: 'adult-female',
            partOfSpeechTag: spotlight.tag,
            arabicScript: v1[0],
            transliteration: v1[1],
            translation: spotlight.body,
            phoneticTip: `${spotlight.tag}: Repeat today’s three expressions aloud before entering the family conversation.`,
            speechText: v1[0],
          },
          {
            id: `${lessonId}-p5`,
            title: `Al-Noor Family Dialogue · ${castA.name.split(' ')[0]} & ${castB.name.split(' ')[0]}`,
            pageType: 'dialogue',
            sceneTheme: bp.theme,
            arabicScript: `${aAr}\n${bAr}`,
            transliteration: `${aTr} — ${bTr}`,
            translation: `${aEn} / ${bEn}`,
            phoneticTip:
              'Tap each family member’s Hear button to listen to their matched Arabic voice, then echo aloud.',
            speechText: `${aAr}. ${bAr}`,
            speakerA: {
              name: castA.name,
              voiceProfile: castA.voiceProfile,
              arabic: aAr,
              transliteration: aTr,
              english: aEn,
            },
            speakerB: {
              name: castB.name,
              voiceProfile: castB.voiceProfile,
              arabic: bAr,
              transliteration: bTr,
              english: bEn,
            },
          },
          {
            id: `${lessonId}-p6`,
            title: `Practice Echo · ${followUpCastA.name.split(' ')[0]} & ${followUpCastB.name.split(' ')[0]}`,
            pageType: 'dialogue',
            sceneTheme: bp.theme,
            arabicScript: `${followAAr}\n${followBAr}`,
            transliteration: `${followATr} — ${followBTr}`,
            translation: `${followAEn} / ${followBEn}`,
            phoneticTip:
              'Shadow both lines right after listening to lock the rhythm into active spoken memory.',
            speechText: `${followAAr} ${followBAr}`,
            speakerA: {
              name: followUpCastA.name,
              voiceProfile: followUpCastA.voiceProfile,
              arabic: followAAr,
              transliteration: followATr,
              english: followAEn,
            },
            speakerB: {
              name: followUpCastB.name,
              voiceProfile: followUpCastB.voiceProfile,
              arabic: followBAr,
              transliteration: followBTr,
              english: followBEn,
            },
          },
        ],
        quiz: [
          {
            id: `${lessonId}-q1`,
            exerciseType: 'listen-pick',
            prompt: 'Listen carefully & choose the exact meaning:',
            arabicPrompt: v1[0],
            speechPrompt: v1[0],
            voiceProfile: cardVoices[0],
            options: [v1[2], bp.wrongOptions[0], bp.wrongOptions[1], bp.wrongOptions[2]],
            correctIndex: 0,
            explanation: `"${v1[0]}" (${v1[1]}) means "${v1[2]}".`,
          },
          {
            id: `${lessonId}-q2`,
            exerciseType: 'picture-pick',
            prompt: `Look at the scene & pick the matching Arabic phrase for "${v2[2]}":`,
            pictureTheme: bp.theme,
            speechPrompt: v2[0],
            voiceProfile: cardVoices[1],
            options: [
              'أَيْنَ مَحَطَّةُ الْقِطَارِ؟',
              v2[0],
              'أُرِيدُ شَاياً بَارِداً',
              'السَّاعَةُ الْآنَ التَّاسِعَةُ',
            ],
            correctIndex: 1,
            explanation: `Great visual recall! "${v2[0]}" (${v2[1]}) expresses "${v2[2]}".`,
          },
          {
            id: `${lessonId}-q3`,
            exerciseType: 'sentence-builder',
            prompt: `Arrange the Arabic words for: "${v1[2]}"`,
            arabicPrompt: v1[2],
            speechPrompt: v1[0],
            voiceProfile: cardVoices[0],
            options: shuffledTiles,
            correctIndex: 0,
            wordBank: shuffledTiles,
            correctSentence: wordBank.join(' '),
            explanation: `Mumtaz! Exact spoken order: ${wordBank.join(' ')}.`,
          },
          {
            id: `${lessonId}-q4`,
            exerciseType: 'speak-practice',
            prompt: `Say this Arabic phrase clearly aloud (${v1[2]}):`,
            arabicPrompt: v1[0],
            speechPrompt: v1[0],
            expectedSpeech: v1[0],
            voiceProfile: cardVoices[0],
            options: [v1[0], v2[0]],
            correctIndex: 0,
            explanation: `Target pronunciation: "${v1[0]}" (${v1[1]}) — ${v1[3]}`,
          },
          {
            id: `${lessonId}-q5`,
            exerciseType: 'meaning-pick',
            prompt: `Choose the meaning of "${v3[0]}" (${v3[1]}):`,
            arabicPrompt: v3[0],
            speechPrompt: v3[0],
            voiceProfile: cardVoices[2],
            options: [bp.wrongOptions[1], v3[2], bp.wrongOptions[0], bp.wrongOptions[2]],
            correctIndex: 1,
            explanation: `"${v3[0]}" means "${v3[2]}". ${v3[3]}`,
          },
        ],
      },
    ],
  };
}

export const SEED_INTERACTIVE_COURSES: InteractiveCourse[] = [
  {
    id: 'int-spoken-arabic-100',
    slug: 'spoken-arabic-100-levels',
    title: 'Spoken Arabic Mastery (Beginner to Fluency · 200 Levels)',
    arabicTitle: 'إِتْقَانُ الْمُحَادَثَةِ الْعَرَبِيَّةِ · ٢٠٠ مُسْتَوًى',
    category: 'Spoken Arabic',
    badgeText: '200-Level Family Roadmap',
    summary:
      'Complete 200-level visual Spoken Arabic learning app with the Al-Noor Family storyline, Arabic Parts of Speech (Aqsam al-Kalam), step-by-step Verbs mastery, age/gender-matched Fusha audio, mic speaking drills, and daily life dialogues.',
    targetAudience: 'Beginners to Fluent Speakers',
    levels: ALL_200_BLUEPRINTS.map(buildLevelFromBlueprint),
  },
];
