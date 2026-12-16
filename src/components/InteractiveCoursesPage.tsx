import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Crown,
  GraduationCap,
  Lightbulb,
  Lock,
  MessageCircle,
  Mic,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { PublicPortalUser } from '../../server/store';
import {
  SPOKEN_ARABIC_STAGES,
  type AppSubscriptionPlan,
  type InteractiveCourse,
  type InteractiveLesson,
  type InteractiveLevel,
  type InteractiveQuizQuestion,
  type VoiceProfileId,
} from '../data/interactiveCoursesData';
import {
  isSoundEffectsMuted,
  playCelebrationSound,
  playCorrectSound,
  playPageTurnSound,
  playTapSound,
  playUnlockSound,
  playWrongSound,
  setSoundEffectsMuted,
} from '../utils/soundEffects';
import ArabicSceneIllustration, {
  DIALOGUE_SCENE_IMAGE,
  STAGE_ILLUSTRATION_IMAGES,
} from './ArabicSceneIllustration';
import ComingSoonOverlay from './ComingSoonOverlay';
import type { PageRoute } from './Header';
import PayPalCheckoutCard from './PayPalCheckoutCard';

interface InteractiveCoursesPageProps {
  initialCourseId?: string;
  courses: InteractiveCourse[];
  subscriptionPlans: AppSubscriptionPlan[];
  portalToken?: string;
  paypalClientId?: string;
  paypalBusinessEmail?: string;
  paypalMeHandle?: string;
  paypalSandbox?: boolean;
  hasAdminAccess?: boolean;
  isPageComingSoon?: boolean;
  onOpenAdmin?: () => void;
  onPortalAuthenticated?: (token: string) => void;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onBookLiveTrial: (courseTitle?: string) => void;
}

const WINDING_OFFSETS_SM = [0, 32, 48, 32, 0, -32, -48, -32];
const WINDING_OFFSETS_MD = [0, 62, 92, 62, 0, -62, -92, -62];

const VOICE_PROFILE_LABELS: Record<VoiceProfileId, string> = {
  'elder-male': 'Grandfather Voice',
  'elder-female': 'Grandmother Voice',
  'adult-male': 'Father / Adult Male',
  'adult-female': 'Mother / Female Tutor',
  'young-male': 'Youth Male Voice',
  'young-female': 'Youth Female Voice',
  'child-male': 'Boy Voice',
  'child-female': 'Girl Voice',
};

export default function InteractiveCoursesPage({
  initialCourseId,
  courses,
  subscriptionPlans,
  portalToken,
  paypalClientId,
  paypalBusinessEmail,
  paypalMeHandle,
  paypalSandbox,
  hasAdminAccess = false,
  isPageComingSoon = false,
  onOpenAdmin,
  onPortalAuthenticated,
  onNavigate,
  onBookLiveTrial,
}: InteractiveCoursesPageProps) {
  const prefersReducedMotion = useReducedMotion();

  const activeCourse = useMemo(() => {
    if (!initialCourseId) return null;
    return (
      courses.find((c) => c.id === initialCourseId || c.slug === initialCourseId) ||
      null
    );
  }, [courses, initialCourseId]);

  const flagshipCourse = courses[0] || null;
  const flagshipLevelCount =
    flagshipCourse?.totalLevelsCount ?? flagshipCourse?.levels?.length ?? 200;

  const [courseDetail, setCourseDetail] = useState<InteractiveCourse | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [lessonCompletedBanner, setLessonCompletedBanner] = useState<{
    lesson: InteractiveLesson;
    xpEarned: number;
  } | null>(null);

  const [stepIndex, setStepIndex] = useState<number>(0);
  const [pageDirection, setPageDirection] = useState<1 | -1>(1);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizChecked, setQuizChecked] = useState<Record<string, boolean>>({});
  const [quizAttempts, setQuizAttempts] = useState<Record<string, number>>({});
  const [speakSkipped, setSpeakSkipped] = useState<Record<string, boolean>>({});
  // Sentence builder tracks selected indices into wordBank per question ID
  const [sentenceSelections, setSentenceSelections] = useState<Record<string, number[]>>({});
  const [sentenceChecked, setSentenceChecked] = useState<Record<string, boolean>>({});

  // Microphone speaking drill state
  const [recordingQuizId, setRecordingQuizId] = useState<string | null>(null);
  const [evaluatingQuizId, setEvaluatingQuizId] = useState<string | null>(null);
  const [speechErrorMsg, setSpeechErrorMsg] = useState<string>('');
  const [speechResults, setSpeechResults] = useState<
    Record<string, { score: number; passed: boolean; transcript: string }>
  >({});
  const [showQuizHint, setShowQuizHint] = useState<boolean>(false);

  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null);
  const [soundMuted, setSoundMuted] = useState<boolean>(() => isSoundEffectsMuted());

  // Stage filter inside the 200-Level Roadmap ('all' or 1..10)
  const [activeStageFilter, setActiveStageFilter] = useState<'all' | number>('all');

  // Resume state: tracks last lesson touched per course + exact locked lesson clicked
  const [lastLessonByCourse, setLastLessonByCourse] = useState<Record<string, string>>({});
  const [pendingResumeTarget, setPendingResumeTarget] = useState<{
    courseId: string;
    lesson: InteractiveLesson;
  } | null>(null);

  // In-memory learner session (no localStorage/sessionStorage per security policy)
  const [authToken, setAuthToken] = useState<string | null>(portalToken || null);
  const [learner, setLearner] = useState<PublicPortalUser | null>(null);
  const [hasActiveSubscription, setHasActiveSubscription] = useState<boolean>(false);
  const [guestCompletedIds, setGuestCompletedIds] = useState<string[]>([]);

  useEffect(() => {
    if (portalToken && portalToken !== authToken) {
      setAuthToken(portalToken);
    }
  }, [portalToken, authToken]);

  useEffect(() => {
    if (!authToken || learner) return;
    let cancelled = false;
    fetch('/api/portal/me', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => res.json())
      .then((data: { ok?: boolean; user?: PublicPortalUser }) => {
        if (cancelled) return;
        if (data.ok && data.user) {
          setLearner(data.user);
          const unlocked =
            data.user.appSubscriptionPlan === 'monthly' ||
            data.user.appSubscriptionPlan === 'yearly' ||
            data.user.role === 'teacher' ||
            data.user.role === 'coordinator' ||
            data.user.role === 'manager';
          if (unlocked) setHasActiveSubscription(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authToken, learner]);

  // Account modal state
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [fullNameInput, setFullNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [authError, setAuthError] = useState('');

  // Centered Subscription & Payment Popup Window state
  const [subscriptionModalOpen, setSubscriptionModalOpen] = useState<boolean>(false);
  const [checkoutPlan, setCheckoutPlan] = useState<AppSubscriptionPlan | null>(
    subscriptionPlans[1] || subscriptionPlans[0] || null
  );
  const [pendingPaymentNotice, setPendingPaymentNotice] = useState<string>('');
  const queuedLessonIdRef = useRef<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const lastScrollYRef = useRef<number>(0);
  const [showScrollUpBar, setShowScrollUpBar] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleScroll = () => {
      const y = window.scrollY || 0;
      const prev = lastScrollYRef.current;
      if (y > 90 && y < prev - 6) {
        setShowScrollUpBar(true);
      } else if (y <= 60 || y > prev + 10) {
        setShowScrollUpBar(false);
      }
      lastScrollYRef.current = y;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const stopRecordingResources = () => {
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {}
    mediaRecorderRef.current = null;
    try {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {}
    mediaStreamRef.current = null;
    try {
      speechRecRef.current?.stop();
    } catch {}
    speechRecRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (audioElRef.current) {
        try {
          audioElRef.current.pause();
        } catch {}
      }
      stopRecordingResources();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
    };
  }, []);

  const toggleSoundMuted = () => {
    const next = !soundMuted;
    setSoundMuted(next);
    setSoundEffectsMuted(next);
    if (!next) {
      playTapSound();
    }
  };

  useEffect(() => {
    setLessonCompletedBanner(null);
    if (!initialCourseId) {
      setCourseDetail(null);
      setActiveLessonId(null);
      return;
    }
    if (queuedLessonIdRef.current) {
      setActiveLessonId(queuedLessonIdRef.current);
      setStepIndex(0);
      setPageDirection(1);
      setQuizAnswers({});
      setQuizChecked({});
      setQuizAttempts({});
      setSpeakSkipped({});
      setSpeechResults({});
      setSpeechErrorMsg('');
      setSentenceSelections({});
      setSentenceChecked({});
      queuedLessonIdRef.current = null;
    } else {
      setActiveLessonId(null);
    }
  }, [initialCourseId]);

  useEffect(() => {
    if (!checkoutPlan && subscriptionPlans.length > 0) {
      setCheckoutPlan(subscriptionPlans[1] || subscriptionPlans[0]);
    }
  }, [checkoutPlan, subscriptionPlans]);

  // Fetch unlocked lessons from backend for the active course (with lazy full-seed offline fallback)
  useEffect(() => {
    if (!activeCourse?.id) return;
    let cancelled = false;
    const loadFallbackCourse = async () => {
      if (activeCourse.levels && activeCourse.levels.length > 0) {
        if (!cancelled) setCourseDetail(activeCourse);
        return;
      }
      try {
        const mod = await import('../data/interactiveCoursesData');
        const matched = mod.SEED_INTERACTIVE_COURSES.find(
          (c) => c.id === activeCourse.id || c.slug === activeCourse.slug
        );
        if (!cancelled) setCourseDetail(matched || activeCourse);
      } catch {
        if (!cancelled) setCourseDetail(activeCourse);
      }
    };
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    fetch(`/api/interactive/courses/${encodeURIComponent(activeCourse.id)}`, {
      headers,
    })
      .then((res) => res.json())
      .then(
        (data: {
          ok?: boolean;
          course?: InteractiveCourse;
          hasSubscription?: boolean;
        }) => {
          if (cancelled) return;
          if (data.ok && data.course) {
            setCourseDetail(data.course);
          } else {
            void loadFallbackCourse();
          }
          if (typeof data.hasSubscription === 'boolean') {
            setHasActiveSubscription(data.hasSubscription);
          }
        }
      )
      .catch(() => {
        if (!cancelled) void loadFallbackCourse();
      });
    return () => {
      cancelled = true;
    };
  }, [activeCourse, authToken]);

  const displayedCourse = courseDetail || activeCourse;

  const completedLessonIds = useMemo(() => {
    const serverIds = learner?.completedInteractiveLessonIds || [];
    return Array.from(new Set([...serverIds, ...guestCompletedIds]));
  }, [learner, guestCompletedIds]);

  const orderedLessonsInCourse: InteractiveLesson[] = useMemo(() => {
    if (!displayedCourse) return [];
    return displayedCourse.levels.flatMap((lvl) => lvl.lessons);
  }, [displayedCourse]);

  const activeLesson: InteractiveLesson | null = useMemo(() => {
    if (!displayedCourse || !activeLessonId) return null;
    return orderedLessonsInCourse.find((l) => l.id === activeLessonId) || null;
  }, [displayedCourse, activeLessonId, orderedLessonsInCourse]);

  const activeLevelForLesson: InteractiveLevel | null = useMemo(() => {
    if (!displayedCourse || !activeLessonId) return null;
    return (
      displayedCourse.levels.find((lvl) =>
        lvl.lessons.some((l) => l.id === activeLessonId)
      ) || null
    );
  }, [displayedCourse, activeLessonId]);

  const speakArabic = (
    text: string,
    cardId: string,
    rateMode: 'normal' | 'slow' | number = 'normal',
    voiceProfile: VoiceProfileId = 'adult-female'
  ) => {
    const clean = text.replace(/[\r\n]+/g, ' ').trim();
    if (!clean) return;

    const el = audioElRef.current;
    if (el) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }

    setSpeakingCardId(cardId);

    const mode: 'normal' | 'slow' =
      rateMode === 'slow' || (typeof rateMode === 'number' && rateMode < 0.75)
        ? 'slow'
        : 'normal';

    const fallbackBrowserSpeech = () => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setSpeakingCardId(null);
        return;
      }
      try {
        const utterance = new SpeechSynthesisUtterance(clean);
        const voices = window.speechSynthesis.getVoices?.() || [];
        const arabicVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
        if (arabicVoice) utterance.voice = arabicVoice;
        utterance.lang = 'ar-SA';
        utterance.rate = mode === 'slow' ? 0.6 : 0.88;
        if (voiceProfile.includes('elder')) utterance.pitch = 0.85;
        else if (voiceProfile.includes('child')) utterance.pitch = 1.25;
        else if (voiceProfile.includes('female')) utterance.pitch = 1.1;
        else utterance.pitch = 0.95;
        utterance.onend = () => setSpeakingCardId(null);
        utterance.onerror = () => setSpeakingCardId(null);
        window.speechSynthesis.speak(utterance);
      } catch {
        setSpeakingCardId(null);
      }
    };

    try {
      const ttsUrl = `/api/tts/arabic?text=${encodeURIComponent(
        clean
      )}&rate=${mode}&voice=${encodeURIComponent(voiceProfile)}`;
      const audio = el || new Audio();
      audioElRef.current = audio;
      audio.onended = () => setSpeakingCardId(null);
      audio.onerror = () => fallbackBrowserSpeech();
      audio.src = ttsUrl;
      audio.load();
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => fallbackBrowserSpeech());
      }
    } catch {
      fallbackBrowserSpeech();
    }
  };

  const evaluateSpokenPhrase = async (
    quiz: InteractiveQuizQuestion,
    payload: { spokenText?: string; audioBase64?: string; mimeType?: string }
  ) => {
    setEvaluatingQuizId(quiz.id);
    setSpeechErrorMsg('');
    try {
      const resp = await fetch('/api/interactive/evaluate-speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expectedArabic: quiz.expectedSpeech || quiz.arabicPrompt || quiz.speechPrompt || '',
          ...payload,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        score?: number;
        passed?: boolean;
        transcript?: string;
        useBrowserRecognition?: boolean;
        error?: string;
      };
      if (data.ok && typeof data.score === 'number') {
        const passed = Boolean(data.passed);
        setSpeechResults((prev) => ({
          ...prev,
          [quiz.id]: {
            score: data.score!,
            passed,
            transcript: data.transcript || '',
          },
        }));
        if (passed) {
          playCorrectSound();
        } else {
          setQuizAttempts((prev) => ({ ...prev, [quiz.id]: (prev[quiz.id] || 0) + 1 }));
          playWrongSound();
        }
        return;
      }
      if (data.useBrowserRecognition) {
        setSpeechErrorMsg(
          'Voice recognition could not verify clearly. Tap Record to try again, or tap "I can\'t speak right now" below.'
        );
      } else {
        setSpeechErrorMsg(data.error || 'Could not check recording. Please try again.');
      }
    } catch {
      setSpeechErrorMsg('Network issue checking audio. Try again or tap "I can\'t speak right now".');
    } finally {
      setEvaluatingQuizId(null);
    }
  };

  const handleToggleSpeakPractice = async (quiz: InteractiveQuizQuestion) => {
    playTapSound();
    setSpeechErrorMsg('');
    if (recordingQuizId === quiz.id) {
      stopRecordingResources();
      setRecordingQuizId(null);
      return;
    }
    stopRecordingResources();
    setRecordingQuizId(quiz.id);

    // Prefer native browser SpeechRecognition ar-SA when supported for instant feedback,
    // plus fallback to MediaRecorder -> /api/interactive/evaluate-speech
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const mime = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        const chunks: BlobPart[] = [];
        let capturedTranscript = '';

        if (SpeechRecCtor) {
          try {
            const rec = new SpeechRecCtor();
            rec.lang = 'ar-SA';
            rec.interimResults = false;
            rec.maxAlternatives = 1;
            rec.onresult = (ev) => {
              capturedTranscript = ev.results?.[0]?.[0]?.transcript || '';
            };
            rec.start();
            speechRecRef.current = rec;
          } catch {}
        }

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => {
          setRecordingQuizId(null);
          try {
            stream.getTracks().forEach((t) => t.stop());
          } catch {}
          try {
            speechRecRef.current?.stop();
          } catch {}
          if (capturedTranscript) {
            void evaluateSpokenPhrase(quiz, { spokenText: capturedTranscript });
            return;
          }
          const blob = new Blob(chunks, { type: mime });
          if (blob.size < 200) {
            setSpeechErrorMsg('No voice detected. Hold phone close or tap "I can\'t speak right now".');
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = String(reader.result || '');
            const base64 = res.includes(',') ? res.split(',')[1] : '';
            if (base64) {
              void evaluateSpokenPhrase(quiz, { audioBase64: base64, mimeType: mime });
            }
          };
          reader.readAsDataURL(blob);
        };
        recorder.start();
        window.setTimeout(() => {
          if (recorder.state === 'recording') {
            recorder.stop();
          }
        }, 4200);
        return;
      } catch {
        setRecordingQuizId(null);
        setSpeechErrorMsg(
          'Microphone permission is blocked or unavailable. You can tap "I can\'t speak right now" below to continue.'
        );
        return;
      }
    }

    if (SpeechRecCtor) {
      try {
        const rec = new SpeechRecCtor();
        rec.lang = 'ar-SA';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (ev) => {
          const t = ev.results?.[0]?.[0]?.transcript || '';
          setRecordingQuizId(null);
          void evaluateSpokenPhrase(quiz, { spokenText: t });
        };
        rec.onerror = () => {
          setRecordingQuizId(null);
          setSpeechErrorMsg('Could not capture voice. Tap Record again or use "I can\'t speak right now".');
        };
        rec.onend = () => setRecordingQuizId(null);
        rec.start();
        speechRecRef.current = rec;
        return;
      } catch {}
    }

    setRecordingQuizId(null);
    setSpeechErrorMsg(
      'Microphone not detected on this device. Tap "I can\'t speak right now" below to continue learning.'
    );
  };

  const isQuizStepUnlocked = (quiz: InteractiveQuizQuestion): boolean => {
    const attempts = quizAttempts[quiz.id] || 0;
    if (attempts >= 2) return true;
    const exType = quiz.exerciseType || 'meaning-pick';
    if (exType === 'speak-practice') {
      return Boolean(speechResults[quiz.id]?.passed || speakSkipped[quiz.id]);
    }
    if (exType === 'sentence-builder' && quiz.wordBank && quiz.wordBank.length > 0) {
      if (!sentenceChecked[quiz.id]) return false;
      const normalizeAr = (s: string) => s.replace(/\s+/g, ' ').trim();
      const built = (sentenceSelections[quiz.id] || [])
        .map((i) => quiz.wordBank![i])
        .join(' ');
      const expected = normalizeAr(quiz.correctSentence || quiz.wordBank.join(' '));
      return normalizeAr(built) === expected;
    }
    return Boolean(quizChecked[quiz.id] && quizAnswers[quiz.id] === quiz.correctIndex);
  };

  const goToLessonPage = (nextIdx: number) => {
    if (nextIdx === stepIndex) return;
    stopRecordingResources();
    setRecordingQuizId(null);
    setSpeechErrorMsg('');
    setShowQuizHint(false);
    playPageTurnSound();
    setPageDirection(nextIdx > stepIndex ? 1 : -1);
    setStepIndex(nextIdx);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    playTapSound();
    setAuthError('');
    setAuthMessage('');
    setAuthBusy(true);
    try {
      const resp = await fetch('/api/interactive/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: authMode,
          fullName: fullNameInput.trim(),
          email: emailInput.trim(),
          password: passwordInput,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        token?: string;
        user?: PublicPortalUser;
        hasSubscription?: boolean;
      };
      if (!resp.ok || !data.ok || !data.token || !data.user) {
        setAuthError(data.error || 'Could not sign in.');
        return;
      }
      setAuthToken(data.token);
      onPortalAuthenticated?.(data.token);
      setLearner(data.user);
      setHasActiveSubscription(Boolean(data.hasSubscription));
      setAuthModalOpen(false);
      setPasswordInput('');
      setAuthMessage(
        data.hasSubscription
          ? `Welcome back, ${data.user.fullName}! Your ${flagshipLevelCount}-Level Spoken Arabic pass is active.`
          : `Signed in as ${data.user.fullName}.`
      );

      if (data.hasSubscription && subscriptionModalOpen) {
        playUnlockSound();
        setSubscriptionModalOpen(false);
        if (pendingResumeTarget) {
          if (activeCourse?.id !== pendingResumeTarget.courseId) {
            queuedLessonIdRef.current = pendingResumeTarget.lesson.id;
            onNavigate({
              type: 'interactive',
              courseId: pendingResumeTarget.courseId,
            });
          } else {
            openLessonAtStart(pendingResumeTarget.courseId, pendingResumeTarget.lesson);
          }
          setPendingResumeTarget(null);
        }
      }
    } catch {
      setAuthError('Network error while connecting to Alfurqan Academy.');
    } finally {
      setAuthBusy(false);
    }
  };

  const openLessonAtStart = (courseId: string, lesson: InteractiveLesson) => {
    stopRecordingResources();
    setRecordingQuizId(null);
    setLastLessonByCourse((prev) => ({ ...prev, [courseId]: lesson.id }));
    setLessonCompletedBanner(null);
    setActiveLessonId(lesson.id);
    setPageDirection(1);
    setStepIndex(0);
    setQuizAnswers({});
    setQuizChecked({});
    setQuizAttempts({});
    setSpeakSkipped({});
    setSpeechResults({});
    setSpeechErrorMsg('');
    setSentenceSelections({});
    setSentenceChecked({});
    setShowQuizHint(false);
  };

  const openUpgradeModal = (
    targetCourseId?: string,
    targetLesson?: InteractiveLesson
  ) => {
    playTapSound();
    if (targetCourseId && targetLesson) {
      setPendingResumeTarget({ courseId: targetCourseId, lesson: targetLesson });
      setLastLessonByCourse((prev) => ({
        ...prev,
        [targetCourseId]: targetLesson.id,
      }));
    } else if (displayedCourse) {
      const resumeId = lastLessonByCourse[displayedCourse.id];
      const fallbackLesson =
        (resumeId && orderedLessonsInCourse.find((l) => l.id === resumeId)) ||
        orderedLessonsInCourse.find((l) => !l.isFree) ||
        orderedLessonsInCourse[0];
      if (fallbackLesson) {
        setPendingResumeTarget({
          courseId: displayedCourse.id,
          lesson: fallbackLesson,
        });
      }
    } else if (flagshipCourse) {
      const firstLocked =
        flagshipCourse.levels.flatMap((lv) => lv.lessons).find((l) => !l.isFree) ||
        flagshipCourse.levels[0]?.lessons[0];
      if (firstLocked) {
        setPendingResumeTarget({
          courseId: flagshipCourse.id,
          lesson: firstLocked,
        });
      }
    }
    setPendingPaymentNotice('');
    if (!checkoutPlan && subscriptionPlans.length > 0) {
      setCheckoutPlan(subscriptionPlans[1] || subscriptionPlans[0]);
    }
    setSubscriptionModalOpen(true);
  };

  const handleStartLesson = (lesson: InteractiveLesson) => {
    if (!displayedCourse) return;
    playTapSound();
    setLastLessonByCourse((prev) => ({
      ...prev,
      [displayedCourse.id]: lesson.id,
    }));
    const locked = !lesson.isFree && !hasActiveSubscription;
    if (locked) {
      openUpgradeModal(displayedCourse.id, lesson);
      return;
    }
    openLessonAtStart(displayedCourse.id, lesson);
  };

  const handleCompleteLesson = async (lesson: InteractiveLesson) => {
    playCelebrationSound();
    setGuestCompletedIds((prev) => Array.from(new Set([...prev, lesson.id])));
    if (authToken && displayedCourse) {
      try {
        const resp = await fetch('/api/interactive/progress', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            courseId: displayedCourse.id,
            lessonId: lesson.id,
            xpEarned: lesson.xpReward,
          }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          interactiveXp?: number;
          completedLessonIds?: string[];
        };
        if (resp.ok && data.ok) {
          setLearner((prev) =>
            prev
              ? {
                  ...prev,
                  interactiveXp:
                    data.interactiveXp ?? (prev.interactiveXp || 0) + lesson.xpReward,
                  completedInteractiveLessonIds:
                    data.completedLessonIds || prev.completedInteractiveLessonIds,
                }
              : prev
          );
        }
      } catch {
        // Guest progress still saved in memory
      }
    }
    setLessonCompletedBanner({ lesson, xpEarned: lesson.xpReward });
  };

  const refreshAndResumeAfterPayment = async (
    paymentStatus?: string,
    overrideToken?: string,
    overrideUser?: PublicPortalUser | null
  ) => {
    let unlocked = false;
    let freshCourse: InteractiveCourse | null = null;
    const effectiveToken = overrideToken || authToken;

    if (overrideUser) {
      setLearner(overrideUser);
      unlocked =
        overrideUser.appSubscriptionPlan === 'monthly' ||
        overrideUser.appSubscriptionPlan === 'yearly';
      if (unlocked) setHasActiveSubscription(true);
    }

    if (effectiveToken) {
      try {
        const resp = await fetch('/api/portal/me', {
          headers: { Authorization: `Bearer ${effectiveToken}` },
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          user?: PublicPortalUser;
        };
        if (resp.ok && data.ok && data.user) {
          setLearner(data.user);
          unlocked =
            data.user.appSubscriptionPlan === 'monthly' ||
            data.user.appSubscriptionPlan === 'yearly';
          setHasActiveSubscription(unlocked);
        }
      } catch {
        // Fallback below
      }
    }

    const targetCourseId =
      pendingResumeTarget?.courseId || activeCourse?.id || flagshipCourse?.id;
    if (targetCourseId) {
      try {
        const headers: Record<string, string> = {};
        if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;
        const cResp = await fetch(
          `/api/interactive/courses/${encodeURIComponent(targetCourseId)}`,
          { headers }
        );
        const cData = (await cResp.json()) as {
          ok?: boolean;
          course?: InteractiveCourse;
          hasSubscription?: boolean;
        };
        if (cResp.ok && cData.ok && cData.course) {
          freshCourse = cData.course;
          setCourseDetail(cData.course);
          unlocked = Boolean(cData.hasSubscription) || unlocked;
          setHasActiveSubscription(unlocked);
        }
      } catch {
        // Ignore error
      }
    }

    if (paymentStatus === 'Paid · Verified' || unlocked) {
      playUnlockSound();
      setHasActiveSubscription(true);
      setSubscriptionModalOpen(false);
      setPendingPaymentNotice('');
      setAuthMessage(
        `All ${flagshipLevelCount} Levels Unlocked! Continuing right where you clicked.`
      );

      const resumeCourseId =
        pendingResumeTarget?.courseId || activeCourse?.id || flagshipCourse?.id;
      const resumeLessonId =
        pendingResumeTarget?.lesson.id ||
        (resumeCourseId ? lastLessonByCourse[resumeCourseId] : undefined);

      if (resumeCourseId && resumeLessonId) {
        const matchedLesson = freshCourse?.levels
          .flatMap((l) => l.lessons)
          .find((l) => l.id === resumeLessonId);
        const lessonToOpen = matchedLesson || pendingResumeTarget?.lesson;
        if (activeCourse?.id !== resumeCourseId) {
          queuedLessonIdRef.current = lessonToOpen?.id || resumeLessonId;
          onNavigate({ type: 'interactive', courseId: resumeCourseId });
        } else if (lessonToOpen) {
          openLessonAtStart(resumeCourseId, lessonToOpen);
        }
      }
      setPendingResumeTarget(null);
    } else {
      setPendingPaymentNotice(
        'Payment reference submitted! Once verified, tap Refresh Subscription & Resume below.'
      );
    }
  };

  const nextLessonAfterActive = useMemo(() => {
    if (!activeLesson) return null;
    const idx = orderedLessonsInCourse.findIndex((l) => l.id === activeLesson.id);
    if (idx === -1 || idx + 1 >= orderedLessonsInCourse.length) return null;
    return orderedLessonsInCourse[idx + 1];
  }, [activeLesson, orderedLessonsInCourse]);

  // ---------------------------------------------------------------------------
  // CENTERED SUBSCRIPTION & PAYPAL CHECKOUT POPUP WINDOW
  // ---------------------------------------------------------------------------
  const renderSubscriptionPopupModal = () => {
    if (!subscriptionModalOpen) return null;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sub-popup-title"
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-start justify-center p-0 sm:p-4 overflow-y-auto"
      >
        <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl border border-[#C28E2B]/50 shadow-2xl max-h-[92dvh] overflow-y-auto sm:my-auto">
          <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-5 sm:px-6 pt-3 pb-4 border-b border-[var(--border)]">
            <div className="w-10 h-1.5 bg-[#D1D5DB] rounded-full mx-auto mb-3 sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#8C6218] inline-flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Spoken Arabic Mastery · All {flagshipLevelCount} Levels Pass</span>
                </p>
                <h2
                  id="sub-popup-title"
                  className="text-lg sm:text-xl font-bold text-[var(--foreground)] mt-0.5"
                >
                  {pendingResumeTarget
                    ? `Unlock "${pendingResumeTarget.lesson.title}" & All ${flagshipLevelCount} Levels`
                    : `Unlock All ${flagshipLevelCount} Spoken Arabic Levels (Beginner to Advanced)`}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close subscription window"
                onClick={() => {
                  playTapSound();
                  setSubscriptionModalOpen(false);
                }}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {pendingResumeTarget && (
              <div className="rounded-xl border border-[var(--primary)]/25 bg-[var(--primary-tint)] px-4 py-3 text-xs sm:text-sm text-[var(--primary)] flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold">Instant Resume:</span> As soon as checkout
                  completes here, this popup closes and opens{' '}
                  <strong className="underline">{pendingResumeTarget.lesson.title}</strong>.
                </div>
                <Sparkles className="w-4 h-4 shrink-0 text-[#8C6218]" aria-hidden="true" />
              </div>
            )}

            {!learner ? (
              <div className="rounded-2xl border border-[#C28E2B]/40 bg-[#FFFDF8] p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#8C6218]">
                      Step 1 of 2 · Sign In or Create Free Learner Account
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Your email links your Monthly or Yearly pass across all {flagshipLevelCount} levels.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-white border border-[var(--border)] rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setAuthMode('signup');
                        setAuthError('');
                      }}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                        authMode === 'signup'
                          ? 'bg-[var(--primary)] text-white'
                          : 'text-[var(--muted-foreground)]'
                      }`}
                    >
                      New Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setAuthMode('login');
                        setAuthError('');
                      }}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                        authMode === 'login'
                          ? 'bg-[var(--primary)] text-white'
                          : 'text-[var(--muted-foreground)]'
                      }`}
                    >
                      Sign In
                    </button>
                  </div>
                </div>

                {authError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    {authError}
                  </div>
                )}

                <form
                  onSubmit={handleAuthSubmit}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  {authMode === 'signup' && (
                    <input
                      type="text"
                      required
                      value={fullNameInput}
                      onChange={(e) => setFullNameInput(e.target.value)}
                      placeholder="Full Name"
                      className="sm:col-span-2 px-3 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white"
                    />
                  )}
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Email Address"
                    className="px-3 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Password (min 6 chars)"
                    className="px-3 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white"
                  />
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="sm:col-span-2 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer disabled:opacity-60"
                  >
                    {authBusy
                      ? 'Connecting Account...'
                      : authMode === 'signup'
                      ? 'Create Free Account & Continue ->'
                      : 'Sign In & Continue ->'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-900">
                <span>
                  Signed in as <strong>{learner.fullName}</strong> ({learner.email})
                </span>
                <span className="font-bold tabular-nums">
                  {learner.interactiveXp || 0} XP
                </span>
              </div>
            )}

            <div className="space-y-3">
              <p className="text-xs font-bold text-[#8C6218]">
                {learner ? 'Choose Monthly or Yearly Plan' : 'Step 2 of 2 · Choose Plan & Pay'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {subscriptionPlans.map((plan) => {
                  const selected = checkoutPlan?.id === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setCheckoutPlan(plan);
                      }}
                      className={`text-left rounded-2xl border p-4 space-y-2 transition-colors cursor-pointer ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--primary-tint)] ring-1 ring-[var(--primary)]'
                          : 'border-[var(--border)] bg-[#FAF9F5] hover:border-[#C28E2B]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {plan.badgeText && (
                            <p className="text-[11px] font-bold text-[#8C6218]">
                              {plan.badgeText}
                            </p>
                          )}
                          <p className="text-sm font-bold text-[var(--foreground)]">
                            {plan.name}
                          </p>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <span className="text-lg font-bold text-[var(--primary)]">
                            ${plan.priceUsd}
                          </span>
                          <span className="text-[11px] text-[var(--muted-foreground)]">
                            /{plan.billingCycle === 'yearly' ? 'yr' : 'mo'}
                          </span>
                        </div>
                      </div>
                      <ul className="space-y-1 text-[11px] text-[#374151]">
                        {plan.features.slice(0, 3).map((feat) => (
                          <li key={feat} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--primary)] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>
            </div>

            {pendingPaymentNotice && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2.5 text-xs text-amber-950">
                <p className="font-semibold">{pendingPaymentNotice}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => refreshAndResumeAfterPayment()}
                    className="px-4 py-2 rounded-xl bg-[var(--primary)] text-white font-semibold cursor-pointer"
                  >
                    Refresh Subscription &amp; Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubscriptionModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-amber-400 bg-white font-semibold cursor-pointer"
                  >
                    Back to Roadmap
                  </button>
                </div>
              </div>
            )}

            {checkoutPlan && (
              <PayPalCheckoutCard
                itemType="app-subscription"
                itemId={checkoutPlan.id}
                itemTitle={checkoutPlan.name}
                amountUsd={checkoutPlan.priceUsd}
                studentId={learner?.id}
                defaultPayerName={learner?.fullName || fullNameInput || ''}
                defaultPayerEmail={learner?.email || emailInput || ''}
                authToken={authToken || undefined}
                paypalClientId={paypalClientId}
                paypalBusinessEmail={paypalBusinessEmail}
                paypalMeHandle={paypalMeHandle}
                paypalSandbox={paypalSandbox}
                onPaymentSuccess={({ payment, token, user }) => {
                  if (token) {
                    setAuthToken(token);
                    onPortalAuthenticated?.(token);
                  }
                  if (user) {
                    setLearner(user);
                  }
                  void refreshAndResumeAfterPayment(
                    payment.status,
                    token || undefined,
                    user || undefined
                  );
                }}
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // ACCOUNT SIGN-IN MODAL
  // ---------------------------------------------------------------------------
  const renderAccountModal = () => {
    if (!authModalOpen || learner) return null;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-start justify-center p-0 sm:p-4 overflow-y-auto"
      >
        <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#C28E2B]/50 p-5 sm:p-6 space-y-4 shadow-2xl max-h-[92dvh] overflow-y-auto sm:my-auto">
          <div className="w-10 h-1.5 bg-[#D1D5DB] rounded-full mx-auto sm:hidden" />
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
            <h2 id="auth-modal-title" className="text-lg font-bold text-[var(--foreground)]">
              {authMode === 'signup'
                ? 'Create Free Learner Account'
                : 'Sign In to Learning App'}
            </h2>
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border)] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {authError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authMode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  placeholder="e.g., Yusuf Ahmad"
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--input)]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Email Address</label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="learner@example.com"
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--input)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--input)]"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full min-h-[44px] py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer disabled:opacity-60"
            >
              {authBusy
                ? 'Please wait...'
                : authMode === 'signup'
                ? 'Start Learning Free'
                : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => setAuthMode((m) => (m === 'login' ? 'signup' : 'login'))}
              className="w-full text-center text-xs font-semibold text-[var(--primary)] underline cursor-pointer py-1"
            >
              {authMode === 'login'
                ? 'New here? Create free starter account'
                : 'Already have an account? Sign in'}
            </button>
          </form>
        </div>
      </div>
    );
  };

  // ===========================================================================
  // VIEW 3: RESPONSIVE LESSON READER (MOBILE VERTICAL + TABLET/DESKTOP 16:9)
  // ===========================================================================
  if (displayedCourse && activeLesson) {
    const cardsLen = activeLesson.cards.length;
    const quizLen = activeLesson.quiz.length;
    const totalPages = Math.max(1, cardsLen + quizLen);
    const pctDone = lessonCompletedBanner
      ? 100
      : Math.round(((stepIndex + 1) / totalPages) * 100);

    const isQuizPage = stepIndex >= cardsLen;
    const activeCard = !isQuizPage ? activeLesson.cards[stepIndex] : null;
    const activeQuiz = isQuizPage ? activeLesson.quiz[stepIndex - cardsLen] : null;
    const activeQuizLocked = Boolean(
      !lessonCompletedBanner &&
        isQuizPage &&
        activeQuiz &&
        !isQuizStepUnlocked(activeQuiz)
    );
    const activeQuizAttempts = activeQuiz ? quizAttempts[activeQuiz.id] || 0 : 0;

    const ringRadius = 15;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringOffset = ringCircumference * (1 - pctDone / 100);

    const motionVariants = prefersReducedMotion
      ? {
          enter: { opacity: 0 },
          center: { opacity: 1 },
          exit: { opacity: 0 },
        }
      : {
          enter: (dir: number) => ({ opacity: 0, x: dir * 32 }),
          center: { opacity: 1, x: 0 },
          exit: (dir: number) => ({ opacity: 0, x: dir * -32 }),
        };

    return (
      <ComingSoonOverlay
        active={Boolean(displayedCourse.comingSoon) && !isPageComingSoon}
        hasAdminAccess={hasAdminAccess}
        targetType="interactive"
        targetId={displayedCourse.id}
        targetLabel={displayedCourse.title}
        subtitle={`Upcoming Interactive App · ${displayedCourse.category || 'Learning App'}`}
        backLabel="Back to Learning Apps"
        onBack={() => {
          setActiveLessonId(null);
          onNavigate({ type: 'interactive' });
        }}
        browseLiveLabel="Book 2 Free Live Trials"
        onBrowseLive={() => onBookLiveTrial(displayedCourse.title)}
        onOpenAdmin={onOpenAdmin}
      >
        <div className="min-h-screen bg-[#F9F9FB] flex flex-col justify-between">
          <audio ref={audioElRef} className="hidden" preload="auto" />

        {/* Modern Clean Mobile, Portrait-Tablet & Desktop Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E8E6DF]">
          <div className="max-w-[640px] lg:max-w-6xl mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label="Back to Roadmap"
                onClick={() => {
                  playTapSound();
                  stopRecordingResources();
                  setRecordingQuizId(null);
                  setActiveLessonId(null);
                  setLessonCompletedBanner(null);
                }}
                className="min-h-[44px] min-w-[44px] sm:px-3.5 rounded-full border border-[#C28E2B]/55 bg-[#FFFDF7] hover:bg-[#FFF6DB] text-[#9E6E19] inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Roadmap</span>
              </button>

              <button
                type="button"
                onClick={toggleSoundMuted}
                aria-label={soundMuted ? 'Unmute app sounds' : 'Mute app sounds'}
                className="min-h-[44px] min-w-[44px] rounded-full border border-[#E5E7EB] bg-white hover:bg-[#FAF9F5] flex items-center justify-center text-[var(--primary)] cursor-pointer transition-colors shrink-0"
              >
                {soundMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  stopRecordingResources();
                  setRecordingQuizId(null);
                  setActiveLessonId(null);
                  onNavigate({ type: 'interactive' });
                }}
                className="hidden lg:inline-flex items-center text-xs font-semibold text-[var(--primary)] hover:text-[var(--primary-deep)] whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] px-3.5 rounded-full bg-[var(--primary-tint)]"
              >
                Learning App Home
              </button>
            </div>

            <div className="text-center min-w-0 flex-1 px-1">
              <p className="text-xs sm:text-sm font-bold text-[var(--foreground)] truncate">
                {activeLesson.title}
              </p>
              {!lessonCompletedBanner && (
                <p className="text-[11px] text-[var(--muted-foreground)] tabular-nums">
                  Page {stepIndex + 1} of {totalPages}
                </p>
              )}
            </div>

            {/* Golden Circular Progress Ring */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden lg:inline text-xs font-bold text-[var(--primary)] tabular-nums whitespace-nowrap">
                +{activeLesson.xpReward} XP
              </span>
              <div
                className="relative w-10 h-10 flex items-center justify-center"
                aria-label={`Lesson ${pctDone}% complete`}
              >
                <svg className="w-10 h-10 -rotate-90" viewBox="0 0 38 38" aria-hidden="true">
                  <circle
                    cx="19"
                    cy="19"
                    r={ringRadius}
                    fill="none"
                    stroke="#F3E6C3"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="19"
                    cy="19"
                    r={ringRadius}
                    fill="none"
                    stroke="#C28E2B"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-300"
                  />
                </svg>
                <span className="absolute text-[10px] font-bold text-[#8C6218] tabular-nums">
                  {pctDone}%
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Hybrid Responsive Lesson Workspace: Centered Card (Mobile/Portrait Tablet) + 16:9 Split (Landscape Tablet/Desktop) */}
        <main className="flex-1 w-full max-w-[640px] lg:max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 lg:py-8 flex flex-col justify-center">
          {lessonCompletedBanner ? (
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              className="max-w-xl w-full mx-auto rounded-3xl border border-[#C28E2B]/45 bg-white p-7 sm:p-10 text-center space-y-5 shadow-sm"
            >
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#0B3B2E] to-[#1D6A54] text-[#F5D68E] flex items-center justify-center mx-auto shadow-md">
                <Award className="w-10 h-10" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                  Level Complete · Mumtaz!
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[var(--foreground)]">
                  +{lessonCompletedBanner.xpEarned} XP Earned
                </h2>
                <p className="text-sm text-[var(--muted-foreground)] max-w-md mx-auto">
                  You completed <strong>{lessonCompletedBanner.lesson.title}</strong>. Ready for the
                  next conversation step?
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                {nextLessonAfterActive && (
                  <button
                    type="button"
                    onClick={() => handleStartLesson(nextLessonAfterActive)}
                    className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-2xl text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] cursor-pointer"
                  >
                    {!nextLessonAfterActive.isFree && !hasActiveSubscription ? (
                      <>
                        <Lock className="w-4 h-4 text-[#F5D68E]" />
                        <span>Unlock Next: {nextLessonAfterActive.title}</span>
                      </>
                    ) : (
                      <>
                        <span>Next Level: {nextLessonAfterActive.title}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setLessonCompletedBanner(null);
                    setActiveLessonId(null);
                  }}
                  className="w-full sm:w-auto min-h-[48px] px-5 py-3 text-sm font-semibold rounded-2xl border border-[var(--border)] bg-white text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer"
                >
                  Back to {displayedCourse.levels.length}-Level Roadmap
                </button>
              </div>
            </motion.div>
          ) : (
            <div className="space-y-5 sm:space-y-6">
              {/* Connected Step Progress Track */}
              <div
                className="flex items-center justify-center gap-1.5 sm:gap-2 overflow-x-auto py-1"
                aria-label="Lesson pages"
              >
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const blockedForward = idx > stepIndex && activeQuizLocked;
                  const isCurrent = idx === stepIndex;
                  const isPast = idx < stepIndex;
                  return (
                    <div key={idx} className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        disabled={blockedForward}
                        aria-label={`Jump to page ${idx + 1}`}
                        onClick={() => goToLessonPage(idx)}
                        className={`rounded-full transition-all flex items-center justify-center ${
                          blockedForward
                            ? 'w-2.5 h-2.5 bg-[#D4D1C7] opacity-45 cursor-not-allowed'
                            : isCurrent
                            ? 'w-4 h-4 bg-[#1E3A5F] ring-4 ring-[#C28E2B]/30 cursor-pointer'
                            : isPast
                            ? 'w-3 h-3 bg-[#C28E2B] cursor-pointer hover:scale-110'
                            : 'w-2.5 h-2.5 bg-[#D4D1C7] cursor-pointer hover:bg-[#9CA3AF]'
                        }`}
                      />
                      {idx < totalPages - 1 && (
                        <span
                          aria-hidden="true"
                          className={`h-0.5 w-3 sm:w-5 rounded-full ${
                            idx < stepIndex ? 'bg-[#C28E2B]' : 'bg-[#E5E7EB]'
                          }`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Animated Page Content Container (Vertical on Mobile, 16:9 2-Column on Tablet/Desktop) */}
              <AnimatePresence mode="wait" custom={pageDirection}>
                <motion.div
                  key={`${activeLesson.id}-page-${stepIndex}`}
                  custom={pageDirection}
                  variants={motionVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="w-full"
                >
                  {/* CASE A: AL-NOOR FAMILY CONVERSATION PAGE */}
                  {activeCard && activeCard.pageType === 'dialogue' ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 lg:items-center">
                      {/* Left 16:9 Picture & Full Audio Column */}
                      <div className="lg:col-span-6 space-y-4">
                        <div className="flex items-center justify-between text-xs font-bold text-[#8C6218]">
                          <span className="inline-flex items-center gap-1.5">
                            <MessageCircle className="w-4 h-4" />
                            <span>Al-Noor Family Conversation</span>
                          </span>
                          <span className="text-[var(--primary)] tabular-nums">
                            Page {stepIndex + 1} of {totalPages}
                          </span>
                        </div>

                        <div className="rounded-3xl border border-[#E5E7EB] bg-white p-2.5 sm:p-3 shadow-xs space-y-3">
                          <div className="overflow-hidden rounded-2xl aspect-[16/10] bg-[#E8F0EC]">
                            <img
                              src={DIALOGUE_SCENE_IMAGE}
                              alt="Al-Noor family conversation scene in Arabic"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="px-1.5 pb-1 flex flex-wrap items-center justify-between gap-2.5">
                            <h2 className="text-base sm:text-xl font-bold text-[var(--foreground)]">
                              {activeCard.title}
                            </h2>
                            <button
                              type="button"
                              onClick={() => {
                                playTapSound();
                                speakArabic(
                                  activeCard.speechText || activeCard.arabicScript || '',
                                  `${activeCard.id}-full`,
                                  'normal',
                                  activeCard.voiceProfile ||
                                    activeCard.speakerA?.voiceProfile ||
                                    'adult-male'
                                );
                              }}
                              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shadow-xs active:scale-95 transition-all"
                            >
                              <Volume2
                                className={`w-4 h-4 text-[#F5D68E] transition-transform ${
                                  speakingCardId === `${activeCard.id}-full` ? 'scale-110' : ''
                                }`}
                              />
                              <span>
                                {speakingCardId === `${activeCard.id}-full`
                                  ? 'Playing Dialogue...'
                                  : 'Listen Full Dialogue'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Right Interactive Speech Bubbles Column */}
                      <div className="lg:col-span-6 space-y-3.5">
                        {activeCard.speakerA && activeCard.speakerB ? (
                          <>
                            {/* Speaker A Bubble */}
                            <div className="rounded-3xl border border-[var(--primary)]/20 bg-white p-4 sm:p-5 shadow-xs space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[var(--primary)]">
                                  {activeCard.speakerA.name}
                                  {activeCard.speakerA.voiceProfile
                                    ? ` · ${VOICE_PROFILE_LABELS[activeCard.speakerA.voiceProfile]}`
                                    : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTapSound();
                                    speakArabic(
                                      activeCard.speakerA!.arabic,
                                      `${activeCard.id}-spA`,
                                      'normal',
                                      activeCard.speakerA!.voiceProfile || 'adult-male'
                                    );
                                  }}
                                  className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer active:scale-95 transition-all shrink-0 whitespace-nowrap ${
                                    speakingCardId === `${activeCard.id}-spA`
                                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                      : 'bg-[var(--primary-tint)] border-[var(--primary)]/25 text-[var(--primary)]'
                                  }`}
                                >
                                  <Volume2
                                    className={`w-3.5 h-3.5 transition-transform ${
                                      speakingCardId === `${activeCard.id}-spA` ? 'scale-110' : ''
                                    }`}
                                  />
                                  <span>
                                    {speakingCardId === `${activeCard.id}-spA` ? 'Speaking...' : 'Hear'}
                                  </span>
                                </button>
                              </div>
                              <p
                                lang="ar"
                                dir="rtl"
                                className="font-naskh text-2xl sm:text-3xl text-[var(--primary-deep)] leading-relaxed"
                              >
                                {activeCard.speakerA.arabic}
                              </p>
                              <p className="text-xs font-semibold text-[#1E4D3B]">
                                {activeCard.speakerA.transliteration}
                              </p>
                              <p className="text-sm text-[var(--foreground)]">
                                “{activeCard.speakerA.english}”
                              </p>
                            </div>

                            {/* Speaker B Bubble */}
                            <div className="rounded-3xl border border-[#C28E2B]/35 bg-white p-4 sm:p-5 shadow-xs space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#8C6218]">
                                  {activeCard.speakerB.name}
                                  {activeCard.speakerB.voiceProfile
                                    ? ` · ${VOICE_PROFILE_LABELS[activeCard.speakerB.voiceProfile]}`
                                    : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTapSound();
                                    speakArabic(
                                      activeCard.speakerB!.arabic,
                                      `${activeCard.id}-spB`,
                                      'normal',
                                      activeCard.speakerB!.voiceProfile || 'adult-female'
                                    );
                                  }}
                                  className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer active:scale-95 transition-all shrink-0 whitespace-nowrap ${
                                    speakingCardId === `${activeCard.id}-spB`
                                      ? 'bg-[#8C6218] text-white border-[#8C6218]'
                                      : 'bg-[#FFFDF7] border-[#C28E2B]/40 text-[#8C6218]'
                                  }`}
                                >
                                  <Volume2
                                    className={`w-3.5 h-3.5 transition-transform ${
                                      speakingCardId === `${activeCard.id}-spB` ? 'scale-110' : ''
                                    }`}
                                  />
                                  <span>
                                    {speakingCardId === `${activeCard.id}-spB` ? 'Speaking...' : 'Hear'}
                                  </span>
                                </button>
                              </div>
                              <p
                                lang="ar"
                                dir="rtl"
                                className="font-naskh text-2xl sm:text-3xl text-[var(--foreground)] leading-relaxed"
                              >
                                {activeCard.speakerB.arabic}
                              </p>
                              <p className="text-xs font-semibold text-[#8C6218]">
                                {activeCard.speakerB.transliteration}
                              </p>
                              <p className="text-sm text-[var(--foreground)]">
                                “{activeCard.speakerB.english}”
                              </p>
                            </div>
                          </>
                        ) : (
                          <div className="rounded-3xl bg-white border border-[#E5E7EB] p-6 text-center space-y-3 shadow-xs">
                            <p
                              lang="ar"
                              dir="rtl"
                              className="font-naskh text-2xl sm:text-3xl text-[var(--primary)] whitespace-pre-line"
                            >
                              {activeCard.arabicScript}
                            </p>
                            <p className="text-sm font-medium text-[var(--foreground)]">
                              {activeCard.translation}
                            </p>
                          </div>
                        )}

                        <div className="rounded-2xl border border-[#EBD7A7] bg-[#FFFDF7] px-4 py-3 text-xs sm:text-sm text-[#374151]">
                          <strong className="text-[#8C6218]">Speaking Coach Note: </strong>
                          {activeCard.phoneticTip}
                        </div>
                      </div>
                    </div>
                  ) : activeCard ? (
                    /* CASE B: ILLUSTRATED PICTURE & VOICE LESSON PAGE */
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 lg:items-center">
                      {/* Left 16:9 Picture Card Column */}
                      <div className="lg:col-span-6 space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold text-[#8C6218]">
                          <span>
                            {activeCard.title}
                            {activeCard.partOfSpeechTag
                              ? ` · ${activeCard.partOfSpeechTag}`
                              : ''}
                          </span>
                          <span className="text-[var(--primary)] tabular-nums">
                            Page {stepIndex + 1} of {totalPages}
                          </span>
                        </div>

                        <div className="relative rounded-3xl border border-[#E5E7EB] bg-white p-2.5 sm:p-3 shadow-xs">
                          <ArabicSceneIllustration
                            theme={
                              activeCard.sceneTheme ||
                              activeLevelForLesson?.sceneTheme ||
                              'greetings'
                            }
                            stageNumber={activeLevelForLesson?.stageNumber}
                            title={activeCard.title}
                            className="h-56 sm:h-64 lg:h-[310px] w-full px-6"
                          />
                          {activeCard.arabicScript && (
                            <button
                              type="button"
                              aria-label="Play Arabic audio"
                              onClick={() => {
                                playTapSound();
                                speakArabic(
                                  activeCard.speechText || activeCard.arabicScript || '',
                                  activeCard.id,
                                  'normal',
                                  activeCard.voiceProfile || 'adult-female'
                                );
                              }}
                              className="absolute bottom-5 right-5 w-11 h-11 rounded-full bg-white/95 border border-[#E5E7EB] shadow-md flex items-center justify-center text-[#1E3A5F] hover:text-[var(--primary)] cursor-pointer active:scale-95 transition-transform"
                            >
                              <Volume2 className="w-5 h-5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Right Arabic Script, Audio Speed Controls & Meaning Column */}
                      <div className="lg:col-span-6 space-y-4">
                        {activeCard.arabicScript && (
                          <div className="rounded-3xl bg-[var(--primary)] text-white p-6 sm:p-7 text-center space-y-4 shadow-sm">
                            <p
                              lang="ar"
                              dir="rtl"
                              className="font-naskh text-3xl sm:text-5xl leading-relaxed tracking-wide"
                            >
                              {activeCard.arabicScript}
                            </p>

                            <p className="text-xs text-[#F5D68E]">
                              {VOICE_PROFILE_LABELS[activeCard.voiceProfile || 'adult-female']}
                            </p>

                            <div className="flex flex-wrap items-center justify-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  speakArabic(
                                    activeCard.speechText || activeCard.arabicScript || '',
                                    activeCard.id,
                                    'normal',
                                    activeCard.voiceProfile || 'adult-female'
                                  );
                                }}
                                className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl font-semibold cursor-pointer shadow-sm transition-all active:scale-95 ${
                                  speakingCardId === activeCard.id
                                    ? 'bg-[#9E6E19] text-white ring-2 ring-[#F5D68E]'
                                    : 'bg-[#C28E2B] hover:bg-[#9E6E19] text-white'
                                } text-xs sm:text-sm`}
                              >
                                <Volume2
                                  className={`w-4 h-4 transition-transform ${
                                    speakingCardId === activeCard.id
                                      ? 'scale-110 text-[#F5D68E]'
                                      : ''
                                  }`}
                                />
                                <span>
                                  {speakingCardId === activeCard.id
                                    ? 'Playing Voice...'
                                    : 'Listen Normal'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  speakArabic(
                                    activeCard.speechText || activeCard.arabicScript || '',
                                    `${activeCard.id}-slow`,
                                    'slow',
                                    activeCard.voiceProfile || 'adult-female'
                                  );
                                }}
                                className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl font-semibold cursor-pointer transition-all active:scale-95 ${
                                  speakingCardId === `${activeCard.id}-slow`
                                    ? 'bg-white/30 text-white ring-2 ring-[#F5D68E]'
                                    : 'bg-white/15 hover:bg-white/25 text-white'
                                } text-xs`}
                              >
                                <Volume2
                                  className={`w-3.5 h-3.5 text-[#F5D68E] transition-transform ${
                                    speakingCardId === `${activeCard.id}-slow`
                                      ? 'scale-110'
                                      : ''
                                  }`}
                                />
                                <span>
                                  {speakingCardId === `${activeCard.id}-slow`
                                    ? 'Playing Slow...'
                                    : 'Slow Clear (0.6x)'}
                                </span>
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-3 shadow-xs">
                          <div className="text-center lg:text-left space-y-1">
                            {activeCard.transliteration && (
                              <p className="text-base sm:text-lg font-bold text-[var(--primary)]">
                                {activeCard.transliteration}
                              </p>
                            )}
                            <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)] leading-snug">
                              {activeCard.translation}
                            </h2>
                          </div>

                          <div className="rounded-2xl border border-[#EBD7A7] bg-[#FFFDF7] px-4 py-3">
                            <p className="text-xs font-bold text-[#8C6218]">
                              Pronunciation &amp; Grammar Tip
                            </p>
                            <p className="mt-1 text-xs sm:text-sm text-[#374151] leading-relaxed">
                              {activeCard.phoneticTip}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : activeQuiz ? (
                    /* CASE C: INTERACTIVE EXERCISES (VERTICAL MOBILE + 16:9 DESKTOP SPLIT) */
                    (() => {
                      const exType = activeQuiz.exerciseType || 'meaning-pick';
                      const quizVoice = activeQuiz.voiceProfile || 'adult-female';

                      if (
                        exType === 'sentence-builder' &&
                        activeQuiz.wordBank &&
                        activeQuiz.wordBank.length > 0
                      ) {
                        const selectedIndices = sentenceSelections[activeQuiz.id] || [];
                        const builtWords = selectedIndices.map(
                          (idx) => activeQuiz.wordBank![idx]
                        );
                        const builtSentence = builtWords.join(' ');
                        const isSubmitted = Boolean(sentenceChecked[activeQuiz.id]);
                        const normalizeAr = (s: string) =>
                          s.replace(/\s+/g, ' ').trim();
                        const expectedSentence = normalizeAr(
                          activeQuiz.correctSentence || activeQuiz.wordBank.join(' ')
                        );
                        const isSentenceRight =
                          normalizeAr(builtSentence) === expectedSentence;

                        return (
                          <div className="space-y-5">
                            {/* Centered Exercise Title + Badge + Lightbulb Hint */}
                            <div className="flex flex-wrap items-center justify-center lg:justify-between gap-2.5">
                              <div className="flex items-center gap-2.5">
                                <h2 className="text-lg sm:text-2xl font-bold text-[var(--foreground)]">
                                  {activeQuiz.prompt}
                                </h2>
                                <span className="w-8 h-8 rounded-lg bg-[#F5C55B] text-[#08261E] inline-flex items-center justify-center shrink-0">
                                  <Sparkles className="w-4 h-4" />
                                </span>
                                <button
                                  type="button"
                                  aria-label="Toggle hint"
                                  onClick={() => {
                                    playTapSound();
                                    setShowQuizHint((prev) => !prev);
                                  }}
                                  className={`min-h-[44px] min-w-[44px] rounded-full border inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                                    showQuizHint
                                      ? 'bg-[#FFF6DB] border-[#C28E2B] text-[#8C6218]'
                                      : 'bg-white border-[#C28E2B]/50 text-[#C28E2B]'
                                  }`}
                                >
                                  <Lightbulb className="w-4 h-4" />
                                </button>
                              </div>
                              <span className="text-xs font-bold text-[var(--primary)] tabular-nums">
                                Exercise {stepIndex - cardsLen + 1} of {quizLen}
                              </span>
                            </div>

                            {showQuizHint && (
                              <div className="rounded-2xl border border-[#EBD7A7] bg-[#FFFDF7] px-4 py-2.5 text-xs sm:text-sm text-[#374151]">
                                <strong className="text-[#8C6218]">Hint: </strong>
                                {activeQuiz.explanation}
                              </div>
                            )}

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 lg:items-center">
                              {/* Left Column: Picture Frame + Audio Hint Bar */}
                              <div className="lg:col-span-6 space-y-3">
                                <div className="rounded-3xl border border-[#E5E7EB] bg-white p-2.5 sm:p-3 shadow-xs">
                                  <ArabicSceneIllustration
                                    theme={
                                      activeQuiz.pictureTheme ||
                                      activeLevelForLesson?.sceneTheme ||
                                      'greetings'
                                    }
                                    stageNumber={activeLevelForLesson?.stageNumber}
                                    className="h-48 sm:h-56 lg:h-[270px] w-full px-6"
                                  />
                                </div>
                                {(activeQuiz.speechPrompt || activeQuiz.correctSentence) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playTapSound();
                                      speakArabic(
                                        activeQuiz.speechPrompt ||
                                          activeQuiz.correctSentence ||
                                          '',
                                        activeQuiz.id,
                                        'normal',
                                        quizVoice
                                      );
                                    }}
                                    className={`w-full min-h-[48px] rounded-2xl border px-4 py-2.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                                      speakingCardId === activeQuiz.id
                                        ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                                        : 'bg-white border-[#E5E7EB] hover:border-[#C28E2B] text-[#1E3A5F]'
                                    }`}
                                  >
                                    <Volume2 className="w-4 h-4" />
                                    <span>
                                      {speakingCardId === activeQuiz.id
                                        ? 'Playing Spoken Sentence...'
                                        : 'Listen to Audio Hint'}
                                    </span>
                                  </button>
                                )}
                              </div>

                              {/* Right Column: RTL Dotted Slots + Arabic Tiles + Check */}
                              <div className="lg:col-span-6 space-y-4">
                                <div
                                  dir="rtl"
                                  className="min-h-[96px] rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-center gap-2.5"
                                >
                                  {builtWords.length === 0 ? (
                                    <div className="w-full flex flex-col items-center gap-2 py-2">
                                      <div className="flex flex-wrap items-center justify-center gap-3">
                                        {activeQuiz.wordBank.map((_, dotIdx) => (
                                          <span
                                            key={dotIdx}
                                            className="w-14 sm:w-16 border-b-2 border-dotted border-[#D1D5DB] h-5"
                                          />
                                        ))}
                                      </div>
                                      <span
                                        dir="ltr"
                                        className="text-xs text-[var(--muted-foreground)]"
                                      >
                                        Tap the Arabic words below in spoken order
                                      </span>
                                    </div>
                                  ) : (
                                    selectedIndices.map((bankIdx, posIdx) => (
                                      <button
                                        key={`${bankIdx}-${posIdx}`}
                                        type="button"
                                        onClick={() => {
                                          if (isSubmitted && isSentenceRight) return;
                                          playTapSound();
                                          setSentenceChecked((prev) => ({
                                            ...prev,
                                            [activeQuiz.id]: false,
                                          }));
                                          setSentenceSelections((prev) => ({
                                            ...prev,
                                            [activeQuiz.id]: (
                                              prev[activeQuiz.id] || []
                                            ).filter((_, i) => i !== posIdx),
                                          }));
                                        }}
                                        className="font-naskh text-xl sm:text-2xl px-4 py-2 rounded-2xl bg-[var(--primary)] text-white shadow-sm cursor-pointer min-h-[46px]"
                                      >
                                        {activeQuiz.wordBank![bankIdx]}
                                      </button>
                                    ))
                                  )}
                                </div>

                                {/* Tactile Arabic Word Tiles */}
                                <div
                                  dir="rtl"
                                  className="flex flex-wrap items-center justify-center gap-2.5"
                                >
                                  {activeQuiz.wordBank.map((word, wIdx) => {
                                    const used = selectedIndices.includes(wIdx);
                                    const lockTiles =
                                      used ||
                                      (isSubmitted &&
                                        (isSentenceRight || activeQuizAttempts >= 2));
                                    return (
                                      <button
                                        key={`${word}-${wIdx}`}
                                        type="button"
                                        disabled={lockTiles}
                                        onClick={() => {
                                          playTapSound();
                                          setSentenceChecked((prev) => ({
                                            ...prev,
                                            [activeQuiz.id]: false,
                                          }));
                                          setSentenceSelections((prev) => ({
                                            ...prev,
                                            [activeQuiz.id]: [
                                              ...(prev[activeQuiz.id] || []),
                                              wIdx,
                                            ],
                                          }));
                                        }}
                                        className={`font-naskh text-xl sm:text-2xl px-5 py-2.5 rounded-2xl border min-h-[50px] transition-all cursor-pointer ${
                                          used
                                            ? 'bg-[#E5E7EB] border-transparent text-transparent select-none cursor-default'
                                            : 'bg-white border-[#E5E7EB] hover:border-[#C28E2B] text-[var(--foreground)] shadow-xs'
                                        }`}
                                      >
                                        {word}
                                      </button>
                                    );
                                  })}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playTapSound();
                                      setSentenceSelections((prev) => ({
                                        ...prev,
                                        [activeQuiz.id]: [],
                                      }));
                                      setSentenceChecked((prev) => ({
                                        ...prev,
                                        [activeQuiz.id]: false,
                                      }));
                                    }}
                                    className="min-h-[46px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-2xl border border-[#E5E7EB] bg-white text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                                  >
                                    Clear Tiles
                                  </button>
                                  <button
                                    type="button"
                                    disabled={builtWords.length === 0}
                                    onClick={() => {
                                      setSentenceChecked((prev) => ({
                                        ...prev,
                                        [activeQuiz.id]: true,
                                      }));
                                      if (isSentenceRight) {
                                        playCorrectSound();
                                      } else {
                                        setQuizAttempts((prev) => ({
                                          ...prev,
                                          [activeQuiz.id]: (prev[activeQuiz.id] || 0) + 1,
                                        }));
                                        playWrongSound();
                                      }
                                    }}
                                    className="flex-1 sm:flex-none min-h-[46px] px-7 py-2 text-sm font-bold rounded-2xl bg-[#1E3A5F] hover:bg-[var(--primary)] text-white disabled:bg-[#D1D5DB] disabled:text-white/90 cursor-pointer transition-colors"
                                  >
                                    Check
                                  </button>
                                </div>

                                {isSubmitted && (
                                  <div
                                    className={`rounded-2xl px-4 py-3 text-xs sm:text-sm border ${
                                      isSentenceRight
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                        : 'bg-amber-50 border-amber-300 text-amber-950'
                                    }`}
                                  >
                                    <p className="font-bold">
                                      {isSentenceRight
                                        ? 'Mumtaz! Exact Match'
                                        : activeQuizAttempts >= 2
                                        ? 'Correct Order Revealed (Continue Unlocked):'
                                        : `Attempt ${activeQuizAttempts} of 2 · Tap Clear Tiles to try again`}
                                    </p>
                                    {activeQuizAttempts >= 2 && !isSentenceRight ? (
                                      <p
                                        lang="ar"
                                        dir="rtl"
                                        className="font-naskh text-lg font-bold text-[var(--primary)] mt-1"
                                      >
                                        {expectedSentence}
                                      </p>
                                    ) : (
                                      <p className="mt-1">{activeQuiz.explanation}</p>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      if (exType === 'speak-practice') {
                        const targetPhrase =
                          activeQuiz.expectedSpeech ||
                          activeQuiz.arabicPrompt ||
                          activeQuiz.speechPrompt ||
                          '';
                        const result = speechResults[activeQuiz.id];
                        const isRecording = recordingQuizId === activeQuiz.id;
                        const isEvaluating = evaluatingQuizId === activeQuiz.id;
                        const wasSkipped = Boolean(speakSkipped[activeQuiz.id]);

                        return (
                          <div className="space-y-5">
                            <div className="flex flex-wrap items-center justify-center lg:justify-between gap-2.5">
                              <div className="flex items-center gap-2.5">
                                <h2 className="text-lg sm:text-2xl font-bold text-[var(--foreground)]">
                                  {activeQuiz.prompt || 'Listen and Repeat'}
                                </h2>
                                <span className="w-8 h-8 rounded-lg bg-[#F5C55B] text-[#08261E] inline-flex items-center justify-center shrink-0">
                                  <Mic className="w-4 h-4" />
                                </span>
                              </div>
                              <span className="text-xs font-bold text-[var(--primary)] tabular-nums">
                                Exercise {stepIndex - cardsLen + 1} of {quizLen}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 lg:items-center">
                              {/* Left Column: Audio Word Bar + Spacious Picture Card */}
                              <div className="lg:col-span-6 space-y-3.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTapSound();
                                    speakArabic(targetPhrase, activeQuiz.id, 'normal', quizVoice);
                                  }}
                                  className={`w-full rounded-2xl border px-5 py-3.5 flex items-center justify-center gap-3 shadow-xs cursor-pointer transition-colors ${
                                    speakingCardId === activeQuiz.id
                                      ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                                      : 'bg-white border-[#E5E7EB] hover:border-[#C28E2B] text-[#1E3A5F]'
                                  }`}
                                >
                                  <span
                                    lang="ar"
                                    dir="rtl"
                                    className="font-naskh text-2xl sm:text-3xl font-bold"
                                  >
                                    {targetPhrase}
                                  </span>
                                  <Volume2 className="w-5 h-5 shrink-0" />
                                </button>

                                <div className="relative rounded-3xl border border-[#E5E7EB] bg-white p-2.5 sm:p-3 shadow-xs">
                                  <ArabicSceneIllustration
                                    theme={
                                      activeQuiz.pictureTheme ||
                                      activeLevelForLesson?.sceneTheme ||
                                      'greetings'
                                    }
                                    stageNumber={activeLevelForLesson?.stageNumber}
                                    className="h-52 sm:h-60 lg:h-[260px] w-full px-6"
                                  />
                                  <button
                                    type="button"
                                    aria-label="Hear pronunciation model"
                                    onClick={() => {
                                      playTapSound();
                                      speakArabic(targetPhrase, activeQuiz.id, 'normal', quizVoice);
                                    }}
                                    className="absolute bottom-5 right-5 w-11 h-11 rounded-full bg-white/95 border border-[#E5E7EB] shadow-md flex items-center justify-center text-[#1E3A5F] hover:text-[var(--primary)] cursor-pointer"
                                  >
                                    <Volume2 className="w-5 h-5" />
                                  </button>
                                </div>
                              </div>

                              {/* Right Column: Prominent Golden Circular Mic + Skip Action */}
                              <div className="lg:col-span-6 flex flex-col items-center justify-center text-center gap-4 py-2">
                                <p className="text-xs sm:text-sm text-[var(--muted-foreground)] max-w-sm">
                                  Tap the golden microphone below and say the Arabic phrase clearly.
                                </p>

                                <button
                                  type="button"
                                  disabled={isEvaluating}
                                  aria-label={
                                    isRecording
                                      ? 'Stop recording and check pronunciation'
                                      : 'Tap microphone and speak Arabic'
                                  }
                                  onClick={() => handleToggleSpeakPractice(activeQuiz)}
                                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full inline-flex items-center justify-center shadow-lg transition-all cursor-pointer ${
                                    isRecording
                                      ? 'bg-red-600 text-white ring-4 ring-red-200 animate-pulse'
                                      : result?.passed
                                      ? 'bg-emerald-600 text-white ring-4 ring-emerald-200'
                                      : 'bg-gradient-to-br from-[#FAD06C] to-[#C28E2B] hover:from-[#F5C55B] hover:to-[#A8781F] text-[#1E3A5F] ring-4 ring-[#F5E7BC]'
                                  }`}
                                >
                                  {isRecording ? (
                                    <Square className="w-7 h-7 fill-current" />
                                  ) : (
                                    <Mic className="w-9 h-9" />
                                  )}
                                </button>

                                <p className="text-xs sm:text-sm font-bold text-[var(--foreground)]">
                                  {isRecording
                                    ? 'Listening... Tap to Stop & Check'
                                    : isEvaluating
                                    ? 'Checking your pronunciation...'
                                    : result?.passed
                                    ? `Passed with ${result.score}% accuracy!`
                                    : 'Tap to Speak Arabic'}
                                </p>

                                {(result || speechErrorMsg) && (
                                  <div
                                    className={`w-full max-w-md rounded-2xl px-4 py-3 text-xs sm:text-sm border text-left ${
                                      result?.passed
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                        : 'bg-amber-50 border-amber-300 text-amber-950'
                                    }`}
                                  >
                                    {speechErrorMsg ? (
                                      <p>{speechErrorMsg}</p>
                                    ) : result ? (
                                      <>
                                        <p className="font-bold">
                                          {result.passed
                                            ? `Ahsant! Accuracy ${result.score}%`
                                            : `Score ${result.score}% · Try once more or skip below`}
                                        </p>
                                        {result.transcript && (
                                          <p className="mt-0.5">
                                            Heard: <span lang="ar">{result.transcript}</span>
                                          </p>
                                        )}
                                      </>
                                    ) : null}
                                  </div>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    playTapSound();
                                    stopRecordingResources();
                                    setRecordingQuizId(null);
                                    setSpeakSkipped((prev) => ({
                                      ...prev,
                                      [activeQuiz.id]: true,
                                    }));
                                  }}
                                  className={`min-h-[44px] px-5 py-2 rounded-2xl text-sm font-bold cursor-pointer transition-colors ${
                                    wasSkipped
                                      ? 'bg-[#FFF6DB] border border-[#C28E2B] text-[#8C6218]'
                                      : 'text-[#1E3A5F] hover:bg-[#EFECE4]'
                                  }`}
                                >
                                  {wasSkipped
                                    ? 'Skipped · Ready to Continue'
                                    : "Skip, I can't talk now"}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // Picture-Pick, Listen-Pick, or Meaning-Pick Exercise Page
                      const picked = quizAnswers[activeQuiz.id];
                      const isChecked = Boolean(quizChecked[activeQuiz.id]);
                      const isCorrect = picked === activeQuiz.correctIndex;
                      const settled = isCorrect || activeQuizAttempts >= 2;
                      const speakTarget =
                        activeQuiz.speechPrompt || activeQuiz.arabicPrompt || '';

                      return (
                        <div className="space-y-5">
                          <div className="flex flex-wrap items-center justify-center lg:justify-between gap-2.5">
                            <div className="flex items-center gap-2.5">
                              <h2 className="text-lg sm:text-2xl font-bold text-[var(--foreground)] text-center lg:text-left">
                                {activeQuiz.prompt}
                              </h2>
                              <button
                                type="button"
                                aria-label="Toggle hint"
                                onClick={() => {
                                  playTapSound();
                                  setShowQuizHint((prev) => !prev);
                                }}
                                className={`min-h-[44px] min-w-[44px] rounded-full border inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                                  showQuizHint
                                    ? 'bg-[#FFF6DB] border-[#C28E2B] text-[#8C6218]'
                                    : 'bg-white border-[#C28E2B]/50 text-[#C28E2B]'
                                }`}
                              >
                                <Lightbulb className="w-4 h-4" />
                              </button>
                            </div>
                            <span className="text-xs font-bold text-[var(--primary)] tabular-nums">
                              Exercise {stepIndex - cardsLen + 1} of {quizLen}
                            </span>
                          </div>

                          {showQuizHint && (
                            <div className="rounded-2xl border border-[#EBD7A7] bg-[#FFFDF7] px-4 py-2.5 text-xs sm:text-sm text-[#374151]">
                              <strong className="text-[#8C6218]">Hint: </strong>
                              {activeQuiz.explanation}
                            </div>
                          )}

                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 lg:items-center">
                            {/* Left Column: Visual Picture or Highlighted Arabic Prompt Card */}
                            <div className="lg:col-span-6 space-y-3">
                              {exType === 'picture-pick' ? (
                                <div className="rounded-3xl border border-[#E5E7EB] bg-white p-2.5 sm:p-3 shadow-xs space-y-2.5">
                                  <ArabicSceneIllustration
                                    theme={
                                      activeQuiz.pictureTheme ||
                                      activeLevelForLesson?.sceneTheme ||
                                      'greetings'
                                    }
                                    stageNumber={activeLevelForLesson?.stageNumber}
                                    className="h-52 sm:h-60 lg:h-[280px] w-full px-6"
                                  />
                                  {speakTarget && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playTapSound();
                                        speakArabic(
                                          speakTarget,
                                          activeQuiz.id,
                                          'normal',
                                          quizVoice
                                        );
                                      }}
                                      className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl font-bold cursor-pointer text-xs sm:text-sm ${
                                        speakingCardId === activeQuiz.id
                                          ? 'bg-[var(--primary)] text-white'
                                          : 'bg-[var(--primary-tint)] text-[var(--primary)]'
                                      }`}
                                    >
                                      <Volume2 className="w-4 h-4" />
                                      <span>
                                        {speakingCardId === activeQuiz.id
                                          ? 'Playing Audio Clue...'
                                          : 'Hear Audio Clue'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 sm:p-8 text-center space-y-4 shadow-xs">
                                  {activeQuiz.arabicPrompt && (
                                    <p
                                      lang="ar"
                                      dir="rtl"
                                      className="font-naskh text-3xl sm:text-5xl text-[var(--primary)] leading-relaxed"
                                    >
                                      {activeQuiz.arabicPrompt}
                                    </p>
                                  )}
                                  {speakTarget && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playTapSound();
                                        speakArabic(
                                          speakTarget,
                                          activeQuiz.id,
                                          'normal',
                                          quizVoice
                                        );
                                      }}
                                      className={`min-h-[46px] inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl font-bold cursor-pointer shadow-xs active:scale-95 transition-all text-xs sm:text-sm ${
                                        speakingCardId === activeQuiz.id
                                          ? 'bg-[var(--primary)] text-white'
                                          : 'bg-[#FFFDF7] border border-[#C28E2B]/50 text-[#8C6218] hover:bg-[#FFF6DB]'
                                      }`}
                                    >
                                      <Volume2 className="w-4 h-4" />
                                      <span>
                                        {speakingCardId === activeQuiz.id
                                          ? 'Playing Arabic Voice...'
                                          : 'Tap to Hear Arabic'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Right Column: Spacious Option Cards + Feedback */}
                            <div className="lg:col-span-6 space-y-3.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {activeQuiz.options.map((opt, optIdx) => {
                                  const selected = picked === optIdx;
                                  const isArabicOption = /[\u0600-\u06FF]/.test(opt);
                                  let btnClass =
                                    'bg-white border-[#E5E7EB] hover:border-[#C28E2B] text-[var(--foreground)]';
                                  if (isChecked && settled && optIdx === activeQuiz.correctIndex) {
                                    btnClass =
                                      'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                                  } else if (isChecked && selected && !isCorrect) {
                                    btnClass = 'bg-red-50 border-red-400 text-red-900';
                                  } else if (selected) {
                                    btnClass =
                                      'bg-[var(--primary-tint)] border-[var(--primary)] text-[var(--primary)] font-semibold';
                                  }

                                  return (
                                    <button
                                      key={`${activeQuiz.id}-${optIdx}`}
                                      type="button"
                                      onClick={() => {
                                        if (isChecked && settled) return;
                                        setQuizAnswers((prev) => ({
                                          ...prev,
                                          [activeQuiz.id]: optIdx,
                                        }));
                                        setQuizChecked((prev) => ({
                                          ...prev,
                                          [activeQuiz.id]: true,
                                        }));
                                        if (optIdx === activeQuiz.correctIndex) {
                                          playCorrectSound();
                                        } else {
                                          setQuizAttempts((prev) => ({
                                            ...prev,
                                            [activeQuiz.id]: (prev[activeQuiz.id] || 0) + 1,
                                          }));
                                          playWrongSound();
                                        }
                                      }}
                                      className={`min-h-[60px] px-4 py-3.5 rounded-2xl border shadow-xs transition-colors cursor-pointer ${
                                        isArabicOption
                                          ? 'font-naskh text-xl sm:text-2xl text-center'
                                          : 'text-left text-sm'
                                      } ${btnClass}`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>

                              {isChecked && (
                                <div
                                  className={`rounded-2xl px-4 py-3 text-xs sm:text-sm border ${
                                    isCorrect
                                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                      : 'bg-amber-50 text-amber-950 border-amber-300'
                                  }`}
                                >
                                  {isCorrect ? (
                                    <>
                                      <strong>Correct! </strong>
                                      <span>{activeQuiz.explanation}</span>
                                    </>
                                  ) : activeQuizAttempts >= 2 ? (
                                    <>
                                      <strong>Answer Unlocked (Attempt 2/2): </strong>
                                      <span>{activeQuiz.explanation}</span>
                                    </>
                                  ) : (
                                    <>
                                      <strong>Try Again (Attempt 1/2): </strong>
                                      <span>Select another answer to continue.</span>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  ) : null}
                </motion.div>
              </AnimatePresence>

              {activeQuizLocked && (
                <p className="lg:hidden text-xs font-semibold text-center text-[#8C6218] pt-1">
                  {activeQuiz?.exerciseType === 'speak-practice'
                    ? 'Speak aloud to pass, or tap "Skip, I can\'t talk now" to continue.'
                    : `Answer correctly to unlock Continue (auto-unlocks after 2 attempts · ${activeQuizAttempts}/2).`}
                </p>
              )}
            </div>
          )}
        </main>

        {/* Clean Sticky Bottom Navigation / Continue Bar (Aligned with Hybrid Container) */}
        {!lessonCompletedBanner && (
          <footer className="sticky bottom-0 z-20 bg-white/95 backdrop-blur-md border-t border-[#E8E6DF]">
            <div className="max-w-[640px] lg:max-w-6xl mx-auto px-4 sm:px-6 py-2 sm:py-2.5">
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <button
                  type="button"
                  disabled={stepIndex === 0}
                  onClick={() => goToLessonPage(Math.max(0, stepIndex - 1))}
                  className="min-h-[42px] sm:min-h-[46px] inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2 text-xs sm:text-sm font-semibold rounded-2xl border border-[#E5E7EB] bg-white text-[var(--foreground)] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                {activeQuizLocked && (
                  <p className="hidden lg:block text-xs font-semibold text-center text-[#8C6218] truncate px-2">
                    {activeQuiz?.exerciseType === 'speak-practice'
                      ? 'Speak aloud to pass, or tap "Skip, I can\'t talk now".'
                      : `Answer correctly to unlock Continue (auto-unlocks after 2 attempts · ${activeQuizAttempts}/2).`}
                  </p>
                )}

                {stepIndex < totalPages - 1 ? (
                  <button
                    type="button"
                    disabled={activeQuizLocked}
                    onClick={() => goToLessonPage(stepIndex + 1)}
                    className="flex-1 sm:flex-none sm:min-w-[200px] min-h-[42px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-bold rounded-2xl text-white bg-[#1E3A5F] hover:bg-[var(--primary)] disabled:bg-[#D1D5DB] disabled:text-white/90 disabled:cursor-not-allowed cursor-pointer shadow-xs transition-colors whitespace-nowrap"
                  >
                    <span>
                      {stepIndex === cardsLen - 1 && quizLen > 0
                        ? 'Continue to Drills'
                        : 'Continue'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={activeQuizLocked}
                    onClick={() => handleCompleteLesson(activeLesson)}
                    className="flex-1 sm:flex-none sm:min-w-[220px] min-h-[42px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-bold rounded-2xl text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:bg-[#D1D5DB] disabled:text-white/90 disabled:cursor-not-allowed cursor-pointer shadow-xs transition-colors whitespace-nowrap"
                  >
                    <Award className="w-4 h-4 text-[#F5D68E]" />
                    <span>Complete Level (+{activeLesson.xpReward} XP)</span>
                  </button>
                )}
              </div>
            </div>
          </footer>
        )}

        {renderSubscriptionPopupModal()}
        {renderAccountModal()}
      </div>
      </ComingSoonOverlay>
    );
  }

  // ===========================================================================
  // VIEW 2: ARABIYATI-STYLE WINDING 100-LEVEL VISUAL ROADMAP (#interactive/<id>)
  // ===========================================================================
  if (displayedCourse) {
    const totalLessonsCount = orderedLessonsInCourse.length;
    const completedInCourse = orderedLessonsInCourse.filter((l) =>
      completedLessonIds.includes(l.id)
    ).length;
    const progressPct =
      totalLessonsCount > 0
        ? Math.round((completedInCourse / totalLessonsCount) * 100)
        : 0;

    const resumeLessonId = lastLessonByCourse[displayedCourse.id];
    const resumeLesson =
      (resumeLessonId &&
        orderedLessonsInCourse.find((l) => l.id === resumeLessonId)) ||
      orderedLessonsInCourse.find((l) => !completedLessonIds.includes(l.id)) ||
      orderedLessonsInCourse[0];

    // Group levels into the 10 Stages
    const levelsByStage = SPOKEN_ARABIC_STAGES.map((stage) => {
      const stageLevels = displayedCourse.levels.filter((lvl) => {
        const s =
          lvl.stageNumber ??
          Math.min(10, Math.floor((lvl.levelNumber - 1) / 20) + 1);
        return s === stage.stageNumber;
      });
      return { stage, levels: stageLevels };
    }).filter((grp) => grp.levels.length > 0);

    const visibleStages =
      activeStageFilter === 'all'
        ? levelsByStage
        : levelsByStage.filter((grp) => grp.stage.stageNumber === activeStageFilter);

    return (
      <ComingSoonOverlay
        active={Boolean(displayedCourse.comingSoon) && !isPageComingSoon}
        hasAdminAccess={hasAdminAccess}
        targetType="interactive"
        targetId={displayedCourse.id}
        targetLabel={displayedCourse.title}
        subtitle={`Upcoming Interactive App · ${displayedCourse.category || 'Learning App'}`}
        backLabel="Back to Learning Apps"
        onBack={() => {
          setActiveLessonId(null);
          onNavigate({ type: 'interactive' });
        }}
        browseLiveLabel="Book 2 Free Live Trials"
        onBrowseLive={() => onBookLiveTrial(displayedCourse.title)}
        onOpenAdmin={onOpenAdmin}
      >
        <div className="min-h-screen bg-[#F5F2EA] flex flex-col pb-24 lg:pb-14">
          <audio ref={audioElRef} className="hidden" preload="auto" />
        {/* Scroll-Up Revealed Top Bar -> Back to Learning App */}
        <div
          className={`fixed top-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#C28E2B]/40 shadow-sm transition-transform duration-200 ${
            showScrollUpBar ? 'translate-y-0' : '-translate-y-full pointer-events-none'
          }`}
        >
          <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setActiveLessonId(null);
                onNavigate({ type: 'interactive' });
              }}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--primary)] hover:text-[var(--primary-deep)] cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Learning App</span>
            </button>

            <span className="text-xs sm:text-sm font-bold text-[var(--foreground)] flex-1 min-w-0 text-center truncate px-2">
              {displayedCourse.title}
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleSoundMuted}
                aria-label={soundMuted ? 'Unmute app sounds' : 'Mute app sounds'}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--border)] bg-[#FAF9F5] flex items-center justify-center text-[var(--primary)] cursor-pointer"
              >
                {soundMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              {!hasActiveSubscription ? (
                <button
                  type="button"
                  onClick={() => openUpgradeModal(displayedCourse.id, resumeLesson)}
                  className="min-h-[40px] px-3 py-1.5 text-xs font-bold rounded-xl bg-[#FFF6DB] text-[#8C6218] border border-[#C28E2B]/50 hover:bg-[#F5E7BC] cursor-pointer whitespace-nowrap"
                >
                  Unlock {displayedCourse.levels.length} Levels
                </button>
              ) : (
                <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1 whitespace-nowrap">
                  <Crown className="w-3.5 h-3.5" />
                  <span>All Unlocked</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {authMessage && (
            <div className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary-tint)] px-4 py-3 text-xs sm:text-sm font-medium text-[var(--primary)]">
              {authMessage}
            </div>
          )}

          {/* Hero Progress Header Card */}
          <div className="rounded-3xl border border-[#C28E2B]/40 bg-white p-5 sm:p-7 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]/60">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setActiveLessonId(null);
                  onNavigate({ type: 'interactive' });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Learning App</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSoundMuted}
                  aria-label={soundMuted ? 'Unmute app sounds' : 'Mute app sounds'}
                  className="min-h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[#FAF9F5] inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] cursor-pointer"
                >
                  {soundMuted ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>Muted</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Sounds On</span>
                    </>
                  )}
                </button>
                {!hasActiveSubscription && (
                  <button
                    type="button"
                    onClick={() => openUpgradeModal(displayedCourse.id, resumeLesson)}
                    className="min-h-[36px] px-3 py-1 text-xs font-bold rounded-xl bg-[#FFF6DB] text-[#8C6218] border border-[#C28E2B]/50 hover:bg-[#F5E7BC] cursor-pointer whitespace-nowrap"
                  >
                    Unlock All {displayedCourse.levels.length} Levels
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-xs font-bold text-[#8C6218]">
                  {displayedCourse.levels.length} Levels · Beginner to Fluent Speaker
                </p>
                <div className="flex flex-wrap items-baseline gap-3">
                  <h1 className="text-2xl sm:text-3xl font-bold text-[var(--foreground)]">
                    {displayedCourse.title}
                  </h1>
                  <span lang="ar" className="font-naskh text-lg sm:text-xl text-[var(--primary)]">
                    {displayedCourse.arabicTitle}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                  {displayedCourse.summary}
                </p>
              </div>

              <div className="flex items-center justify-between md:flex-col md:items-end gap-2 bg-[#FAF9F5] md:bg-transparent p-3.5 md:p-0 rounded-2xl shrink-0">
                <div className="text-left md:text-right tabular-nums">
                  <p className="text-xs font-semibold text-[var(--muted-foreground)]">
                    Path Progress
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold text-[var(--primary)]">
                    {progressPct}%{' '}
                    <span className="text-xs font-semibold text-[#8C6218]">
                      ({completedInCourse}/{totalLessonsCount})
                    </span>
                  </p>
                </div>
                {resumeLesson && (
                  <button
                    type="button"
                    onClick={() => handleStartLesson(resumeLesson)}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>
                      {lastLessonByCourse[displayedCourse.id]
                        ? 'Resume Path'
                        : 'Start Level 1 Free'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="h-2 rounded-full bg-[#E6EFEA] overflow-hidden">
              <div
                className="h-full bg-[var(--primary)] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Stage Filter Strip */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setActiveStageFilter('all');
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                  activeStageFilter === 'all'
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[#FAF9F5] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]'
                }`}
              >
                All Stages (1–{displayedCourse.levels.length})
              </button>
              {SPOKEN_ARABIC_STAGES.map((st) => (
                <button
                  key={st.stageNumber}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setActiveStageFilter(st.stageNumber);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                    activeStageFilter === st.stageNumber
                      ? 'bg-[var(--primary)] text-white'
                      : 'bg-[#FAF9F5] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]'
                  }`}
                >
                  Stage {st.stageNumber} ({st.rangeLabel.replace('Levels ', 'L')})
                </button>
              ))}
            </div>
          </div>

          {/* Winding Stage Sections */}
          <div className="space-y-10">
            {visibleStages.map(({ stage, levels }) => {
              const stageLessons = levels.flatMap((l) => l.lessons);
              const stageDone = stageLessons.filter((l) =>
                completedLessonIds.includes(l.id)
              ).length;
              const stageArt =
                STAGE_ILLUSTRATION_IMAGES[((stage.stageNumber - 1) % 5) + 1] ||
                STAGE_ILLUSTRATION_IMAGES[1];

              return (
                <section
                  key={stage.stageNumber}
                  className="rounded-3xl border border-[#C28E2B]/35 bg-white overflow-hidden shadow-sm"
                >
                  {/* Illustrated Storybook Stage Header Banner */}
                  <div
                    className={`bg-gradient-to-r ${stage.accentBg} text-white p-5 sm:p-7 grid grid-cols-1 md:grid-cols-[1fr_220px] gap-5 items-center`}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#F5D68E]">
                        <span>{stage.rangeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {stageDone} / {stageLessons.length} completed
                        </span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold">{stage.title}</h2>
                      <p lang="ar" dir="rtl" className="font-naskh text-lg text-[#F5D68E]">
                        {stage.arabicTitle}
                      </p>
                      <p className="text-xs sm:text-sm text-white/90 leading-relaxed max-w-xl">
                        {stage.description}
                      </p>
                    </div>
                    <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-white/25 shadow-md">
                      <img
                        src={stageArt}
                        alt={stage.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  {/* Arabiyati-Inspired Winding S-Curve Milestone Path */}
                  <div className="px-4 sm:px-8 py-8 bg-gradient-to-b from-[#FAF9F5] to-white">
                    <div className="max-w-lg mx-auto flex flex-col items-center">
                      {levels.map((lvl, idxInStage) => {
                        const primaryLesson = lvl.lessons[0];
                        if (!primaryLesson) return null;

                        const isUnlocked =
                          primaryLesson.isFree || hasActiveSubscription;
                        const isCompleted = completedLessonIds.includes(
                          primaryLesson.id
                        );
                        const isLastVisited =
                          lastLessonByCourse[displayedCourse.id] ===
                          primaryLesson.id;

                        const offsetSm =
                          WINDING_OFFSETS_SM[idxInStage % WINDING_OFFSETS_SM.length];
                        const offsetMd =
                          WINDING_OFFSETS_MD[idxInStage % WINDING_OFFSETS_MD.length];

                        const nextOffsetMd =
                          idxInStage < levels.length - 1
                            ? WINDING_OFFSETS_MD[
                                (idxInStage + 1) % WINDING_OFFSETS_MD.length
                              ]
                            : offsetMd;

                        return (
                          <div
                            key={lvl.id}
                            className="w-full flex flex-col items-center"
                          >
                            {/* Winding Node Row */}
                            <div
                              className="flex flex-col items-center text-center transition-transform"
                              style={{
                                transform: `translateX(${
                                  typeof window !== 'undefined' &&
                                  window.innerWidth >= 640
                                    ? offsetMd
                                    : offsetSm
                                }px)`,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => handleStartLesson(primaryLesson)}
                                className="group flex flex-col items-center gap-2 cursor-pointer focus:outline-none"
                              >
                                <div className="relative">
                                  <div
                                    className={`w-[72px] h-[72px] sm:w-[80px] sm:h-[80px] rounded-full flex flex-col items-center justify-center transition-transform group-hover:scale-105 shadow-md border-4 ${
                                      isCompleted
                                        ? 'bg-emerald-600 border-emerald-200 text-white'
                                        : isUnlocked
                                        ? 'bg-gradient-to-br from-[#0B3B2E] to-[#1A634E] border-[#F5D68E] text-white'
                                        : 'bg-[#F3F4F6] border-[#D1D5DB] text-[#6B7280] group-hover:border-[#C28E2B]'
                                    } ${
                                      isLastVisited
                                        ? 'ring-4 ring-[#C28E2B]/45'
                                        : ''
                                    }`}
                                  >
                                    {isCompleted ? (
                                      <CheckCircle2 className="w-7 h-7" />
                                    ) : (
                                      <span className="text-lg sm:text-xl font-extrabold tabular-nums">
                                        {lvl.levelNumber}
                                      </span>
                                    )}
                                  </div>

                                  {/* Corner Status Mini Icon */}
                                  <span
                                    className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center border-2 border-white shadow ${
                                      isCompleted
                                        ? 'bg-[#C28E2B] text-white'
                                        : isUnlocked
                                        ? 'bg-[#F5D68E] text-[#0B3B2E]'
                                        : 'bg-[#374151] text-white'
                                    }`}
                                  >
                                    {isUnlocked ? (
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                    ) : (
                                      <Lock className="w-3.5 h-3.5" />
                                    )}
                                  </span>
                                </div>

                                <div className="max-w-[200px] sm:max-w-[240px] rounded-2xl bg-white/95 border border-[var(--border)] group-hover:border-[#C28E2B] px-3.5 py-2 shadow-xs">
                                  <p className="text-[11px] font-bold text-[#8C6218] tabular-nums">
                                    Level {lvl.levelNumber} ·{' '}
                                    {primaryLesson.isFree
                                      ? 'Free Starter'
                                      : isUnlocked
                                      ? 'Unlocked'
                                      : 'Locked'}
                                  </p>
                                  <p className="text-xs sm:text-sm font-bold text-[var(--foreground)] leading-snug">
                                    {lvl.title}
                                  </p>
                                  <p
                                    lang="ar"
                                    className="font-naskh text-sm text-[var(--primary)] mt-0.5"
                                  >
                                    {lvl.subtitle}
                                  </p>
                                </div>
                              </button>
                            </div>

                            {/* Curved Dotted Connector Path to Next Node */}
                            {idxInStage < levels.length - 1 && (
                              <svg
                                width="220"
                                height="34"
                                viewBox="0 0 220 34"
                                className="overflow-visible my-0.5"
                                aria-hidden="true"
                              >
                                <path
                                  d={`M ${110 + offsetMd * 0.72} 0 C ${
                                    110 + offsetMd * 0.72
                                  } 17, ${110 + nextOffsetMd * 0.72} 17, ${
                                    110 + nextOffsetMd * 0.72
                                  } 34`}
                                  fill="none"
                                  stroke={isCompleted ? '#059669' : '#C28E2B'}
                                  strokeOpacity={isUnlocked ? '0.65' : '0.35'}
                                  strokeWidth="3"
                                  strokeDasharray="6 6"
                                  strokeLinecap="round"
                                />
                              </svg>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          {/* 1-on-1 Live Teacher Companion Strip */}
          <div className="rounded-3xl bg-[var(--primary)] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <p className="text-xs font-bold text-[#F5D68E] inline-flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                <span>Practice Speaking With a Live Teacher</span>
              </p>
              <h3 className="text-lg sm:text-xl font-bold">
                Want 1-on-1 Live Arabic Speaking Practice Too?
              </h3>
              <p className="text-xs sm:text-sm text-[#E6EFEA]">
                Pair your {displayedCourse.levels.length}-level mobile app drills with 2 free 1-on-1 live conversation classes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onBookLiveTrial(displayedCourse.title);
              }}
              className="min-h-[48px] px-5 py-3 text-xs sm:text-sm font-semibold rounded-2xl bg-[#C28E2B] hover:bg-[#9E6E19] text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Book 2 Free Live Trials
            </button>
          </div>
        </div>

        {/* Sticky Mobile Bottom Action Bar */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[var(--border)] px-4 py-2.5 flex items-center justify-between gap-3">
          {!hasActiveSubscription ? (
            <>
              <button
                type="button"
                onClick={() => openUpgradeModal(displayedCourse.id, resumeLesson)}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold rounded-xl text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                <span>Unlock All {displayedCourse.levels.length} Levels</span>
              </button>
              {resumeLesson && (
                <button
                  type="button"
                  onClick={() => handleStartLesson(resumeLesson)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl text-white bg-[var(--primary)] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Start</span>
                </button>
              )}
            </>
          ) : (
            resumeLesson && (
              <button
                type="button"
                onClick={() => handleStartLesson(resumeLesson)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl text-white bg-[var(--primary)] cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Continue: {resumeLesson.title}</span>
              </button>
            )
          )}
        </div>

        {renderSubscriptionPopupModal()}
        {renderAccountModal()}
      </div>
      </ComingSoonOverlay>
    );
  }

  // ===========================================================================
  // VIEW 1: LEARNING APP CATALOG HOME (#interactive — ONLY LEARNING APP CARDS)
  // ===========================================================================
  const lastActiveCourseEntry = Object.entries(lastLessonByCourse)[0];
  const lastCourseObj = lastActiveCourseEntry
    ? courses.find((c) => c.id === lastActiveCourseEntry[0])
    : null;
  const lastLessonObj =
    lastCourseObj && lastActiveCourseEntry
      ? lastCourseObj.levels
          .flatMap((l) => l.lessons)
          .find((ls) => ls.id === lastActiveCourseEntry[1])
      : null;

  return (
    <div className="bg-[#F5F2EA] pb-16">
      <audio ref={audioElRef} className="hidden" preload="auto" />

      {/* Clean Learning App Catalog Header (Site Header & Footer remain visible on #interactive) */}
      <div className="bg-[var(--primary)] text-white border-b border-[#C28E2B]/35">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#F5D68E]">
                Alfurqan Interactive Learning Apps
              </p>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">
                Interactive Language &amp; Quran Learning Apps
              </h1>
              <p className="text-sm sm:text-base text-[#E6EFEA] leading-relaxed">
                Select any Learning App card below to launch its full distraction-free roadmap
                with stages, illustrated picture scenes, native Arabic voice audio, and speaking checks.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleSoundMuted}
                aria-label={soundMuted ? 'Unmute app sounds' : 'Mute app sounds'}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-[#F5D68E] cursor-pointer"
              >
                {soundMuted ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Sounds On</span>
                  </>
                )}
              </button>

              {learner ? (
                <div className="flex items-center gap-2.5 bg-white/10 rounded-xl px-3.5 py-2.5 text-xs">
                  <span className="font-bold">{learner.fullName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#F5D68E] tabular-nums">
                    {learner.interactiveXp || 0} XP
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthToken(null);
                      setLearner(null);
                      setHasActiveSubscription(false);
                    }}
                    className="ml-1 text-white/80 hover:text-white underline cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setAuthMode('login');
                    setAuthModalOpen(true);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[var(--primary)] text-xs font-bold hover:bg-[#FFFDF7] cursor-pointer whitespace-nowrap"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Learner Sign In</span>
                </button>
              )}

              {!hasActiveSubscription && (
                <button
                  type="button"
                  onClick={() => openUpgradeModal()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C28E2B] hover:bg-[#9E6E19] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>All-Access Pass</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {authMessage && (
          <div className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary-tint)] px-4 py-3 text-xs sm:text-sm font-medium text-[var(--primary)]">
            {authMessage}
          </div>
        )}

        {/* Resume Last Touched App Lesson */}
        {lastCourseObj && lastLessonObj && (
          <div className="rounded-2xl border border-[#C28E2B]/50 bg-[#FFFDF7] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[var(--primary)] text-[#F5D68E] flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#8C6218]">
                  Continue {lastCourseObj.title}
                </p>
                <p className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                  {lastLessonObj.title}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                const locked = !lastLessonObj.isFree && !hasActiveSubscription;
                if (locked) {
                  onNavigate({ type: 'interactive', courseId: lastCourseObj.id });
                  openUpgradeModal(lastCourseObj.id, lastLessonObj);
                } else {
                  queuedLessonIdRef.current = lastLessonObj.id;
                  onNavigate({ type: 'interactive', courseId: lastCourseObj.id });
                }
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Resume Now</span>
            </button>
          </div>
        )}

        {/* ONLY Learning App Cards Grid (Stages & Levels Appear After Clicking Into an App) */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                Choose a Learning App ({courses.length})
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)]">
                Tap Any Learning App to Open Its Stages &amp; Interactive Lessons
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course, idx) => {
              const totalLevels = course.totalLevelsCount ?? (course.levels?.length || 0);
              const allLessons = (course.levels || []).flatMap((l) => l.lessons || []);
              const doneCount = allLessons.filter((l) =>
                completedLessonIds.includes(l.id)
              ).length;
              const freeCount =
                course.freeLessonsCount ?? allLessons.filter((l) => l.isFree).length;
              const appArt =
                STAGE_ILLUSTRATION_IMAGES[(idx % 5) + 1] || STAGE_ILLUSTRATION_IMAGES[1];

              return (
                <article
                  key={course.id}
                  onClick={() => {
                    playTapSound();
                    setActiveStageFilter('all');
                    onNavigate({ type: 'interactive', courseId: course.id });
                  }}
                  className="group rounded-3xl border border-[#C28E2B]/40 bg-white overflow-hidden hover:border-[#C28E2B] hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/9] overflow-hidden relative bg-[#0B3B2E]">
                      <img
                        src={appArt}
                        alt={course.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute top-3 left-3 px-3 py-1 rounded-lg bg-[#08261E]/85 text-[#F5D68E] text-xs font-bold tabular-nums">
                        {totalLevels} Levels
                      </div>
                      <div
                        className={`absolute top-3 right-3 px-3 py-1 rounded-lg text-xs font-bold ${
                          course.comingSoon
                            ? 'bg-amber-400 text-[#08261E]'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {course.comingSoon
                          ? 'Coming Soon'
                          : freeCount > 0
                          ? `${freeCount} Free Starter`
                          : 'Levels 1–3 Free'}
                      </div>
                    </div>

                    <div className="p-6 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                          {course.category || 'Interactive App'}
                        </span>
                        <span
                          lang="ar"
                          dir="rtl"
                          className="font-naskh text-lg text-[var(--primary)]"
                        >
                          {course.arabicTitle}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                        {course.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed line-clamp-3">
                        {course.summary}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
                    <div className="text-xs text-[var(--muted-foreground)] tabular-nums">
                      {course.comingSoon ? (
                        <span className="font-bold text-[#8C6218]">Launching Soon</span>
                      ) : (
                        <>
                          <span className="font-bold text-[var(--primary)]">
                            {doneCount}/{allLessons.length}
                          </span>{' '}
                          completed
                        </>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                        course.comingSoon
                          ? 'bg-[#F5D68E] text-[#08261E] group-hover:bg-[#E7C26E]'
                          : 'bg-[var(--primary)] group-hover:bg-[var(--primary-deep)] text-white'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{course.comingSoon ? 'Launching Soon' : 'Open App'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Subscription Highlight Banner */}
        <div className="rounded-3xl border border-[#C28E2B]/40 bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Monthly &amp; Yearly All-Access Pass</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)]">
              Unlock All {flagshipLevelCount} Interactive Learning Levels in One Pass
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              Start Levels 1–3 completely free inside any Learning App, then unlock every stage
              monthly or yearly and pick up right where you paused.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openUpgradeModal()}
              className="min-h-[48px] inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-2xl text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] cursor-pointer whitespace-nowrap"
            >
              <Crown className="w-4 h-4 text-[#F5D68E]" />
              <span>
                {hasActiveSubscription
                  ? 'All-Access Pass Active'
                  : 'View Monthly & Yearly Plans'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onNavigate({ type: 'self-paced' });
              }}
              className="min-h-[48px] inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-2xl border border-[var(--border)] bg-white text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[var(--primary)]" />
              <span>Recorded Courses</span>
            </button>
          </div>
        </div>
      </div>

      {renderSubscriptionPopupModal()}
      {renderAccountModal()}
    </div>
  );
}
