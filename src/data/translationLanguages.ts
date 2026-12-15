export interface TranslationLanguageDefinition {
  code: string;
  label: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  ttsStyleHint: string;
  bcp47: string;
  isOriginalAudio?: boolean;
  isDefaultActive: boolean;
}

export const TRANSLATION_CONTROLLER_ROLES = [
  'teacher',
  'admin',
  'coordinator',
  'manager',
] as const;

export type TranslationControllerRole = (typeof TRANSLATION_CONTROLLER_ROLES)[number];

export function isTranslationControllerRole(role?: string | null): boolean {
  if (!role) return false;
  const norm = role.trim().toLowerCase();
  return (TRANSLATION_CONTROLLER_ROLES as readonly string[]).includes(norm);
}

const DEFAULT_LANGUAGE_DEFINITIONS: TranslationLanguageDefinition[] = [
  {
    code: 'original',
    label: 'Original Audio (No Translation)',
    nativeName: 'Original Teacher Voice',
    direction: 'ltr',
    ttsStyleHint: 'Direct original audio',
    bcp47: 'und',
    isOriginalAudio: true,
    isDefaultActive: true,
  },
  {
    code: 'fr',
    label: 'French',
    nativeName: 'Français',
    direction: 'ltr',
    ttsStyleHint: 'Clear, warm French pedagogical instruction',
    bcp47: 'fr-FR',
    isDefaultActive: true,
  },
  {
    code: 'tr',
    label: 'Turkish',
    nativeName: 'Türkçe',
    direction: 'ltr',
    ttsStyleHint: 'Calm, articulate Turkish Quran teacher cadence',
    bcp47: 'tr-TR',
    isDefaultActive: true,
  },
  {
    code: 'en',
    label: 'English',
    nativeName: 'English',
    direction: 'ltr',
    ttsStyleHint: 'Gentle, clear English instructional tone',
    bcp47: 'en-US',
    isDefaultActive: true,
  },
  {
    code: 'ur',
    label: 'Urdu',
    nativeName: 'اردو',
    direction: 'rtl',
    ttsStyleHint: 'Respectful, warm Urdu Ustad/Ustadha explanation tone',
    bcp47: 'ur-PK',
    isDefaultActive: true,
  },
  {
    code: 'es',
    label: 'Spanish',
    nativeName: 'Español',
    direction: 'ltr',
    ttsStyleHint: 'Warm, steady Spanish classroom instruction',
    bcp47: 'es-ES',
    isDefaultActive: true,
  },
  {
    code: 'de',
    label: 'German',
    nativeName: 'Deutsch',
    direction: 'ltr',
    ttsStyleHint: 'Clear, patient German educational delivery',
    bcp47: 'de-DE',
    isDefaultActive: true,
  },
  {
    code: 'ar',
    label: 'Arabic (Explanations)',
    nativeName: 'العربية',
    direction: 'rtl',
    ttsStyleHint: 'Clear Modern Standard Arabic pedagogy with authentic articulation',
    bcp47: 'ar-SA',
    isDefaultActive: true,
  },
  {
    code: 'id',
    label: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    direction: 'ltr',
    ttsStyleHint: 'Calm, welcoming Bahasa Indonesia teaching voice',
    bcp47: 'id-ID',
    isDefaultActive: true,
  },
  {
    code: 'ms',
    label: 'Malay',
    nativeName: 'Bahasa Melayu',
    direction: 'ltr',
    ttsStyleHint: 'Clear, warm Bahasa Melayu teaching voice',
    bcp47: 'ms-MY',
    isDefaultActive: true,
  },
  {
    code: 'bn',
    label: 'Bengali',
    nativeName: 'বাংলা',
    direction: 'ltr',
    ttsStyleHint: 'Patient, respectful Bengali instruction voice',
    bcp47: 'bn-BD',
    isDefaultActive: true,
  },
  {
    code: 'hi',
    label: 'Hindi',
    nativeName: 'हिन्दी',
    direction: 'ltr',
    ttsStyleHint: 'Clear, warm Hindi instructional tone',
    bcp47: 'hi-IN',
    isDefaultActive: true,
  },
];

// Modular registry: additional languages can be registered cleanly at runtime without core rewrites.
const languageRegistryMap = new Map<string, TranslationLanguageDefinition>(
  DEFAULT_LANGUAGE_DEFINITIONS.map((lang) => [lang.code, lang])
);

export function registerTranslationLanguage(def: TranslationLanguageDefinition): void {
  const cleanCode = def.code.trim().toLowerCase();
  if (!cleanCode) return;
  languageRegistryMap.set(cleanCode, { ...def, code: cleanCode });
}

export function getSupportedTranslationLanguages(): TranslationLanguageDefinition[] {
  return Array.from(languageRegistryMap.values()).filter((l) => l.isDefaultActive);
}

export function getTargetTranslationLanguages(): TranslationLanguageDefinition[] {
  return getSupportedTranslationLanguages().filter((l) => !l.isOriginalAudio);
}

export function getTranslationLanguageByCode(
  code?: string | null
): TranslationLanguageDefinition {
  const normalized = (code || 'original').trim().toLowerCase();
  return (
    languageRegistryMap.get(normalized) ||
    languageRegistryMap.get('original') ||
    DEFAULT_LANGUAGE_DEFINITIONS[0]
  );
}

export interface StudentTranslationAssignment {
  studentKey: string;
  studentUserId?: string;
  socketId?: string;
  studentName: string;
  enabled: boolean;
  languageCode: string;
  spokenLanguageCode?: string; // e.g., 'auto', 'fr', 'tr', 'es'
  assignedBy: string;
  assignedByRole: string;
  updatedAt: string;
}

export interface RoomTranslationState {
  masterEnabled: boolean; // STRICT DEFAULT: false (OFF) at session start
  sourceLanguage: string; // Teacher spoken language hint ('auto', 'ur', 'en', etc.)
  studentToTeacherEnabled: boolean; // Bidirectional: translate student voice -> teacher language
  teacherTargetLanguageCode: string; // Language teacher hears student in ('ur', 'en', 'original', etc.)
  preserveArabicAndTajweed: true;
  studentAssignments: Record<string, StudentTranslationAssignment>;
  activeTeacherSocketId?: string;
  lastUpdatedAt: string;
  updatedBy?: string;
  updatedByRole?: string;
}

export function createDefaultRoomTranslationState(): RoomTranslationState {
  return {
    masterEnabled: false,
    sourceLanguage: 'auto',
    studentToTeacherEnabled: false,
    teacherTargetLanguageCode: 'ur',
    preserveArabicAndTajweed: true,
    studentAssignments: {},
    lastUpdatedAt: new Date().toISOString(),
  };
}

export type SegmentClassificationKind =
  | 'EXPLANATION_TEXT'
  | 'PROTECTED_ARABIC_TAJWEED';

export type TranslationDirection = 'teacher_to_student' | 'student_to_teacher';

export interface TranslationSegment {
  kind: SegmentClassificationKind;
  originalText: string;
  translatedText: string;
  languageCode: string;
  preserveOriginalAudio?: boolean;
}

export interface TranslationStudentPacket {
  packetId: string;
  roomCode: string;
  direction?: TranslationDirection;
  targetLanguageCode: string;
  targetLanguageLabel: string;
  teacherName: string;
  speakerName?: string;
  speakerRole?: string;
  sourceTranscript: string;
  segments: TranslationSegment[];
  audioBase64?: string;
  audioMimeType?: string;
  fallbackToOriginalAudio: boolean;
  containsProtectedArabic: boolean;
  latencyMs: number;
  usedVoiceBlueprint: boolean;
  createdAt: string;
}

export interface TranslationStaffTelemetryPacket {
  packetId: string;
  roomCode: string;
  direction?: TranslationDirection;
  teacherName: string;
  speakerName?: string;
  speakerRole?: string;
  sourceTranscript: string;
  segmentsSummary: Array<{
    kind: SegmentClassificationKind;
    originalText: string;
    translations: Record<string, string>;
  }>;
  targetLanguagesServed: string[];
  latencyMs: number;
  usedVoiceBlueprint: boolean;
  createdAt: string;
}

export interface TeacherVoiceBlueprintRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  label: string;
  voiceGenderHint: 'male' | 'female' | 'neutral';
  fundamentalHz: number;
  minFundamentalHz?: number;
  maxFundamentalHz?: number;
  spectralCentroidHz?: number;
  timbreDescriptor: string;
  languagesCovered: string[];
  consentAccepted: boolean;
  consentTextVersion: string;
  consentAcceptedAt: string;
  sampleDurationSec: number;
  preferredTtsVoiceName?: string;
  updatedAt: string;
}

export interface TranslationAuditLogEntry {
  id: string;
  roomCode: string;
  actorUserId?: string;
  actorName: string;
  actorRole: string;
  action:
    | 'TOGGLE_ON'
    | 'TOGGLE_OFF'
    | 'ASSIGN_STUDENT_LANGUAGE'
    | 'ASSIGN_TEACHER_LANGUAGE'
    | 'TOGGLE_BIDIRECTIONAL'
    | 'UPDATE_TRAINING'
    | 'DENIED_STUDENT_ATTEMPT';
  targetStudentId?: string;
  targetStudentName?: string;
  languageCode?: string;
  detail?: string;
  createdAt: string;
}

export type ProtectedTermCategory =
  | 'letter'
  | 'harakaat'
  | 'tajweed_rule'
  | 'quran_phrase'
  | 'phonetic_sound';

export interface ProtectedTajweedTermEntry {
  id: string;
  term: string;
  phoneticHint?: string;
  category: ProtectedTermCategory;
  source: 'built_in' | 'voice_trained' | 'manual';
  note?: string;
  createdAt: string;
}

export interface TranslationTrainingRule {
  id: string;
  title: string;
  instruction: string;
  protectedExamples: string[];
  translateExamples: string[];
  audioTranscript?: string;
  inputMode: 'voice' | 'text';
  active: boolean;
  createdAt: string;
}

export interface TranslationTrainingExample {
  id: string;
  sampleSentence: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  protectedTokens: string[];
  expectedSegments: Array<{
    kind: SegmentClassificationKind;
    originalText: string;
    translatedText?: string;
  }>;
  note?: string;
  inputMode: 'voice' | 'text';
  createdAt: string;
}

export interface TranslationAiTrainingConfig {
  strictArabicAndTajweedLock: boolean;
  strictContextAwareness: boolean;
  customSystemDirective: string;
  protectedTerms: ProtectedTajweedTermEntry[];
  trainingRules: TranslationTrainingRule[];
  trainingExamples: TranslationTrainingExample[];
  updatedAt: string;
}

const BUILTIN_TERM_SEEDS: Array<{
  id: string;
  term: string;
  phoneticHint?: string;
  category: ProtectedTermCategory;
  note?: string;
}> = [
  // Harakaat & Diacritics
  { id: 'bi-fatha-ur', term: 'فتحہ', phoneticHint: 'Fatha', category: 'harakaat' },
  { id: 'bi-fatha-en', term: 'Fatha', phoneticHint: 'فتحہ', category: 'harakaat' },
  { id: 'bi-kasra-ur', term: 'کسرہ', phoneticHint: 'Kasra', category: 'harakaat' },
  { id: 'bi-kasra-en', term: 'Kasra', phoneticHint: 'کسرہ', category: 'harakaat' },
  { id: 'bi-damma-ur', term: 'ضمہ', phoneticHint: 'Damma', category: 'harakaat' },
  { id: 'bi-damma-en', term: 'Damma', phoneticHint: 'ضمہ', category: 'harakaat' },
  { id: 'bi-sukoon-ur', term: 'سکون', phoneticHint: 'Sukoon', category: 'harakaat' },
  { id: 'bi-sukoon-en', term: 'Sukoon', phoneticHint: 'سکون', category: 'harakaat' },
  { id: 'bi-jazm-ur', term: 'جزم', phoneticHint: 'Jazm', category: 'harakaat' },
  { id: 'bi-jazm-en', term: 'Jazm', phoneticHint: 'جزم', category: 'harakaat' },
  { id: 'bi-shaddah-ur', term: 'شدہ', phoneticHint: 'Shaddah', category: 'harakaat' },
  { id: 'bi-tashdeed-ur', term: 'تشدید', phoneticHint: 'Tashdeed', category: 'harakaat' },
  { id: 'bi-shaddah-en', term: 'Shaddah', phoneticHint: 'شدہ', category: 'harakaat' },
  { id: 'bi-tanween-ur', term: 'تنوین', phoneticHint: 'Tanween', category: 'harakaat' },
  { id: 'bi-tanween-en', term: 'Tanween', phoneticHint: 'تنوین', category: 'harakaat' },
  { id: 'bi-harakaat-ur', term: 'حرکات', phoneticHint: 'Harakaat', category: 'harakaat' },
  { id: 'bi-zabar-ur', term: 'زبر', phoneticHint: 'Zabar / Fatha', category: 'harakaat' },
  { id: 'bi-zer-ur', term: 'زیر', phoneticHint: 'Zer / Kasra', category: 'harakaat' },
  { id: 'bi-pesh-ur', term: 'پیش', phoneticHint: 'Pesh / Damma', category: 'harakaat' },
  // Key Arabic Letters & Phonetic Sounds
  { id: 'bi-alif-ur', term: 'الف', phoneticHint: 'Alif', category: 'letter' },
  { id: 'bi-alif-en', term: 'Alif', phoneticHint: 'الف', category: 'letter' },
  { id: 'bi-lam-ur', term: 'لام', phoneticHint: 'Lam', category: 'letter' },
  { id: 'bi-lam-en', term: 'Lam', phoneticHint: 'لام', category: 'letter' },
  { id: 'bi-meem-ur', term: 'میم', phoneticHint: 'Meem', category: 'letter' },
  { id: 'bi-noon-ur', term: 'نون', phoneticHint: 'Noon', category: 'letter' },
  { id: 'bi-waw-ur', term: 'واو', phoneticHint: 'Waw', category: 'letter' },
  { id: 'bi-yaa-ur', term: 'یاء', phoneticHint: 'Yaa', category: 'letter' },
  { id: 'bi-ain-ur', term: 'عین', phoneticHint: 'Ain', category: 'letter' },
  { id: 'bi-ghain-ur', term: 'غین', phoneticHint: 'Ghain', category: 'letter' },
  { id: 'bi-qaf-ur', term: 'قاف', phoneticHint: 'Qaaf', category: 'letter' },
  { id: 'bi-saad-ur', term: 'صاد', phoneticHint: 'Saad', category: 'letter' },
  { id: 'bi-daad-ur', term: 'ضاد', phoneticHint: 'Daad', category: 'letter' },
  { id: 'bi-taa-ur', term: 'طاء', phoneticHint: 'Taa', category: 'letter' },
  { id: 'bi-dhaa-ur', term: 'ظاء', phoneticHint: 'Dhaa', category: 'letter' },
  { id: 'bi-hamza-ur', term: 'ہمزہ', phoneticHint: 'Hamza', category: 'letter' },
  { id: 'bi-hamza-wasl-ur', term: 'ہمزۃ الوصل', phoneticHint: 'Hamzat-ul-Wasl', category: 'tajweed_rule' },
  { id: 'bi-hamza-wasl-en', term: 'Hamzat-ul-Wasl', phoneticHint: 'ہمزۃ الوصل', category: 'tajweed_rule' },
  { id: 'bi-al-sound-ar', term: 'ال', phoneticHint: 'Al (phonetic sound)', category: 'phonetic_sound' },
  { id: 'bi-al-sound-en', term: 'Al', phoneticHint: 'ال', category: 'phonetic_sound' },
  // Core Tajweed Rules & Makhraj Terms
  { id: 'bi-ghunnah-ur', term: 'غُنّہ', phoneticHint: 'Ghunnah', category: 'tajweed_rule' },
  { id: 'bi-ghunnah-en', term: 'Ghunnah', phoneticHint: 'غُنّہ', category: 'tajweed_rule' },
  { id: 'bi-qalqalah-ur', term: 'قلقلہ', phoneticHint: 'Qalqalah', category: 'tajweed_rule' },
  { id: 'bi-qalqalah-en', term: 'Qalqalah', phoneticHint: 'قلقلہ', category: 'tajweed_rule' },
  { id: 'bi-idgham-ur', term: 'ادغام', phoneticHint: 'Idgham', category: 'tajweed_rule' },
  { id: 'bi-idgham-en', term: 'Idgham', phoneticHint: 'ادغام', category: 'tajweed_rule' },
  { id: 'bi-ikhfa-ur', term: 'اخفاء', phoneticHint: 'Ikhfa', category: 'tajweed_rule' },
  { id: 'bi-ikhfa-en', term: 'Ikhfa', phoneticHint: 'اخفاء', category: 'tajweed_rule' },
  { id: 'bi-iqlab-ur', term: 'اقلاب', phoneticHint: 'Iqlab', category: 'tajweed_rule' },
  { id: 'bi-iqlab-en', term: 'Iqlab', phoneticHint: 'اقلاب', category: 'tajweed_rule' },
  { id: 'bi-izhar-ur', term: 'اظہار', phoneticHint: 'Izhar', category: 'tajweed_rule' },
  { id: 'bi-izhar-en', term: 'Izhar', phoneticHint: 'اظہار', category: 'tajweed_rule' },
  { id: 'bi-madd-ur', term: 'مد', phoneticHint: 'Madd', category: 'tajweed_rule' },
  { id: 'bi-madd-en', term: 'Madd', phoneticHint: 'مد', category: 'tajweed_rule' },
  { id: 'bi-madd-muttasil', term: 'Madd-e-Muttasil', phoneticHint: 'مد متصل', category: 'tajweed_rule' },
  { id: 'bi-madd-munfasil', term: 'Madd-e-Munfasil', phoneticHint: 'مد منفصل', category: 'tajweed_rule' },
  { id: 'bi-tafkheem-ur', term: 'تفخیم', phoneticHint: 'Tafkheem', category: 'tajweed_rule' },
  { id: 'bi-tarqeeq-ur', term: 'ترقیق', phoneticHint: 'Tarqeeq', category: 'tajweed_rule' },
  { id: 'bi-makhraj-ur', term: 'مخرج', phoneticHint: 'Makhraj', category: 'tajweed_rule' },
  { id: 'bi-makhraj-en', term: 'Makhraj', phoneticHint: 'مخرج', category: 'tajweed_rule' },
  { id: 'bi-alhamdu', term: 'الحمد', phoneticHint: 'Al-Hamdu', category: 'quran_phrase' },
];

export function createDefaultTranslationAiTrainingConfig(): TranslationAiTrainingConfig {
  const nowIso = new Date().toISOString();
  return {
    strictArabicAndTajweedLock: true,
    strictContextAwareness: true,
    customSystemDirective:
      'Strictly preserve all Quranic verses, Arabic words, isolated Arabic letters (Alif, Lam, Meem, etc.), Harakaat (Fatha, Kasra, Damma, Sukoon, Shaddah, Tanween), phonetic Arabic sounds (like "Al"), and Tajweed rules (like Hamzat-ul-Wasl, Ghunnah, Qalqalah, Madd, Idgham, Ikhfa) verbatim in Arabic/original Tajweed pronunciation. Translate ONLY the conversational explanation around them according to classroom context.',
    protectedTerms: BUILTIN_TERM_SEEDS.map((item) => ({
      ...item,
      source: 'built_in',
      createdAt: nowIso,
    })),
    trainingRules: [
      {
        id: 'rule-builtin-1',
        title: 'Preserve Arabic Letters, Harakaat & Phonetic Sounds Inside Explanations',
        instruction:
          'When explaining how to read a Quranic word (e.g. Alhamdu has Hamzat-ul-Wasl, we give it Fatha, Lam has Sukoon so it becomes Al; or Damma on Lam), NEVER translate the Arabic letters, diacritics, phonetic sounds, or Tajweed terms. Only translate the surrounding Urdu/English/French/Turkish explanation.',
        protectedExamples: ['الحمد', 'ہمزۃ الوصل', 'فتحہ', 'لام', 'سکون', 'ال', 'ضمہ'],
        translateExamples: [
          'کے شروع میں ہمارے پاس یہاں',
          'ہم اس کو ... کا سائن دیں گے',
          'کے اوپر',
          'ہو جاتا ہے',
        ],
        inputMode: 'text',
        active: true,
        createdAt: nowIso,
      },
    ],
    trainingExamples: [
      {
        id: 'ex-builtin-alhamdu',
        sampleSentence:
          'الحمد کے شروع میں ہمارے پاس یہاں ہمزۃ الوصل ہے، ہم اس کو فتحہ کا سائن دیں گے، لام کے پاس سکون ہے تو یہ ال ہو جاتا ہے',
        sourceLanguage: 'ur',
        targetLanguage: 'en',
        protectedTokens: ['الحمد', 'ہمزۃ الوصل', 'فتحہ', 'لام', 'سکون', 'ال'],
        expectedSegments: [
          { kind: 'PROTECTED_ARABIC_TAJWEED', originalText: 'الحمد', translatedText: 'الحمد' },
          { kind: 'EXPLANATION_TEXT', originalText: 'کے شروع میں ہمارے پاس یہاں', translatedText: 'at the beginning here we have' },
          { kind: 'PROTECTED_ARABIC_TAJWEED', originalText: 'ہمزۃ الوصل', translatedText: 'ہمزۃ الوصل' },
          { kind: 'EXPLANATION_TEXT', originalText: 'ہے، ہم اس کو', translatedText: ', we will give it the sign of' },
          { kind: 'PROTECTED_ARABIC_TAJWEED', originalText: 'فتحہ', translatedText: 'فتحہ' },
          { kind: 'EXPLANATION_TEXT', originalText: 'کا سائن دیں گے،', translatedText: ', and' },
          { kind: 'PROTECTED_ARABIC_TAJWEED', originalText: 'لام', translatedText: 'لام' },
          { kind: 'EXPLANATION_TEXT', originalText: 'کے پاس', translatedText: 'has' },
          { kind: 'PROTECTED_ARABIC_TAJWEED', originalText: 'سکون', translatedText: 'سکون' },
          { kind: 'EXPLANATION_TEXT', originalText: 'ہے تو یہ', translatedText: 'so this becomes' },
          { kind: 'PROTECTED_ARABIC_TAJWEED', originalText: 'ال', translatedText: 'ال' },
          { kind: 'EXPLANATION_TEXT', originalText: 'ہو جاتا ہے', translatedText: '.' },
        ],
        note: 'Preserve Alhamdu, Hamzat-ul-Wasl, Fatha, Lam, Sukoon, and Al verbatim.',
        inputMode: 'text',
        createdAt: nowIso,
      },
      {
        id: 'ex-builtin-lam-damma',
        sampleSentence: 'لام کے اوپر ضمہ',
        sourceLanguage: 'ur',
        targetLanguage: 'en',
        protectedTokens: ['لام', 'ضمہ'],
        expectedSegments: [
          { kind: 'PROTECTED_ARABIC_TAJWEED', originalText: 'لام', translatedText: 'لام' },
          { kind: 'EXPLANATION_TEXT', originalText: 'کے اوپر', translatedText: 'on top of' },
          { kind: 'PROTECTED_ARABIC_TAJWEED', originalText: 'ضمہ', translatedText: 'ضمہ' },
        ],
        note: 'Keep Lam and Damma untouched; translate only "کے اوپر".',
        inputMode: 'text',
        createdAt: nowIso,
      },
    ],
    updatedAt: nowIso,
  };
}
