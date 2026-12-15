import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { ACADEMY_BRAND_NAME } from '../src/data/catalogData.ts';
import {
  DEFAULT_LIVE_CLASS_TEMPLATES,
  getDataBaseDir,
  readDatabase,
  writeDatabase,
  type AcademyDatabase,
  type LiveClassAiReportRecord,
  type LiveClassArabicTajweedNote,
  type LiveClassPromptTemplate,
  type LiveClassReportRecipientDelivery,
  type LiveClassReportStatus,
  type LiveClassReportTemplateId,
  type LiveClassTranscriptSegment,
  type PortalNotification,
  type PortalRole,
} from './store.ts';
import {
  containsArabicOrUrdu,
  shapeMultilingualLineForPdf,
} from './arabicPdfShaper.ts';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{6,80}$/;
export const MAX_CLASS_AUDIO_CHUNK_BYTES = 12 * 1024 * 1024; // 12 MB per uploaded slice
export const MAX_CLASS_AUDIO_TOTAL_BYTES = 45 * 1024 * 1024; // 45 MB total session audio cap
const ALLOWED_AUDIO_MIME_PREFIXES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
];

const FONT_REGULAR_PATH = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const FONT_BOLD_PATH = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';

export type SendPdfEmailFn = (params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachmentFilename: string;
  attachmentBuffer: Buffer;
}) => Promise<{ sent: boolean; provider?: string }>;

let registeredEmailSender: SendPdfEmailFn | null = null;
const inFlightReportIds = new Set<string>();

export function registerLiveClassReportEmailSender(fn: SendPdfEmailFn): void {
  registeredEmailSender = fn;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function ensureSafeIdentifier(raw: string, label: string): string {
  const cleaned = String(raw || '').trim();
  if (!SAFE_ID_REGEX.test(cleaned)) {
    throw new Error(`Invalid ${label} identifier.`);
  }
  return cleaned;
}

function ensureContainment(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Path traversal check failed.');
  }
  return resolvedTarget;
}

export function getClassAudioRootDir(): string {
  const dir = path.join(getDataBaseDir(), 'class-audio-tmp');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function getClassReportsRootDir(): string {
  const dir = path.join(getDataBaseDir(), 'class-reports');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function resolveAudioSessionDir(sessionId: string): string {
  const safeId = ensureSafeIdentifier(sessionId, 'sessionId');
  const root = getClassAudioRootDir();
  const target = ensureContainment(root, path.join(root, safeId));
  if (!fs.existsSync(target)) {
    fs.mkdirSync(target, { recursive: true });
  }
  return target;
}

export function resolveReportPdfPath(reportId: string): string {
  const safeId = ensureSafeIdentifier(reportId, 'reportId');
  const root = getClassReportsRootDir();
  return ensureContainment(root, path.join(root, `${safeId}.pdf`));
}

export function normalizeAudioMimeType(mimeRaw?: string): string {
  const cleaned = String(mimeRaw || 'audio/webm')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const matched = ALLOWED_AUDIO_MIME_PREFIXES.find((p) => cleaned === p);
  return matched || 'audio/webm';
}

export function isSupportedAudioMimeType(mimeRaw?: string): boolean {
  const cleaned = String(mimeRaw || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  return ALLOWED_AUDIO_MIME_PREFIXES.some((p) => cleaned === p);
}

export function inferTemplateIdFromCourse(courseTitle?: string): LiveClassReportTemplateId {
  const lower = String(courseTitle || '').toLowerCase();
  if (/hifz|memoriz|sabqi|manzil/.test(lower)) return 'hifz';
  if (/nahw|sarf|grammar|classical arabic|ajrumiyyah/.test(lower)) return 'arabic_grammar';
  if (/spoken arabic|conversation|dialogue/.test(lower)) return 'spoken_arabic';
  if (/fiqh|seerah|hadith|islamic|aqeedah|dua/.test(lower)) return 'islamic_studies';
  if (/urdu|bilingual/.test(lower)) return 'urdu_english';
  if (/tajweed|nazra|qaida|qur|tilawat|recit|noorani|madani/.test(lower)) {
    return 'tajweed_nazra';
  }
  return 'general';
}

function appendReportStatus(
  report: LiveClassAiReportRecord,
  status: LiveClassReportStatus,
  note?: string,
  errorMessage?: string
): void {
  const nowIso = new Date().toISOString();
  report.status = status;
  report.updatedAt = nowIso;
  if (errorMessage !== undefined) {
    report.errorMessage = errorMessage;
  } else if (status !== 'Failed') {
    report.errorMessage = undefined;
  }
  report.statusHistory = [
    ...(report.statusHistory || []),
    { status, at: nowIso, ...(note ? { note } : {}) },
  ].slice(-30);
}

function updateReportInDb(
  reportId: string,
  mutator: (report: LiveClassAiReportRecord, db: AcademyDatabase) => void
): LiveClassAiReportRecord | null {
  const db = readDatabase();
  const idx = db.liveClassReports.findIndex((r) => r.id === reportId);
  if (idx < 0) return null;
  const copy = structuredClone(db.liveClassReports[idx]);
  mutator(copy, db);
  db.liveClassReports[idx] = copy;
  writeDatabase(db);
  return copy;
}

export interface StartAiSessionInput {
  roomCode: string;
  title?: string;
  courseTitle?: string;
  templateId?: LiveClassReportTemplateId;
  scheduleId?: string;
  teacherId?: string;
  teacherName?: string;
  studentId?: string;
  studentName?: string;
  participants?: Array<{ name: string; role: string; userId?: string }>;
  createdByUserId?: string;
  createdByRole?: PortalRole | 'admin';
  audioMimeType?: string;
}

export function resolveRoomPeopleContext(
  db: AcademyDatabase,
  roomCode: string,
  fallbackTeacherId?: string,
  fallbackStudentId?: string
): {
  teacherId?: string;
  teacherName: string;
  studentId?: string;
  studentName: string;
  parentIds: string[];
  coordinatorId?: string;
  managerId?: string;
  courseTitle: string;
  title: string;
  scheduleId?: string;
} {
  const customRoom = (db.virtualRooms || []).find((r) => r.roomCode === roomCode);
  const studentByCode = db.portalUsers.find(
    (u) =>
      (u.role === 'student' || (u.role === 'parent' && u.alsoEnrolledAsStudent)) &&
      u.permanentMeetingCode === roomCode
  );
  const teacherByCode = db.portalUsers.find(
    (u) => u.role === 'teacher' && u.personalMeetingCode === roomCode
  );
  const lead = db.leads.find((l) => l.permanentMeetingCode === roomCode);

  const studentId = fallbackStudentId || studentByCode?.id || customRoom?.studentId;
  const student = studentId ? db.portalUsers.find((u) => u.id === studentId) : undefined;

  const teacherId =
    fallbackTeacherId ||
    teacherByCode?.id ||
    customRoom?.teacherId ||
    student?.assignedTeacherId ||
    lead?.assignedTeacherId;
  const teacher = teacherId
    ? db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher')
    : undefined;

  const parentIds = student
    ? db.portalUsers
        .filter((u) => u.role === 'parent' && (u.linkedStudentIds || []).includes(student.id))
        .map((p) => p.id)
    : [];

  const coordinatorId =
    student?.assignedCoordinatorId ||
    teacher?.assignedCoordinatorId ||
    customRoom?.coordinatorId ||
    lead?.assignedCoordinatorId;
  const coordUser = coordinatorId
    ? db.portalUsers.find((u) => u.id === coordinatorId && u.role === 'coordinator')
    : undefined;
  const managerId =
    student?.assignedManagerId ||
    teacher?.assignedManagerId ||
    coordUser?.assignedManagerId;

  const matchingSchedule = studentId
    ? db.schedules.find(
        (s) =>
          s.studentId === studentId &&
          (!teacherId || s.teacherId === teacherId) &&
          s.active !== false
      )
    : undefined;

  const courseTitle =
    matchingSchedule?.courseTitle ||
    student?.courseTitle ||
    lead?.courseTitle ||
    teacher?.specialty ||
    'Live 1-on-1 Quran & Arabic Class';

  const studentName =
    student?.fullName ||
    customRoom?.studentName ||
    lead?.fullName ||
    'Enrolled Student';
  const teacherName =
    teacher?.fullName || customRoom?.teacherName || 'Assigned Teacher';

  const title =
    customRoom?.title ||
    `${studentName} · ${courseTitle}`;

  return {
    teacherId: teacher?.id || teacherId,
    teacherName,
    studentId: student?.id || studentId,
    studentName,
    parentIds,
    coordinatorId,
    managerId,
    courseTitle,
    title,
    scheduleId: matchingSchedule?.id,
  };
}

export function startLiveClassAiSession(
  input: StartAiSessionInput
): LiveClassAiReportRecord {
  const db = readDatabase();
  const roomCode = String(input.roomCode || '').trim().slice(0, 80);
  const nowIso = new Date().toISOString();

  // Reuse active 'Recording' session created for same room in last 3 hours with 0 finalized audio if host refreshes? Better: always start a clean session unless exact open recording exists in last 10s
  const ctx = resolveRoomPeopleContext(
    db,
    roomCode,
    input.teacherId,
    input.studentId
  );

  const sessionId = `ai_${crypto.randomBytes(6).toString('hex')}`;
  const reportId = `rep_${crypto.randomBytes(6).toString('hex')}`;
  resolveAudioSessionDir(sessionId);

  const courseTitle = String(input.courseTitle || ctx.courseTitle || 'Live Quran Class').trim();
  const templateId = input.templateId || inferTemplateIdFromCourse(courseTitle);

  const record: LiveClassAiReportRecord = {
    id: reportId,
    sessionId,
    roomCode,
    title: String(input.title || ctx.title).trim(),
    courseTitle,
    templateId,
    scheduleId: input.scheduleId || ctx.scheduleId,
    startedAt: nowIso,
    durationMinutes: 0,
    createdByUserId: input.createdByUserId,
    createdByRole: input.createdByRole,
    teacherId: ctx.teacherId,
    teacherName: input.teacherName || ctx.teacherName,
    studentId: ctx.studentId,
    studentName: input.studentName || ctx.studentName,
    parentIds: ctx.parentIds,
    coordinatorId: ctx.coordinatorId,
    managerId: ctx.managerId,
    participants: Array.isArray(input.participants) ? input.participants.slice(0, 30) : [],
    status: 'Recording',
    statusHistory: [
      {
        status: 'Recording',
        at: nowIso,
        note: 'Automatic live classroom audio capture started.',
      },
    ],
    retryCount: 0,
    audioChunkCount: 0,
    audioTotalBytes: 0,
    audioMimeType: normalizeAudioMimeType(input.audioMimeType),
    detectedLanguages: [],
    transcriptText: '',
    transcriptSegments: [],
    summary: '',
    topicsCovered: [],
    teacherExplanations: [],
    arabicAndTajweedNotes: [],
    studentParticipationAndCorrections: [],
    homeworkAssigned: [],
    nextSteps: [],
    deliveredRecipients: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.liveClassReports.unshift(record);
  if (db.liveClassReports.length > 500) {
    db.liveClassReports = db.liveClassReports.slice(0, 500);
  }
  writeDatabase(db);
  return record;
}

export function appendLiveClassAudioChunk(params: {
  sessionId: string;
  chunkIndex: number;
  base64Audio: string;
  mimeType?: string;
}): { ok: boolean; totalChunks: number; totalBytes: number; reportId: string } {
  const safeSessionId = ensureSafeIdentifier(params.sessionId, 'sessionId');
  const cleanB64 = String(params.base64Audio || '')
    .replace(/^data:[^;]+;base64,/, '')
    .trim();
  if (!cleanB64) {
    throw new Error('Empty audio chunk payload.');
  }

  const buf = Buffer.from(cleanB64, 'base64');
  if (buf.length === 0) {
    throw new Error('Decoded audio chunk is empty.');
  }
  if (buf.length > MAX_CLASS_AUDIO_CHUNK_BYTES) {
    throw new Error('Audio chunk exceeds 12MB safety limit.');
  }

  const db = readDatabase();
  const idx = db.liveClassReports.findIndex((r) => r.sessionId === safeSessionId);
  if (idx < 0) {
    throw new Error('Recording session not found.');
  }
  const rec = db.liveClassReports[idx];
  if (rec.audioTotalBytes + buf.length > MAX_CLASS_AUDIO_TOTAL_BYTES) {
    throw new Error('Maximum 45MB audio buffer reached for this class session.');
  }

  const sessionDir = resolveAudioSessionDir(safeSessionId);
  const seq = Number.isFinite(params.chunkIndex) && params.chunkIndex >= 0
    ? Math.floor(params.chunkIndex)
    : rec.audioChunkCount;
  const chunkFileName = `chunk-${String(seq).padStart(5, '0')}.bin`;
  const chunkPath = ensureContainment(sessionDir, path.join(sessionDir, chunkFileName));
  fs.writeFileSync(chunkPath, buf);

  // Count distinct chunk files for idempotency
  const files = fs
    .readdirSync(sessionDir)
    .filter((f) => /^chunk-\d+\.bin$/.test(f))
    .sort();
  let totalBytes = 0;
  for (const f of files) {
    const fp = ensureContainment(sessionDir, path.join(sessionDir, f));
    totalBytes += fs.statSync(fp).size;
  }

  rec.audioChunkCount = files.length;
  rec.audioTotalBytes = totalBytes;
  if (params.mimeType && isSupportedAudioMimeType(params.mimeType)) {
    rec.audioMimeType = normalizeAudioMimeType(params.mimeType);
  }
  rec.updatedAt = new Date().toISOString();
  db.liveClassReports[idx] = rec;
  writeDatabase(db);

  return {
    ok: true,
    totalChunks: files.length,
    totalBytes,
    reportId: rec.id,
  };
}

function readCombinedSessionAudio(sessionId: string): Buffer {
  const sessionDir = resolveAudioSessionDir(sessionId);
  const files = fs
    .readdirSync(sessionDir)
    .filter((f) => /^chunk-\d+\.bin$/.test(f))
    .sort();
  if (files.length === 0) {
    return Buffer.alloc(0);
  }
  const buffers = files.map((f) => {
    const fp = ensureContainment(sessionDir, path.join(sessionDir, f));
    return fs.readFileSync(fp);
  });
  return Buffer.concat(buffers);
}

async function withGeminiRetry<T>(
  label: string,
  fn: () => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        /429|500|502|503|504|timeout|ECONNRESET|ETIMEDOUT|fetch failed|overloaded|unavailable/i.test(
          msg
        );
      if (!isTransient || attempt === maxAttempts) {
        throw new Error(`${label} failed: ${msg}`);
      }
      const delayMs = 900 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`${label} failed`);
}

function getPromptTemplateById(
  db: AcademyDatabase,
  templateId: LiveClassReportTemplateId
): LiveClassPromptTemplate {
  const found = (db.liveClassReportTemplates || []).find((t) => t.id === templateId);
  if (found) return found;
  return (
    DEFAULT_LIVE_CLASS_TEMPLATES.find((t) => t.id === templateId) ||
    DEFAULT_LIVE_CLASS_TEMPLATES[DEFAULT_LIVE_CLASS_TEMPLATES.length - 1]
  );
}

async function transcribeLiveClassAudio(params: {
  audioBuffer: Buffer;
  mimeType: string;
  report: LiveClassAiReportRecord;
  template: LiveClassPromptTemplate;
}): Promise<string> {
  const ai = getAiClient();
  const base64Audio = params.audioBuffer.toString('base64');

  const participantList =
    params.report.participants.length > 0
      ? params.report.participants.map((p) => `${p.name} (${p.role})`).join(', ')
      : `Teacher: ${params.report.teacherName}, Student: ${params.report.studentName}`;

  const prompt = [
    `Transcribe this live online Islamic / Quran / Arabic class recording verbatim and accurately.`,
    `Course: ${params.report.courseTitle}. Template: ${params.template.name}.`,
    `Participants: ${participantList}.`,
    `Languages frequently used together in one class: Arabic (Classical/MSA), Quranic Recitation (Tilawat with Tajweed), Urdu, and English.`,
    `CRITICAL TRANSCRIPTION RULES:`,
    `1. Keep Quranic verses and Arabic words in accurate Arabic script (preserve diacritics/harakat where heard). Never romanize Arabic Ayahs if Arabic script applies.`,
    `2. Transcribe Urdu speech in natural Urdu script (or Urdu/English as spoken) without awkwardly translating Urdu into English during transcription.`,
    `3. Label speaker turns cleanly like [Teacher], [Student], [Parent], or [Participant] whenever identifiable.`,
    `4. Distinguish Quranic Recitation/Tilawat turns from spoken explanation turns (e.g. "[Student - Tilawat]: ..." or "[Teacher - Explanation]: ...").`,
    `5. Ignore silence, static clicks, or non-speech microphone noise.`,
  ].join('\n');

  const response = await withGeminiRetry('Gemini audio transcription', async () => {
    return ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: params.mimeType,
                data: base64Audio,
              },
            },
          ],
        },
      ],
    });
  });

  const transcript = String(response.text || '').trim();
  if (!transcript) {
    throw new Error('Transcription returned empty text (no discernible speech detected).');
  }
  return transcript;
}

interface StructuredAnalysisOutput {
  detectedLanguages: string[];
  summary: string;
  topicsCovered: string[];
  teacherExplanations: string[];
  arabicAndTajweedNotes: LiveClassArabicTajweedNote[];
  studentParticipationAndCorrections: string[];
  homeworkAssigned: string[];
  nextSteps: string[];
  transcriptSegments: LiveClassTranscriptSegment[];
}

async function analyzeLiveClassTranscript(params: {
  transcript: string;
  report: LiveClassAiReportRecord;
  template: LiveClassPromptTemplate;
}): Promise<StructuredAnalysisOutput> {
  const ai = getAiClient();

  const systemInstruction = [
    `You are an expert Academic Director, Qari (Tajweed specialist), Arabic linguist (Nahw/Sarf), and bilingual Urdu-English educator at ${ACADEMY_BRAND_NAME}.`,
    `Your task is to transform a raw multilingual live class transcript into a crisp, trustworthy, parent-friendly AND teacher-accurate structured post-class educational report.`,
    `Active Course Template: ${params.template.name}`,
    `Template Focus Instructions: ${params.template.focusInstructions}`,
    `IMPORTANT MULTILINGUAL & DOMAIN RULES:`,
    `- Never force-translate authentic Arabic or Tajweed terminology into awkward literal English. Keep exact terms (e.g., Ghunnah / غنة, Idgham / إدغام, Ikhfa, Makhraj, Madd Muttasil, Qalqalah, Ism/Fi'l, Sabaq/Sabqi/Manzil) alongside clear English/Urdu explanation.`,
    `- Omit trivial microphone-check small talk ("Can you hear me?", "One second") and focus purely on educational content, recitations reviewed, corrections made, and homework.`,
    `- Be honest and grounded strictly in the provided transcript. Do NOT invent Surahs, rules, or homework that were not discussed.`,
  ].join('\n');

  const userPrompt = [
    `CLASS METADATA:`,
    `- Class Title: ${params.report.title}`,
    `- Course / Subject: ${params.report.courseTitle}`,
    `- Teacher: ${params.report.teacherName}`,
    `- Student: ${params.report.studentName}`,
    `- Duration: ${params.report.durationMinutes} minute(s)`,
    ``,
    `RAW MULTILINGUAL TRANSCRIPT:`,
    params.transcript.slice(0, 48000),
  ].join('\n');

  const response = await withGeminiRetry('Gemini lesson analysis', async () => {
    return ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedLanguages: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Languages/modes detected, e.g. Arabic, Quranic Tilawat, Urdu, English.',
            },
            summary: {
              type: Type.STRING,
              description: 'Clear 2-4 sentence executive summary of what was taught, recited, and achieved in the session.',
            },
            topicsCovered: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Bullet list of main topics, Surahs, lessons, or rules covered.',
            },
            teacherExplanations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Key rules, concepts, or points taught by the teacher.',
            },
            arabicAndTajweedNotes: {
              type: Type.ARRAY,
              description: 'Authentic Arabic terms, Ayah highlights, or Tajweed rules discussed with concise explanation.',
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  category: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  context: { type: Type.STRING },
                },
                required: ['term', 'category', 'explanation'],
              },
            },
            studentParticipationAndCorrections: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Student engagement, recitation accuracy, mistakes pointed out, and teacher corrections.',
            },
            homeworkAssigned: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Specific homework, daily Sabaq/Sabqi repetition, or exercises assigned.',
            },
            nextSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Actionable recommendations before the next class for student and parents.',
            },
            transcriptSegments: {
              type: Type.ARRAY,
              description: 'Cleaned speaker-labeled transcript segments (up to 40 key turns).',
              items: {
                type: Type.OBJECT,
                properties: {
                  speaker: { type: Type.STRING },
                  language: {
                    type: Type.STRING,
                    enum: ['Arabic', 'Tajweed/Tilawat', 'Urdu', 'English', 'Mixed'],
                  },
                  text: { type: Type.STRING },
                },
                required: ['speaker', 'language', 'text'],
              },
            },
          },
          required: [
            'detectedLanguages',
            'summary',
            'topicsCovered',
            'teacherExplanations',
            'arabicAndTajweedNotes',
            'studentParticipationAndCorrections',
            'homeworkAssigned',
            'nextSteps',
            'transcriptSegments',
          ],
        },
      },
    });
  });

  const rawJson = String(response.text || '').trim();
  if (!rawJson) {
    throw new Error('Lesson analysis returned empty output.');
  }
  const parsed = JSON.parse(rawJson) as Partial<StructuredAnalysisOutput>;
  return {
    detectedLanguages: Array.isArray(parsed.detectedLanguages)
      ? parsed.detectedLanguages.filter((x): x is string => typeof x === 'string' && Boolean(x.trim()))
      : ['English'],
    summary: String(parsed.summary || '').trim(),
    topicsCovered: Array.isArray(parsed.topicsCovered)
      ? parsed.topicsCovered.filter((x): x is string => typeof x === 'string' && Boolean(x.trim()))
      : [],
    teacherExplanations: Array.isArray(parsed.teacherExplanations)
      ? parsed.teacherExplanations.filter((x): x is string => typeof x === 'string' && Boolean(x.trim()))
      : [],
    arabicAndTajweedNotes: Array.isArray(parsed.arabicAndTajweedNotes)
      ? parsed.arabicAndTajweedNotes
          .filter((n) => n && typeof n.term === 'string' && typeof n.explanation === 'string')
          .map((n) => ({
            term: String(n.term).trim(),
            category: String(n.category || 'Tajweed / Arabic').trim(),
            explanation: String(n.explanation).trim(),
            context: n.context ? String(n.context).trim() : undefined,
          }))
      : [],
    studentParticipationAndCorrections: Array.isArray(parsed.studentParticipationAndCorrections)
      ? parsed.studentParticipationAndCorrections.filter(
          (x): x is string => typeof x === 'string' && Boolean(x.trim())
        )
      : [],
    homeworkAssigned: Array.isArray(parsed.homeworkAssigned)
      ? parsed.homeworkAssigned.filter((x): x is string => typeof x === 'string' && Boolean(x.trim()))
      : [],
    nextSteps: Array.isArray(parsed.nextSteps)
      ? parsed.nextSteps.filter((x): x is string => typeof x === 'string' && Boolean(x.trim()))
      : [],
    transcriptSegments: Array.isArray(parsed.transcriptSegments)
      ? parsed.transcriptSegments
          .filter((s) => s && typeof s.text === 'string' && s.text.trim())
          .slice(0, 60)
          .map((s) => ({
            speaker: String(s.speaker || 'Participant').trim(),
            language:
              s.language === 'Arabic' ||
              s.language === 'Tajweed/Tilawat' ||
              s.language === 'Urdu' ||
              s.language === 'English' ||
              s.language === 'Mixed'
                ? s.language
                : 'Mixed',
            text: String(s.text).trim(),
          }))
      : [],
  };
}

function pdfText(text: string): string {
  return shapeMultilingualLineForPdf(String(text || '').trim());
}

export async function generateLiveClassReportPdfBuffer(
  report: LiveClassAiReportRecord
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 42,
      bufferPages: true,
      info: {
        Title: `${ACADEMY_BRAND_NAME} - Live Class Report (${report.studentName})`,
        Author: `${ACADEMY_BRAND_NAME} Workplace AI Agent`,
        Subject: report.courseTitle,
      },
    });

    const hasDejaVuRegular = fs.existsSync(FONT_REGULAR_PATH);
    const hasDejaVuBold = fs.existsSync(FONT_BOLD_PATH);
    if (hasDejaVuRegular) {
      doc.registerFont('AfqSans', FONT_REGULAR_PATH);
    }
    if (hasDejaVuBold) {
      doc.registerFont('AfqBold', FONT_BOLD_PATH);
    }

    const fontRegular = hasDejaVuRegular ? 'AfqSans' : 'Helvetica';
    const fontBold = hasDejaVuBold ? 'AfqBold' : 'Helvetica-Bold';

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('error', (err) => reject(err));
    doc.on('end', () => resolve(Buffer.concat(chunks)));

    const pageW = doc.page.width;
    const margin = 42;
    const contentW = pageW - margin * 2;

    const ensureSpace = (neededHeight: number) => {
      if (doc.y + neededHeight > doc.page.height - 56) {
        doc.addPage();
      }
    };

    // 1. Branded Emerald & Gold Top Banner
    doc.rect(0, 0, pageW, 108).fill('#0B3B2E');
    doc.rect(0, 104, pageW, 4).fill('#C28E2B');

    doc.font(fontBold).fontSize(9).fillColor('#F5D68E').text(
      'ALFURQAN WORKPLACE · AUTOMATED LIVE CLASS REPORT',
      margin,
      24
    );
    doc.font(fontBold).fontSize(18).fillColor('#FFFFFF').text(
      pdfText(report.title || report.courseTitle),
      margin,
      40,
      { width: contentW - 130 }
    );
    doc.font(fontRegular).fontSize(10).fillColor('#CFE0DA').text(
      pdfText(`${ACADEMY_BRAND_NAME} · Course: ${report.courseTitle}`),
      margin,
      68,
      { width: contentW - 130 }
    );

    // Top-right badge
    doc.roundedRect(pageW - margin - 122, 26, 122, 46, 8).fill('#124F3E');
    doc.font(fontBold).fontSize(8).fillColor('#F5D68E').text('REPORT ID', pageW - margin - 114, 34, {
      width: 106,
      align: 'right',
    });
    doc.font(fontBold).fontSize(9.5).fillColor('#FFFFFF').text(
      report.id.toUpperCase(),
      pageW - margin - 114,
      48,
      { width: 106, align: 'right' }
    );

    // 2. Session Metadata Strip
    doc.y = 122;
    const metaBoxTop = doc.y;
    doc.roundedRect(margin, metaBoxTop, contentW, 74, 8).fill('#FAF7EF').stroke('#D9CEB0');

    const dateLabel = new Date(report.startedAt).toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const langLabel =
      report.detectedLanguages.length > 0
        ? report.detectedLanguages.join(', ')
        : 'Multilingual (Arabic / Urdu / English)';

    const colW = contentW / 2 - 14;
    doc.font(fontBold).fontSize(8.5).fillColor('#8C6218').text('TEACHER', margin + 12, metaBoxTop + 10);
    doc.font(fontRegular).fontSize(10).fillColor('#0F241E').text(
      pdfText(report.teacherName),
      margin + 12,
      metaBoxTop + 21,
      { width: colW }
    );

    doc.font(fontBold).fontSize(8.5).fillColor('#8C6218').text('STUDENT', margin + 12 + colW + 12, metaBoxTop + 10);
    doc.font(fontRegular).fontSize(10).fillColor('#0F241E').text(
      pdfText(report.studentName),
      margin + 12 + colW + 12,
      metaBoxTop + 21,
      { width: colW }
    );

    doc.font(fontBold).fontSize(8.5).fillColor('#8C6218').text('DATE & DURATION', margin + 12, metaBoxTop + 42);
    doc.font(fontRegular).fontSize(9.5).fillColor('#334E46').text(
      `${dateLabel} · ${Math.max(1, report.durationMinutes)} min`,
      margin + 12,
      metaBoxTop + 53,
      { width: colW }
    );

    doc.font(fontBold).fontSize(8.5).fillColor('#8C6218').text('LANGUAGES / ROOM', margin + 12 + colW + 12, metaBoxTop + 42);
    doc.font(fontRegular).fontSize(9.5).fillColor('#334E46').text(
      pdfText(`${langLabel} · ${report.roomCode}`),
      margin + 12 + colW + 12,
      metaBoxTop + 53,
      { width: colW }
    );

    doc.y = metaBoxTop + 88;

    const drawSectionHeader = (title: string) => {
      ensureSpace(44);
      doc.moveDown(0.35);
      const y = doc.y;
      doc.rect(margin, y + 2, 4, 15).fill('#C28E2B');
      doc.font(fontBold).fontSize(12).fillColor('#0B3B2E').text(title, margin + 11, y);
      doc.y = y + 22;
    };

    const drawBulletList = (items: string[], emptyMsg: string) => {
      if (!items || items.length === 0) {
        doc.font(fontRegular).fontSize(9.5).fillColor('#64748B').text(emptyMsg, margin + 6, doc.y, {
          width: contentW - 12,
        });
        doc.moveDown(0.4);
        return;
      }
      for (const item of items) {
        const shaped = pdfText(item);
        const h = doc.font(fontRegular).fontSize(9.8).heightOfString(`•  ${shaped}`, {
          width: contentW - 14,
        });
        ensureSpace(h + 8);
        const isRtl = containsArabicOrUrdu(item) && !/^[A-Za-z0-9]/.test(item.trim());
        doc.font(fontRegular).fontSize(9.8).fillColor('#1E293B').text(`•  ${shaped}`, margin + 6, doc.y, {
          width: contentW - 14,
          align: isRtl ? 'right' : 'left',
          lineGap: 2,
        });
        doc.moveDown(0.25);
      }
    };

    // 3. Executive Lesson Summary
    drawSectionHeader('Executive Lesson Summary');
    const summaryShaped = pdfText(report.summary || 'No summary generated.');
    const summaryH = doc.font(fontRegular).fontSize(10).heightOfString(summaryShaped, {
      width: contentW - 24,
      lineGap: 3,
    });
    ensureSpace(summaryH + 22);
    const sumY = doc.y;
    doc.roundedRect(margin, sumY, contentW, summaryH + 18, 8).fill('#F4F8F6').stroke('#D3E2DC');
    doc.font(fontRegular).fontSize(10).fillColor('#0F241E').text(summaryShaped, margin + 12, sumY + 9, {
      width: contentW - 24,
      lineGap: 3,
    });
    doc.y = sumY + summaryH + 26;

    // 4. Topics Covered
    drawSectionHeader('Topics Covered');
    drawBulletList(report.topicsCovered, 'No specific lesson topics extracted.');

    // 5. Teacher Explanations & Key Rules Taught
    drawSectionHeader('What Was Taught & Key Takeaways');
    drawBulletList(report.teacherExplanations, 'No specific instructional rules noted.');

    // 6. Arabic, Quranic & Tajweed Terminology Preserved
    if (report.arabicAndTajweedNotes.length > 0) {
      drawSectionHeader('Arabic, Quranic Tilawat & Tajweed Notes');
      for (const note of report.arabicAndTajweedNotes) {
        const termLine = `${pdfText(note.term)}  (${note.category})`;
        const expLine = pdfText(note.explanation);
        const ctxLine = note.context ? pdfText(`Context: ${note.context}`) : '';
        const h1 = doc.font(fontBold).fontSize(10).heightOfString(termLine, { width: contentW - 24 });
        const h2 = doc.font(fontRegular).fontSize(9.5).heightOfString(expLine, { width: contentW - 24 });
        const h3 = ctxLine
          ? doc.font(fontRegular).fontSize(8.8).heightOfString(ctxLine, { width: contentW - 24 })
          : 0;
        const boxH = h1 + h2 + (h3 ? h3 + 4 : 0) + 18;
        ensureSpace(boxH + 8);
        const ny = doc.y;
        doc.roundedRect(margin, ny, contentW, boxH, 7).fill('#FFFDF7').stroke('#E5D5A8');
        doc.font(fontBold).fontSize(10).fillColor('#0B3B2E').text(termLine, margin + 12, ny + 8, {
          width: contentW - 24,
        });
        doc.font(fontRegular).fontSize(9.5).fillColor('#1F2937').text(expLine, margin + 12, doc.y + 2, {
          width: contentW - 24,
          lineGap: 2,
        });
        if (ctxLine) {
          doc.font(fontRegular).fontSize(8.8).fillColor('#6B7280').text(ctxLine, margin + 12, doc.y + 2, {
            width: contentW - 24,
          });
        }
        doc.y = ny + boxH + 7;
      }
    }

    // 7. Student Participation, Recitation Feedback & Corrections
    drawSectionHeader('Student Participation, Corrections & Feedback');
    drawBulletList(
      report.studentParticipationAndCorrections,
      'No specific student corrections recorded.'
    );

    // 8. Assigned Homework & Practice
    drawSectionHeader('Assigned Homework & Practice');
    drawBulletList(report.homeworkAssigned, 'No specific homework assignment detected.');

    // 9. Recommended Next Steps
    if (report.nextSteps.length > 0) {
      drawSectionHeader('Next Steps Before Next Class');
      drawBulletList(report.nextSteps, '');
    }

    // 10. Multilingual Transcript Excerpts (if present)
    if (report.transcriptSegments.length > 0) {
      drawSectionHeader('Session Transcript Highlights');
      for (const seg of report.transcriptSegments.slice(0, 35)) {
        const header = `${seg.speaker} [${seg.language}]`;
        const body = pdfText(seg.text);
        const h =
          doc.font(fontBold).fontSize(8.5).heightOfString(header, { width: contentW - 14 }) +
          doc.font(fontRegular).fontSize(9).heightOfString(body, { width: contentW - 14 }) +
          8;
        ensureSpace(h + 4);
        doc.font(fontBold).fontSize(8.5).fillColor('#8C6218').text(header, margin + 6, doc.y, {
          width: contentW - 14,
        });
        const isRtl = containsArabicOrUrdu(seg.text) && !/^[A-Za-z0-9]/.test(seg.text.trim());
        doc.font(fontRegular).fontSize(9).fillColor('#334155').text(body, margin + 6, doc.y + 1, {
          width: contentW - 14,
          align: isRtl ? 'right' : 'left',
        });
        doc.moveDown(0.3);
      }
    }

    // Footer with page numbers across all buffered pages
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i += 1) {
      doc.switchToPage(range.start + i);
      doc.font(fontRegular).fontSize(8).fillColor('#64748B').text(
        `${ACADEMY_BRAND_NAME} · Alfurqan Workplace Automated Report · Page ${i + 1} of ${range.count}`,
        margin,
        doc.page.height - 32,
        { width: contentW, align: 'center' }
      );
    }

    doc.end();
  });
}

async function deliverLiveClassReportToPortals(
  reportId: string,
  pdfBuffer: Buffer
): Promise<LiveClassAiReportRecord | null> {
  const db = readDatabase();
  const idx = db.liveClassReports.findIndex((r) => r.id === reportId);
  if (idx < 0) return null;

  const report = structuredClone(db.liveClassReports[idx]);
  const nowIso = new Date().toISOString();
  const deliveries: LiveClassReportRecipientDelivery[] = [];
  const notificationsToAdd: PortalNotification[] = [];

  const summaryPreview = report.summary
    ? report.summary.slice(0, 140) + (report.summary.length > 140 ? '…' : '')
    : 'Live class summary & PDF report ready.';

  const pushUniquePortalDelivery = (
    role: 'admin' | PortalRole,
    userId: string | undefined,
    name: string,
    targetTab: string
  ) => {
    const already = deliveries.some((d) => d.role === role && d.userId === userId && d.channel === 'portal');
    if (already) return;
    deliveries.push({
      role,
      userId,
      name,
      channel: 'portal',
      deliveredAt: nowIso,
    });
    notificationsToAdd.push({
      id: `not_${crypto.randomBytes(6).toString('hex')}`,
      recipientRole: role,
      recipientUserId: userId,
      title: `Class AI Report Ready: ${report.studentName} (${report.courseTitle})`,
      message: summaryPreview,
      category: 'homework',
      targetTab,
      readByUserIds: [],
      createdAt: nowIso,
    });
  };

  // 1. Teacher
  if (report.teacherId) {
    const tUser = db.portalUsers.find((u) => u.id === report.teacherId && u.role === 'teacher');
    if (tUser) {
      pushUniquePortalDelivery('teacher', tUser.id, tUser.fullName, 'lessons');
    }
  }

  // 2. Student
  if (report.studentId) {
    const sUser = db.portalUsers.find((u) => u.id === report.studentId);
    if (sUser) {
      pushUniquePortalDelivery(
        sUser.role === 'parent' ? 'parent' : 'student',
        sUser.id,
        sUser.fullName,
        sUser.role === 'parent' ? 'homework' : 'progress'
      );
    }
  }

  // 3. Linked Parents
  const parentSet = new Set<string>(report.parentIds || []);
  if (report.studentId) {
    for (const p of db.portalUsers) {
      if (p.role === 'parent' && p.active && (p.linkedStudentIds || []).includes(report.studentId)) {
        parentSet.add(p.id);
      }
    }
  }
  for (const pid of parentSet) {
    const pUser = db.portalUsers.find((u) => u.id === pid && u.role === 'parent' && u.active);
    if (pUser) {
      pushUniquePortalDelivery('parent', pUser.id, pUser.fullName, 'homework');
    }
  }

  // 4. Coordinators & Managers (scoped if assigned, else active team)
  const coordinators = report.coordinatorId
    ? db.portalUsers.filter((u) => u.id === report.coordinatorId && u.role === 'coordinator' && u.active)
    : db.portalUsers.filter((u) => u.role === 'coordinator' && u.active);
  for (const c of coordinators) {
    pushUniquePortalDelivery('coordinator', c.id, c.fullName, 'reports');
  }

  const managers = report.managerId
    ? db.portalUsers.filter((u) => u.id === report.managerId && u.role === 'manager' && u.active)
    : db.portalUsers.filter((u) => u.role === 'manager' && u.active);
  for (const m of managers) {
    pushUniquePortalDelivery('manager', m.id, m.fullName, 'reports');
  }

  // 5. Admin
  pushUniquePortalDelivery('admin', undefined, 'Academy Administrator', 'reports');

  // Optional Email distribution with PDF attached (best-effort; portal delivery already guaranteed)
  if (registeredEmailSender) {
    const emailTargets: Array<{ role: 'admin' | PortalRole; userId?: string; name: string; email: string }> = [];
    const seenEmails = new Set<string>();
    const addEmailTarget = (
      role: 'admin' | PortalRole,
      userId: string | undefined,
      name: string,
      email?: string
    ) => {
      const clean = String(email || '').trim().toLowerCase();
      if (!clean || !clean.includes('@') || seenEmails.has(clean)) return;
      seenEmails.add(clean);
      emailTargets.push({ role, userId, name, email: clean });
    };

    if (report.teacherId) {
      const t = db.portalUsers.find((u) => u.id === report.teacherId);
      if (t) addEmailTarget('teacher', t.id, t.fullName, t.email);
    }
    if (report.studentId) {
      const s = db.portalUsers.find((u) => u.id === report.studentId);
      if (s) addEmailTarget('student', s.id, s.fullName, s.email);
    }
    for (const pid of parentSet) {
      const p = db.portalUsers.find((u) => u.id === pid);
      if (p) addEmailTarget('parent', p.id, p.fullName, p.email);
    }
    const ownerEmail = process.env.OWNER_EMAIL?.trim();
    if (ownerEmail) {
      addEmailTarget('admin', undefined, 'Academy Admin', ownerEmail);
    }

    const attachmentFilename = report.pdfFileName || `${report.id}.pdf`;
    for (const target of emailTargets) {
      try {
        const res = await registeredEmailSender({
          to: target.email,
          subject: `[Class AI Report] ${report.studentName} · ${report.courseTitle} (${new Date(
            report.startedAt
          ).toLocaleDateString()})`,
          text: [
            `Assalamu Alaikum ${target.name},`,
            '',
            `The automated post-class report PDF for ${report.studentName} (${report.courseTitle}) taught by ${report.teacherName} is attached.`,
            '',
            `Summary: ${report.summary}`,
            report.homeworkAssigned.length > 0
              ? `\nHomework:\n- ${report.homeworkAssigned.join('\n- ')}`
              : '',
          ]
            .filter(Boolean)
            .join('\n'),
          html: `<p>Assalamu Alaikum <strong>${target.name}</strong>,</p>
<p>The automated live class PDF report for <strong>${report.studentName}</strong> (${report.courseTitle}) with <strong>${report.teacherName}</strong> is attached.</p>
<p><strong>Summary:</strong> ${report.summary}</p>
${
  report.homeworkAssigned.length > 0
    ? `<p><strong>Homework Assigned:</strong></p><ul>${report.homeworkAssigned
        .map((h) => `<li>${h}</li>`)
        .join('')}</ul>`
    : ''
}`,
          attachmentFilename,
          attachmentBuffer: pdfBuffer,
        });
        if (res.sent) {
          deliveries.push({
            role: target.role,
            userId: target.userId,
            name: target.name,
            channel: 'email',
            deliveredAt: new Date().toISOString(),
          });
        }
      } catch {
        // Keep portal delivery intact even if SMTP/Resend fails
      }
    }
  }

  db.notifications = [...notificationsToAdd, ...db.notifications].slice(0, 600);
  report.deliveredRecipients = deliveries;
  appendReportStatus(
    report,
    'Sent',
    `Delivered report & PDF to ${deliveries.filter((d) => d.channel === 'portal').length} portal recipient(s).`
  );
  db.liveClassReports[idx] = report;
  writeDatabase(db);
  return report;
}

export async function processLiveClassReportPipeline(reportId: string): Promise<void> {
  if (inFlightReportIds.has(reportId)) return;
  inFlightReportIds.add(reportId);

  try {
    const initialDb = readDatabase();
    const initialReport = initialDb.liveClassReports.find((r) => r.id === reportId);
    if (!initialReport) return;

    const audioBuffer = readCombinedSessionAudio(initialReport.sessionId);
    if (audioBuffer.length < 400) {
      updateReportInDb(reportId, (r) => {
        appendReportStatus(
          r,
          'Failed',
          'Insufficient audio recorded to transcribe.',
          'Captured audio buffer was empty or too short (under 400 bytes). Ensure microphone is unmuted during class and try again.'
        );
      });
      return;
    }

    const template = getPromptTemplateById(initialDb, initialReport.templateId);
    const mimeType = normalizeAudioMimeType(initialReport.audioMimeType);

    // Stage 1: Transcription
    const afterTranscribeStart = updateReportInDb(reportId, (r) => {
      appendReportStatus(r, 'Transcribing', 'Transcribing multilingual audio (Arabic / Tilawat / Urdu / English)...');
    });
    if (!afterTranscribeStart) return;

    const transcript = await transcribeLiveClassAudio({
      audioBuffer,
      mimeType,
      report: afterTranscribeStart,
      template,
    });

    // Stage 2: Domain-aware AI Analysis
    const afterAnalyzeStart = updateReportInDb(reportId, (r) => {
      r.transcriptText = transcript;
      appendReportStatus(r, 'Analyzing', `Analyzing lesson with "${template.name}" template...`);
    });
    if (!afterAnalyzeStart) return;

    const analysis = await analyzeLiveClassTranscript({
      transcript,
      report: afterAnalyzeStart,
      template,
    });

    // Stage 3: PDF Generation
    const afterPdfStart = updateReportInDb(reportId, (r) => {
      r.detectedLanguages = analysis.detectedLanguages;
      r.summary = analysis.summary;
      r.topicsCovered = analysis.topicsCovered;
      r.teacherExplanations = analysis.teacherExplanations;
      r.arabicAndTajweedNotes = analysis.arabicAndTajweedNotes;
      r.studentParticipationAndCorrections = analysis.studentParticipationAndCorrections;
      r.homeworkAssigned = analysis.homeworkAssigned;
      r.nextSteps = analysis.nextSteps;
      r.transcriptSegments = analysis.transcriptSegments;
      appendReportStatus(r, 'Generating PDF', 'Generating formatted bilingual PDF class report...');
    });
    if (!afterPdfStart) return;

    const pdfBuffer = await generateLiveClassReportPdfBuffer(afterPdfStart);
    const pdfPath = resolveReportPdfPath(reportId);
    const tmpPath = `${pdfPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, pdfBuffer);
    fs.renameSync(tmpPath, pdfPath);

    const safeStudentSlug = (afterPdfStart.studentName || 'Student')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 40);
    const dateSlug = afterPdfStart.startedAt.slice(0, 10);
    const pdfFileName = `Alfurqan-Class-Report-${safeStudentSlug}-${dateSlug}.pdf`;

    updateReportInDb(reportId, (r) => {
      r.pdfFileName = pdfFileName;
      r.pdfGeneratedAt = new Date().toISOString();
      appendReportStatus(r, 'PDF Ready', `Generated PDF (${Math.round(pdfBuffer.length / 1024)} KB).`);
    });

    // Stage 4: Automated Multi-Portal Delivery
    await deliverLiveClassReportToPortals(reportId, pdfBuffer);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unexpected agent processing failure.';
    updateReportInDb(reportId, (r) => {
      appendReportStatus(r, 'Failed', 'AI reporting agent encountered an error.', errMsg);
    });
  } finally {
    inFlightReportIds.delete(reportId);
  }
}

export function finalizeLiveClassAiSession(params: {
  sessionId: string;
  durationMinutes?: number;
  participants?: Array<{ name: string; role: string; userId?: string }>;
  templateId?: LiveClassReportTemplateId;
  courseTitle?: string;
}): LiveClassAiReportRecord | null {
  const safeSessionId = ensureSafeIdentifier(params.sessionId, 'sessionId');
  const db = readDatabase();
  const idx = db.liveClassReports.findIndex((r) => r.sessionId === safeSessionId);
  if (idx < 0) return null;

  const rec = structuredClone(db.liveClassReports[idx]);
  // Prevent duplicate finalization if already processing or sent
  if (
    rec.status === 'Transcribing' ||
    rec.status === 'Analyzing' ||
    rec.status === 'Generating PDF' ||
    rec.status === 'PDF Ready' ||
    rec.status === 'Sent'
  ) {
    return rec;
  }

  const nowIso = new Date().toISOString();
  rec.endedAt = nowIso;
  const elapsedMinutes = Math.max(
    1,
    Math.round((Date.parse(nowIso) - Date.parse(rec.startedAt)) / 60000) || 1
  );
  rec.durationMinutes =
    typeof params.durationMinutes === 'number' && params.durationMinutes > 0
      ? Math.round(params.durationMinutes)
      : elapsedMinutes;
  if (Array.isArray(params.participants) && params.participants.length > 0) {
    rec.participants = params.participants.slice(0, 30);
  }
  if (params.templateId) {
    rec.templateId = params.templateId;
  }
  if (params.courseTitle) {
    rec.courseTitle = params.courseTitle;
  }

  appendReportStatus(rec, 'Uploading', 'Meeting ended; queuing AI transcription & PDF agent.');
  db.liveClassReports[idx] = rec;
  writeDatabase(db);

  setTimeout(() => {
    void processLiveClassReportPipeline(rec.id);
  }, 80);

  return rec;
}

export function retryLiveClassReportJob(reportId: string): LiveClassAiReportRecord | null {
  const safeId = ensureSafeIdentifier(reportId, 'reportId');
  const db = readDatabase();
  const idx = db.liveClassReports.findIndex((r) => r.id === safeId);
  if (idx < 0) return null;

  const rec = structuredClone(db.liveClassReports[idx]);
  rec.retryCount = (rec.retryCount || 0) + 1;
  appendReportStatus(
    rec,
    'Uploading',
    `Manual retry #${rec.retryCount} triggered.`
  );
  db.liveClassReports[idx] = rec;
  writeDatabase(db);

  setTimeout(() => {
    void processLiveClassReportPipeline(rec.id);
  }, 50);

  return rec;
}

export function autoFinalizeOpenSessionsForRoom(roomCode: string): number {
  const cleanCode = String(roomCode || '').trim();
  if (!cleanCode) return 0;
  const db = readDatabase();
  const openRecs = db.liveClassReports.filter(
    (r) =>
      r.roomCode === cleanCode &&
      r.status === 'Recording' &&
      r.audioChunkCount > 0
  );
  for (const r of openRecs) {
    finalizeLiveClassAiSession({ sessionId: r.sessionId });
  }
  return openRecs.length;
}
