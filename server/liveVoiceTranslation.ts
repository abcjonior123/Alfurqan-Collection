import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  createDefaultTranslationAiTrainingConfig,
  getTranslationLanguageByCode,
  type ProtectedTermCategory,
  type SegmentClassificationKind,
  type TeacherVoiceBlueprintRecord,
  type TranslationAiTrainingConfig,
  type TranslationDirection,
  type TranslationSegment,
  type TranslationStaffTelemetryPacket,
  type TranslationStudentPacket,
} from '../src/data/translationLanguages.ts';

const GEMINI_LIVE_TRANSLATION_MODEL = 'gemini-4-hydrogen';
const GEMINI_VOICE_CLONE_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

const PROTECTED_TAJWEED_KEYWORDS_REGEX =
  /\b(tajweed|tajwid|makhraj|makharij|ghunnah|ghunna|qalqalah|qalqala|idgham|ikhfa|iqlab|izhar|madd|madd-e-muttasil|madd-e-munfasil|madd-e-lazim|tafkheem|tarqeeq|harakaat|harakat|fatha|kasra|damma|sukun|sukoon|jazm|shaddah|tashdeed|tanween|huroof|muqatta|tilawat|qiraat|surah|ayah|ayat|bismillah|alif|lam|meem|noon|hamza|hamzat-ul-wasl|hamzatul wasl|alhamdu|zabar|zer|pesh)\b/i;

const ARABIC_SCRIPT_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670]/;
const URDU_SPECIFIC_LETTERS_REGEX = /[ٹڈڑںےہھکگپچژ]/;
const URDU_CONVERSATIONAL_WORDS_REGEX =
  /(^|\s)(میں|ہے|ہیں|ہوں|تھا|تھی|تھے|کا|کی|کے|کو|پر|سے|اور|یا|تو|یہ|وہ|اس|ان|ہم|آپ|تم|شروع|پاس|اوپر|نیچے|ہوتا|ہوتی|ہوتے|جاتا|جاتی|جاتے|دیں|دے|دیا|گا|گی|گے|والا|والی|والے|نہیں|اب|یہاں|وہاں|ہمارے|سائن|پڑھیں|دیکھیں|سمجھ|بات|بول|رہا|رہی|رہے|کر|کریں|کرتے|اسکو|جب|اگر|کیسے|بتائیں)(\s|$|[،۔؟!])/;

function normalizeToken(value: string): string {
  return String(value || '')
    .replace(/[،۔؟!.,:;'"()[\]{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function selectTtsVoiceName(
  bp?: TeacherVoiceBlueprintRecord | null
): string {
  if (!bp) return 'Charon';
  if (bp.preferredTtsVoiceName) return bp.preferredTtsVoiceName;
  if (bp.voiceGenderHint === 'female' || bp.fundamentalHz >= 180) {
    return bp.fundamentalHz >= 215 ? 'Aoede' : 'Kore';
  }
  if (bp.fundamentalHz > 0 && bp.fundamentalHz <= 122) {
    return 'Fenrir';
  }
  return 'Charon';
}

export function buildBlueprintStylePrompt(
  bp: TeacherVoiceBlueprintRecord | null | undefined,
  targetLanguageCode: string
): string {
  const langDef = getTranslationLanguageByCode(targetLanguageCode);
  if (!bp) {
    return `${langDef.ttsStyleHint}. Keep any Arabic letters, Harakaat, phonetic sounds, or Tajweed terms in authentic Arabic pronunciation without distortion.`;
  }
  const pitchHint =
    bp.fundamentalHz >= 180
      ? `warm female instructor vocal timbre around ${bp.fundamentalHz}Hz`
      : bp.fundamentalHz <= 122
        ? `deep calm male Qari vocal timbre around ${bp.fundamentalHz}Hz`
        : `balanced warm male Ustad vocal timbre around ${bp.fundamentalHz}Hz`;
  return `Voice clone conditioning: ${pitchHint} (${bp.timbreDescriptor}). ${langDef.ttsStyleHint}. Maintain calm, compassionate Tajweed teacher pacing and articulate any inline Arabic words, Harakaat, or Quranic terms faithfully.`;
}

function isMatchedCustomOrBuiltinTerm(
  cleanOriginal: string,
  trainingConfig?: TranslationAiTrainingConfig
): boolean {
  const norm = normalizeToken(cleanOriginal);
  if (!norm) return false;
  const terms =
    trainingConfig?.protectedTerms ||
    createDefaultTranslationAiTrainingConfig().protectedTerms;
  for (const entry of terms) {
    const tNorm = normalizeToken(entry.term);
    if (!tNorm) continue;
    if (norm === tNorm) return true;
    // Also match 2-word phonetic combinations of protected terms (e.g. "لام سکون" or "Al sound")
    if (entry.phoneticHint && normalizeToken(entry.phoneticHint) === norm) {
      return true;
    }
  }
  // Check if short <= 2 words and every word is in the protected term dictionary
  const words = norm.split(/\s+/).filter(Boolean);
  if (words.length >= 1 && words.length <= 2) {
    const termSet = new Set<string>();
    for (const entry of terms) {
      const tNorm = normalizeToken(entry.term);
      if (tNorm) termSet.add(tNorm);
      if (entry.phoneticHint) {
        const pNorm = normalizeToken(entry.phoneticHint);
        if (pNorm) termSet.add(pNorm);
      }
    }
    if (words.every((w) => termSet.has(w))) {
      return true;
    }
  }
  return false;
}

/**
 * Context-aware deterministic safety net:
 * 1. Never lets known Arabic letters, Harakaat, phonetic sounds, Tajweed rules, or Quranic verses
 *    get translated, even if spoken inside an Urdu/English/French/Turkish sentence.
 * 2. Distinguishes Urdu-script conversational explanations (which use Arabic Unicode block \u0600-\u06FF)
 *    from Quranic Arabic so Urdu teacher explanations ARE properly translated!
 */
export function sanitizeProtectedSegment(
  kind: SegmentClassificationKind,
  originalText: string,
  candidateTranslation: string,
  trainingConfig?: TranslationAiTrainingConfig
): { kind: SegmentClassificationKind; translatedText: string } {
  const cleanOriginal = String(originalText || '').trim();
  const cleanCandidate = String(candidateTranslation || '').trim();
  if (!cleanOriginal) {
    return { kind: 'EXPLANATION_TEXT', translatedText: cleanCandidate };
  }

  const strictLock = trainingConfig?.strictArabicAndTajweedLock !== false;
  const wordCount = cleanOriginal.split(/\s+/).filter(Boolean).length;

  const isKnownProtectedTerm = isMatchedCustomOrBuiltinTerm(cleanOriginal, trainingConfig);
  const hasArabicChars = ARABIC_SCRIPT_REGEX.test(cleanOriginal);
  const hasQuranDiacritics = ARABIC_DIACRITICS_REGEX.test(cleanOriginal);
  const hasUrduLetters = URDU_SPECIFIC_LETTERS_REGEX.test(cleanOriginal);
  const hasUrduGrammar = URDU_CONVERSATIONAL_WORDS_REGEX.test(cleanOriginal);
  const latinOnlyChars = cleanOriginal.replace(/[\u0600-\u06FF\s\d.,!?؟،؛:"'()\-]/g, '');

  const isPureNonUrduArabic =
    hasArabicChars &&
    latinOnlyChars.length <= 2 &&
    !hasUrduLetters &&
    !hasUrduGrammar;

  const isShortDiacriticQuranSpan =
    hasQuranDiacritics && !hasUrduGrammar && wordCount <= 10;

  const isShortProtectedEnglishKeyword =
    PROTECTED_TAJWEED_KEYWORDS_REGEX.test(cleanOriginal) && wordCount <= 3;

  // If it's clearly an Urdu conversational explanation phrase (and not an explicit protected term), allow translation
  const looksLikeUrduExplanation =
    (hasUrduGrammar || hasUrduLetters) &&
    !isKnownProtectedTerm &&
    !isShortDiacriticQuranSpan;

  const shouldLockProtected =
    isKnownProtectedTerm ||
    (strictLock && (isPureNonUrduArabic || isShortDiacriticQuranSpan || isShortProtectedEnglishKeyword)) ||
    (kind === 'PROTECTED_ARABIC_TAJWEED' && !looksLikeUrduExplanation);

  if (shouldLockProtected) {
    return {
      kind: 'PROTECTED_ARABIC_TAJWEED',
      translatedText: cleanOriginal,
    };
  }

  return {
    kind: 'EXPLANATION_TEXT',
    translatedText: cleanCandidate || cleanOriginal,
  };
}

export function buildTrainingSystemDirectives(
  trainingConfig?: TranslationAiTrainingConfig
): string {
  const cfg = trainingConfig || createDefaultTranslationAiTrainingConfig();
  const protectedList = cfg.protectedTerms
    .slice(0, 80)
    .map((t) => (t.phoneticHint ? `${t.term} (${t.phoneticHint})` : t.term))
    .join(', ');

  const activeRules = cfg.trainingRules
    .filter((r) => r.active)
    .slice(0, 12)
    .map(
      (r, idx) =>
        `  Rule ${idx + 1} [${r.title}]: ${r.instruction}` +
        (r.protectedExamples.length > 0
          ? ` | NEVER translate: ${r.protectedExamples.join(', ')}`
          : '') +
        (r.translateExamples.length > 0
          ? ` | DO translate explanations like: ${r.translateExamples.join(', ')}`
          : '')
    )
    .join('\n');

  const fewShotBlocks = cfg.trainingExamples
    .slice(0, 8)
    .map((ex, idx) => {
      const segJson = ex.expectedSegments
        .map(
          (s) =>
            `{ kind: "${s.kind}", originalText: "${s.originalText}", note: ${
              s.kind === 'PROTECTED_ARABIC_TAJWEED'
                ? 'KEEP VERBATIM IN ALL LANGUAGES'
                : 'TRANSLATE TO TARGET LANGUAGE'
            } }`
        )
        .join(', ');
      return `  Example ${idx + 1}: "${ex.sampleSentence}" -> Segments: [${segJson}]`;
    })
    .join('\n');

  return `CUSTOM ACADEMY DIRECTIVE:
${cfg.customSystemDirective}

PROTECTED ARABIC / TAJWEED MEMORY BANK (NEVER TRANSLATE THESE TERMS, LETTERS, HARAKAAT, OR SOUNDS):
${protectedList}

${activeRules ? `ADMIN-TRAINED CONTEXT RULES:\n${activeRules}\n` : ''}
${fewShotBlocks ? `FEW-SHOT SEGMENTATION EXAMPLES (SPLIT AT EXACT WORD/PHRASE BOUNDARIES):\n${fewShotBlocks}` : ''}`;
}

export async function synthesizeVoiceClonedAudio(params: {
  ttsAi: GoogleGenAI | null;
  text: string;
  targetLanguageCode: string;
  voiceBlueprint?: TeacherVoiceBlueprintRecord | null;
}): Promise<{ audioBase64: string; audioMimeType: string } | null> {
  const { ttsAi, text, targetLanguageCode, voiceBlueprint } = params;
  const cleanText = text.replace(/\s+/g, ' ').trim();
  if (!ttsAi || !cleanText) return null;

  const voiceName = selectTtsVoiceName(voiceBlueprint);
  const stylePrompt = buildBlueprintStylePrompt(voiceBlueprint, targetLanguageCode);

  try {
    const response = await ttsAi.models.generateContent({
      model: GEMINI_VOICE_CLONE_TTS_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: stylePrompt,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });
    const part = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (part?.data) {
      return {
        audioBase64: part.data,
        audioMimeType: part.mimeType || 'audio/wav',
      };
    }
    return null;
  } catch (err) {
    console.warn(
      `[LiveTranslation] TTS synthesis fallback triggered for ${targetLanguageCode}:`,
      err instanceof Error ? err.message : String(err)
    );
    return null;
  }
}

interface StructuredPipelineResult {
  hasSpeech: boolean;
  detectedSourceLanguage: string;
  sourceTranscript: string;
  segments: Array<{
    kind: SegmentClassificationKind;
    originalText: string;
    translations: Array<{
      languageCode: string;
      text: string;
    }>;
  }>;
}

export async function processLiveSpeechChunk(params: {
  roomCode: string;
  direction?: TranslationDirection;
  speakerName: string;
  speakerRole?: string;
  teacherName?: string;
  sourceLanguageHint?: string;
  audioBase64: string;
  audioMimeType: string;
  targetLanguageCodes: string[];
  voiceBlueprint?: TeacherVoiceBlueprintRecord | null;
  trainingConfig?: TranslationAiTrainingConfig;
  aiTextClient: GoogleGenAI | null;
  ttsAi: GoogleGenAI | null;
}): Promise<{
  hasSpeech: boolean;
  packetsByLanguage: Record<string, TranslationStudentPacket>;
  staffTelemetry?: TranslationStaffTelemetryPacket;
}> {
  const startedAt = Date.now();
  const direction: TranslationDirection = params.direction || 'teacher_to_student';
  const uniqueTargetLangs = Array.from(
    new Set(
      params.targetLanguageCodes
        .map((c) => c.trim().toLowerCase())
        .filter((c) => c && c !== 'original')
    )
  );

  if (uniqueTargetLangs.length === 0 || !params.aiTextClient) {
    return { hasSpeech: false, packetsByLanguage: {} };
  }

  const languageDescriptions = uniqueTargetLangs
    .map((code) => {
      const def = getTranslationLanguageByCode(code);
      return `${code} (${def.label})`;
    })
    .join(', ');

  const cleanMime = (params.audioMimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
  const trainingDirectives = buildTrainingSystemDirectives(params.trainingConfig);
  const sourceHintDesc =
    params.sourceLanguageHint && params.sourceLanguageHint !== 'auto'
      ? `Expected spoken language hint: ${getTranslationLanguageByCode(params.sourceLanguageHint).label} (${params.sourceLanguageHint}).`
      : 'Auto-detect spoken conversational language (Urdu, English, French, Turkish, Spanish, etc.).';

  const roleContext =
    direction === 'student_to_teacher'
      ? `The speaker is a STUDENT (${params.speakerName}) speaking in a 1-on-1 Quran & Tajweed class. Translate the student's conversational questions/responses into the teacher's listening language (${languageDescriptions}), while STILL keeping any Quranic verses, Arabic words, Harakaat, phonetic sounds, or Tajweed terms the student recites or mentions verbatim as PROTECTED_ARABIC_TAJWEED.`
      : `The speaker is the TEACHER (${params.speakerName}). Translate the teacher's spoken Urdu/English/etc. explanations into the student's requested target language(s): ${languageDescriptions}, while strictly preserving all Quranic recitation, Arabic words, Arabic letters, Harakaat, phonetic sounds, and Tajweed rules verbatim.`;

  const systemInstruction = `You are a highly intelligent, context-aware real-time Quran & Tajweed 1-on-1 classroom speech analyzer and translator.
${roleContext}
${sourceHintDesc}

CRITICAL SEGMENTATION & DOMAIN RULES (NON-NEGOTIABLE):
1. Transcribe the spoken audio verbatim into "sourceTranscript" (preserve Urdu in Urdu script if Urdu is spoken, French if French, English if English, Arabic for Quran/Tajweed terms). If there is no intelligible human speech (only silence or clicks), set "hasSpeech": false and return empty segments.
2. Split mixed utterances at EXACT word/phrase boundaries in spoken order! NEVER merge a protected Arabic/Tajweed token together with surrounding Urdu/English/French explanation words in the same segment.
   - Example: "لام کے اوپر ضمہ" MUST be split into 3 segments:
     [1] PROTECTED_ARABIC_TAJWEED: "لام" (keep verbatim "لام")
     [2] EXPLANATION_TEXT: "کے اوپر" (translate to e.g. "above" / "on top of" / "au-dessus de")
     [3] PROTECTED_ARABIC_TAJWEED: "ضمہ" (keep verbatim "ضمہ")
3. Classify EVERY segment strictly as:
   - "PROTECTED_ARABIC_TAJWEED": Quranic verses/ayahs, Arabic words being demonstrated (e.g., الحمد), isolated Arabic letters (الف، لام، میم / Alif, Lam, Meem), Harakaat (فتحہ، کسرہ، ضمہ، سکون، جزم، شدت، تنوین / Fatha, Kasra, Damma, Sukoon), phonetic sound demos (ال / Al), and Tajweed terms (ہمزۃ الوصل / Hamzat-ul-Wasl, Ghunnah, Qalqalah, Madd, Idgham, Ikhfa, Iqlab, Izhar, Tafkheem, Tarqeeq, Makhraj). Put the EXACT original text verbatim in every translation entry!
   - "EXPLANATION_TEXT": The speaker's conversational explanation, grammar connectors, questions, feedback, or classroom guidance (in Urdu, English, French, Turkish, etc.). Translate ONLY these spans accurately and contextually into: ${languageDescriptions}.

${trainingDirectives}`;

  let parsed: StructuredPipelineResult | null = null;
  try {
    const response = await params.aiTextClient.models.generateContent({
      model: GEMINI_LIVE_TRANSLATION_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: params.audioBase64,
              },
            },
            {
              text: systemInstruction,
            },
          ],
        },
      ],
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hasSpeech: { type: Type.BOOLEAN },
            detectedSourceLanguage: { type: Type.STRING },
            sourceTranscript: { type: Type.STRING },
            segments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  kind: {
                    type: Type.STRING,
                    enum: ['EXPLANATION_TEXT', 'PROTECTED_ARABIC_TAJWEED'],
                  },
                  originalText: { type: Type.STRING },
                  translations: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        languageCode: { type: Type.STRING },
                        text: { type: Type.STRING },
                      },
                      required: ['languageCode', 'text'],
                    },
                  },
                },
                required: ['kind', 'originalText', 'translations'],
              },
            },
          },
          required: ['hasSpeech', 'detectedSourceLanguage', 'sourceTranscript', 'segments'],
        },
      },
    });

    const rawText = response.text?.trim() || '';
    if (rawText) {
      parsed = JSON.parse(rawText) as StructuredPipelineResult;
    }
  } catch (err) {
    console.warn(
      '[LiveTranslation] Multimodal transcription/translation error:',
      err instanceof Error ? err.message : String(err)
    );
    return { hasSpeech: false, packetsByLanguage: {} };
  }

  if (!parsed || !parsed.hasSpeech || !parsed.sourceTranscript?.trim()) {
    return { hasSpeech: false, packetsByLanguage: {} };
  }

  const rawSegments = Array.isArray(parsed.segments) ? parsed.segments : [];
  if (rawSegments.length === 0) {
    return { hasSpeech: false, packetsByLanguage: {} };
  }

  const packetId = `txp-${crypto.randomBytes(4).toString('hex')}`;
  const createdAt = new Date().toISOString();
  const packetsByLanguage: Record<string, TranslationStudentPacket> = {};
  const telemetrySegments: TranslationStaffTelemetryPacket['segmentsSummary'] = rawSegments.map(
    (seg) => {
      const translationsRecord: Record<string, string> = {};
      let resolvedKind: SegmentClassificationKind =
        seg.kind === 'PROTECTED_ARABIC_TAJWEED'
          ? 'PROTECTED_ARABIC_TAJWEED'
          : 'EXPLANATION_TEXT';

      for (const code of uniqueTargetLangs) {
        const found = (seg.translations || []).find(
          (t) => t.languageCode?.trim().toLowerCase() === code
        );
        const safe = sanitizeProtectedSegment(
          resolvedKind,
          seg.originalText,
          found?.text || seg.originalText,
          params.trainingConfig
        );
        resolvedKind = safe.kind;
        translationsRecord[code] = safe.translatedText;
      }
      return {
        kind: resolvedKind,
        originalText: seg.originalText,
        translations: translationsRecord,
      };
    }
  );

  const effectiveBlueprint =
    direction === 'teacher_to_student' ? params.voiceBlueprint : null;
  const teacherDisplay = params.teacherName || params.speakerName;

  // Synthesize TTS in parallel per active target language (only when EXPLANATION_TEXT exists!)
  await Promise.all(
    uniqueTargetLangs.map(async (langCode) => {
      const langDef = getTranslationLanguageByCode(langCode);
      const langSegments: TranslationSegment[] = telemetrySegments.map((s) => ({
        kind: s.kind,
        originalText: s.originalText,
        translatedText: s.translations[langCode] || s.originalText,
        languageCode: langCode,
        preserveOriginalAudio: s.kind === 'PROTECTED_ARABIC_TAJWEED',
      }));

      const containsProtectedArabic = langSegments.some(
        (s) => s.kind === 'PROTECTED_ARABIC_TAJWEED'
      );
      const explanationSpans = langSegments.filter(
        (s) => s.kind === 'EXPLANATION_TEXT'
      );

      // Pure Quranic recitation / Makhraj drills preserve live WebRTC voice untouched!
      if (explanationSpans.length === 0) {
        packetsByLanguage[langCode] = {
          packetId,
          roomCode: params.roomCode,
          direction,
          targetLanguageCode: langCode,
          targetLanguageLabel: langDef.label,
          teacherName: teacherDisplay,
          speakerName: params.speakerName,
          speakerRole: params.speakerRole,
          sourceTranscript: parsed!.sourceTranscript,
          segments: langSegments,
          fallbackToOriginalAudio: true,
          containsProtectedArabic: true,
          latencyMs: Date.now() - startedAt,
          usedVoiceBlueprint: Boolean(effectiveBlueprint?.consentAccepted),
          createdAt,
        };
        return;
      }

      const combinedSpeechPrompt = langSegments
        .map((s) => s.translatedText)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      const synth = await synthesizeVoiceClonedAudio({
        ttsAi: params.ttsAi,
        text: combinedSpeechPrompt,
        targetLanguageCode: langCode,
        voiceBlueprint: effectiveBlueprint,
      });

      packetsByLanguage[langCode] = {
        packetId,
        roomCode: params.roomCode,
        direction,
        targetLanguageCode: langCode,
        targetLanguageLabel: langDef.label,
        teacherName: teacherDisplay,
        speakerName: params.speakerName,
        speakerRole: params.speakerRole,
        sourceTranscript: parsed!.sourceTranscript,
        segments: langSegments,
        audioBase64: synth?.audioBase64,
        audioMimeType: synth?.audioMimeType,
        fallbackToOriginalAudio: !synth?.audioBase64,
        containsProtectedArabic,
        latencyMs: Date.now() - startedAt,
        usedVoiceBlueprint: Boolean(effectiveBlueprint?.consentAccepted),
        createdAt,
      };
    })
  );

  const staffTelemetry: TranslationStaffTelemetryPacket = {
    packetId,
    roomCode: params.roomCode,
    direction,
    teacherName: teacherDisplay,
    speakerName: params.speakerName,
    speakerRole: params.speakerRole,
    sourceTranscript: parsed.sourceTranscript,
    segmentsSummary: telemetrySegments,
    targetLanguagesServed: uniqueTargetLangs,
    latencyMs: Date.now() - startedAt,
    usedVoiceBlueprint: Boolean(effectiveBlueprint?.consentAccepted),
    createdAt,
  };

  return {
    hasSpeech: true,
    packetsByLanguage,
    staffTelemetry,
  };
}

// Backward-compatible wrapper
export async function processTeacherAudioChunk(params: {
  roomCode: string;
  teacherName: string;
  audioBase64: string;
  audioMimeType: string;
  targetLanguageCodes: string[];
  sourceLanguageHint?: string;
  voiceBlueprint?: TeacherVoiceBlueprintRecord | null;
  trainingConfig?: TranslationAiTrainingConfig;
  aiTextClient: GoogleGenAI | null;
  ttsAi: GoogleGenAI | null;
}) {
  return processLiveSpeechChunk({
    roomCode: params.roomCode,
    direction: 'teacher_to_student',
    speakerName: params.teacherName,
    speakerRole: 'teacher',
    teacherName: params.teacherName,
    sourceLanguageHint: params.sourceLanguageHint,
    audioBase64: params.audioBase64,
    audioMimeType: params.audioMimeType,
    targetLanguageCodes: params.targetLanguageCodes,
    voiceBlueprint: params.voiceBlueprint,
    trainingConfig: params.trainingConfig,
    aiTextClient: params.aiTextClient,
    ttsAi: params.ttsAi,
  });
}

export interface VoiceTrainingExtractionResult {
  ok: boolean;
  transcript: string;
  ruleTitle: string;
  ruleInstruction: string;
  protectedTerms: Array<{
    term: string;
    phoneticHint?: string;
    category: ProtectedTermCategory;
    note?: string;
  }>;
  protectedExamples: string[];
  translateExamples: string[];
  sampleExample?: {
    sampleSentence: string;
    protectedTokens: string[];
    expectedSegments: Array<{
      kind: SegmentClassificationKind;
      originalText: string;
      translatedText?: string;
    }>;
  };
  error?: string;
}

export async function trainAiWithVoiceOrText(params: {
  audioBase64?: string;
  audioMimeType?: string;
  instructionText?: string;
  aiTextClient: GoogleGenAI | null;
}): Promise<VoiceTrainingExtractionResult> {
  if (!params.aiTextClient) {
    return {
      ok: false,
      transcript: '',
      ruleTitle: '',
      ruleInstruction: '',
      protectedTerms: [],
      protectedExamples: [],
      translateExamples: [],
      error: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  const hasAudio = Boolean(params.audioBase64 && params.audioBase64.trim());
  const cleanText = String(params.instructionText || '').trim();
  if (!hasAudio && !cleanText) {
    return {
      ok: false,
      transcript: '',
      ruleTitle: '',
      ruleInstruction: '',
      protectedTerms: [],
      protectedExamples: [],
      translateExamples: [],
      error: 'Provide a recorded voice note or written training instruction.',
    };
  }

  const prompt = `You are the AI Training Extractor for Alfurqan Academy's Real-Time Quran & Tajweed Classroom Translator.
An Academy Owner / Admin has provided a training input (via recorded voice and/or text) teaching the translation agent which Arabic words, Quranic verses, Arabic letters, Harakaat, phonetic sounds, and Tajweed terms MUST NEVER be translated, versus which surrounding explanations MUST be translated.
${cleanText ? `\nAdmin Written Note:\n"${cleanText}"\n` : ''}
Extract cleanly in JSON:
1. "transcript": Verbatim transcription of the spoken audio (or the clean written note if text-only).
2. "ruleTitle": Short clear title (4-8 words) summarizing the training rule in English/Urdu.
3. "ruleInstruction": Actionable prompt rule for the live translation agent explaining the context rule clearly.
4. "protectedTerms": Every distinct Arabic word, Quranic phrase, Arabic letter, Harakaat, phonetic sound, or Tajweed term the admin demonstrated or asked NOT to translate (keep the term in Arabic/original form and optionally include romanized phoneticHint and category: one of "letter", "harakaat", "tajweed_rule", "quran_phrase", "phonetic_sound").
5. "protectedExamples": Short list of exact tokens/phrases NOT to translate.
6. "translateExamples": Short list of conversational explanation phrases the admin gave as examples that SHOULD be translated.
7. "sampleSentence": If the admin spoke an example classroom sentence containing both protected terms and explanation text, put it here; otherwise empty string.
8. "expectedSegments": Word/phrase segmentation of sampleSentence marking each span as PROTECTED_ARABIC_TAJWEED or EXPLANATION_TEXT.`;

  const parts: Array<
    | { inlineData: { mimeType: string; data: string } }
    | { text: string }
  > = [];
  if (hasAudio && params.audioBase64) {
    const cleanMime = (params.audioMimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
    parts.push({
      inlineData: {
        mimeType: cleanMime,
        data: params.audioBase64,
      },
    });
  }
  parts.push({ text: prompt });

  try {
    const resp = await params.aiTextClient.models.generateContent({
      model: GEMINI_LIVE_TRANSLATION_MODEL,
      contents: [{ role: 'user', parts }],
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcript: { type: Type.STRING },
            ruleTitle: { type: Type.STRING },
            ruleInstruction: { type: Type.STRING },
            protectedTerms: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  phoneticHint: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: ['letter', 'harakaat', 'tajweed_rule', 'quran_phrase', 'phonetic_sound'],
                  },
                  note: { type: Type.STRING },
                },
                required: ['term', 'category'],
              },
            },
            protectedExamples: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            translateExamples: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            sampleSentence: { type: Type.STRING },
            expectedSegments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  kind: {
                    type: Type.STRING,
                    enum: ['EXPLANATION_TEXT', 'PROTECTED_ARABIC_TAJWEED'],
                  },
                  originalText: { type: Type.STRING },
                  translatedText: { type: Type.STRING },
                },
                required: ['kind', 'originalText'],
              },
            },
          },
          required: [
            'transcript',
            'ruleTitle',
            'ruleInstruction',
            'protectedTerms',
            'protectedExamples',
            'translateExamples',
          ],
        },
      },
    });

    const parsed = JSON.parse(resp.text || '{}') as {
      transcript?: string;
      ruleTitle?: string;
      ruleInstruction?: string;
      protectedTerms?: Array<{
        term: string;
        phoneticHint?: string;
        category: ProtectedTermCategory;
        note?: string;
      }>;
      protectedExamples?: string[];
      translateExamples?: string[];
      sampleSentence?: string;
      expectedSegments?: Array<{
        kind: SegmentClassificationKind;
        originalText: string;
        translatedText?: string;
      }>;
    };

    const sampleSentence = String(parsed.sampleSentence || '').trim();
    const expectedSegments = Array.isArray(parsed.expectedSegments)
      ? parsed.expectedSegments.filter((s) => s.originalText?.trim())
      : [];

    return {
      ok: true,
      transcript: String(parsed.transcript || cleanText).trim(),
      ruleTitle: String(parsed.ruleTitle || 'Custom Tajweed Context Rule').trim(),
      ruleInstruction: String(parsed.ruleInstruction || cleanText).trim(),
      protectedTerms: Array.isArray(parsed.protectedTerms)
        ? parsed.protectedTerms.filter((t) => t.term?.trim())
        : [],
      protectedExamples: Array.isArray(parsed.protectedExamples)
        ? parsed.protectedExamples.filter(Boolean)
        : [],
      translateExamples: Array.isArray(parsed.translateExamples)
        ? parsed.translateExamples.filter(Boolean)
        : [],
      sampleExample:
        sampleSentence && expectedSegments.length > 0
          ? {
              sampleSentence,
              protectedTokens: expectedSegments
                .filter((s) => s.kind === 'PROTECTED_ARABIC_TAJWEED')
                .map((s) => s.originalText),
              expectedSegments,
            }
          : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      transcript: cleanText,
      ruleTitle: '',
      ruleInstruction: '',
      protectedTerms: [],
      protectedExamples: [],
      translateExamples: [],
      error:
        err instanceof Error ? err.message : 'Unable to analyze voice training instruction.',
    };
  }
}

export async function testTrainedTranslation(params: {
  audioBase64?: string;
  audioMimeType?: string;
  sampleText?: string;
  sourceLanguage?: string;
  targetLanguageCode: string;
  trainingConfig?: TranslationAiTrainingConfig;
  voiceBlueprint?: TeacherVoiceBlueprintRecord | null;
  aiTextClient: GoogleGenAI | null;
  ttsAi: GoogleGenAI | null;
}): Promise<{
  ok: boolean;
  sourceTranscript: string;
  detectedSourceLanguage?: string;
  targetLanguageCode: string;
  targetLanguageLabel: string;
  segments: TranslationSegment[];
  audioBase64?: string;
  audioMimeType?: string;
  latencyMs: number;
  error?: string;
}> {
  const startedAt = Date.now();
  const langDef = getTranslationLanguageByCode(params.targetLanguageCode);
  if (!params.aiTextClient) {
    return {
      ok: false,
      sourceTranscript: '',
      targetLanguageCode: langDef.code,
      targetLanguageLabel: langDef.label,
      segments: [],
      latencyMs: Date.now() - startedAt,
      error: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  if (params.audioBase64 && params.audioBase64.trim()) {
    const res = await processLiveSpeechChunk({
      roomCode: 'admin-training-lab',
      direction: 'teacher_to_student',
      speakerName: 'Admin Trainer',
      speakerRole: 'admin',
      sourceLanguageHint: params.sourceLanguage || 'auto',
      audioBase64: params.audioBase64,
      audioMimeType: params.audioMimeType || 'audio/webm',
      targetLanguageCodes: [langDef.code],
      voiceBlueprint: params.voiceBlueprint,
      trainingConfig: params.trainingConfig,
      aiTextClient: params.aiTextClient,
      ttsAi: params.ttsAi,
    });
    const pkt = res.packetsByLanguage[langDef.code];
    if (!res.hasSpeech || !pkt) {
      return {
        ok: false,
        sourceTranscript: '',
        targetLanguageCode: langDef.code,
        targetLanguageLabel: langDef.label,
        segments: [],
        latencyMs: Date.now() - startedAt,
        error: 'No intelligible speech detected in the test audio recording.',
      };
    }
    return {
      ok: true,
      sourceTranscript: pkt.sourceTranscript,
      targetLanguageCode: langDef.code,
      targetLanguageLabel: langDef.label,
      segments: pkt.segments,
      audioBase64: pkt.audioBase64,
      audioMimeType: pkt.audioMimeType,
      latencyMs: Date.now() - startedAt,
    };
  }

  const input =
    params.sampleText?.trim() ||
    'الحمد کے شروع میں ہمارے پاس یہاں ہمزۃ الوصل ہے، ہم اس کو فتحہ کا سائن دیں گے، لام کے پاس سکون ہے تو یہ ال ہو جاتا ہے';

  const directives = buildTrainingSystemDirectives(params.trainingConfig);
  const srcHint =
    params.sourceLanguage && params.sourceLanguage !== 'auto'
      ? `Source language hint: ${getTranslationLanguageByCode(params.sourceLanguage).label}.`
      : 'Auto-detect source conversational language.';

  try {
    const resp = await params.aiTextClient.models.generateContent({
      model: GEMINI_LIVE_TRANSLATION_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Segment and translate this classroom utterance into ${langDef.label} (${langDef.code}).
${srcHint}
Split cleanly at word/phrase boundaries so PROTECTED_ARABIC_TAJWEED tokens (Arabic letters, Harakaat, phonetic sounds, Quranic words, Tajweed rules) are separated from EXPLANATION_TEXT connectors.
NEVER translate PROTECTED_ARABIC_TAJWEED segments—set translatedText equal to originalText!
Translate ONLY EXPLANATION_TEXT spans accurately into ${langDef.label}.

${directives}

Input text: "${input}"`,
            },
          ],
        },
      ],
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedSourceLanguage: { type: Type.STRING },
            segments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  kind: {
                    type: Type.STRING,
                    enum: ['EXPLANATION_TEXT', 'PROTECTED_ARABIC_TAJWEED'],
                  },
                  originalText: { type: Type.STRING },
                  translatedText: { type: Type.STRING },
                },
                required: ['kind', 'originalText', 'translatedText'],
              },
            },
          },
          required: ['segments'],
        },
      },
    });

    const parsed = JSON.parse(resp.text || '{}') as {
      detectedSourceLanguage?: string;
      segments?: Array<{
        kind: SegmentClassificationKind;
        originalText: string;
        translatedText: string;
      }>;
    };

    const segments: TranslationSegment[] = (parsed.segments || []).map((s) => {
      const safe = sanitizeProtectedSegment(
        s.kind,
        s.originalText,
        s.translatedText,
        params.trainingConfig
      );
      return {
        kind: safe.kind,
        originalText: s.originalText,
        translatedText: safe.translatedText,
        languageCode: langDef.code,
        preserveOriginalAudio: safe.kind === 'PROTECTED_ARABIC_TAJWEED',
      };
    });

    const combinedText = segments
      .map((s) => s.translatedText)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    const synth = await synthesizeVoiceClonedAudio({
      ttsAi: params.ttsAi,
      text: combinedText,
      targetLanguageCode: langDef.code,
      voiceBlueprint: params.voiceBlueprint,
    });

    return {
      ok: true,
      sourceTranscript: input,
      detectedSourceLanguage: parsed.detectedSourceLanguage,
      targetLanguageCode: langDef.code,
      targetLanguageLabel: langDef.label,
      segments,
      audioBase64: synth?.audioBase64,
      audioMimeType: synth?.audioMimeType,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    return {
      ok: false,
      sourceTranscript: input,
      targetLanguageCode: langDef.code,
      targetLanguageLabel: langDef.label,
      segments: [],
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : 'Unable to test translation.',
    };
  }
}

export async function testVoiceCloneSample(params: {
  sampleText?: string;
  targetLanguageCode: string;
  trainingConfig?: TranslationAiTrainingConfig;
  voiceBlueprint?: TeacherVoiceBlueprintRecord | null;
  aiTextClient: GoogleGenAI | null;
  ttsAi: GoogleGenAI | null;
}): Promise<{
  ok: boolean;
  targetLanguageCode: string;
  targetLanguageLabel: string;
  segments: TranslationSegment[];
  audioBase64?: string;
  audioMimeType?: string;
  latencyMs: number;
  voicePersonaUsed: string;
  error?: string;
}> {
  const result = await testTrainedTranslation({
    sampleText:
      params.sampleText?.trim() ||
      'Assalamu Alaikum! In Tajweed, when pronouncing Madd-e-Muttasil such as بِمَا أُنزِلَ إِلَيْكَ, stretch the vowel smoothly for 4 to 5 counts.',
    targetLanguageCode: params.targetLanguageCode,
    trainingConfig: params.trainingConfig,
    voiceBlueprint: params.voiceBlueprint,
    aiTextClient: params.aiTextClient,
    ttsAi: params.ttsAi,
  });

  return {
    ok: result.ok,
    targetLanguageCode: result.targetLanguageCode,
    targetLanguageLabel: result.targetLanguageLabel,
    segments: result.segments,
    audioBase64: result.audioBase64,
    audioMimeType: result.audioMimeType,
    latencyMs: result.latencyMs,
    voicePersonaUsed: selectTtsVoiceName(params.voiceBlueprint),
    error: result.error,
  };
}
