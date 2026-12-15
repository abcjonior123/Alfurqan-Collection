import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  KeyRound,
  Lock,
  Play,
  PlayCircle,
  Video,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ACADEMY_BRAND_NAME,
  extractYouTubeVideoId,
  SEED_SELF_PACED_COURSES,
  type SelfPacedCourse,
} from '../data/catalogData';
import ComingSoonOverlay from './ComingSoonOverlay';
import type { PageRoute } from './Header';
import PayPalCheckoutCard from './PayPalCheckoutCard';
import { SmartBackBar } from './SmartNavigationControls';

interface SelfPacedCoursesPageProps {
  initialCourseId?: string;
  courses?: SelfPacedCourse[];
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
  onBookLiveTrial: () => void;
}

const CATEGORIES: ('All' | SelfPacedCourse['category'])[] = [
  'All',
  'Qaida & Reading',
  'Tajweed',
  'Iqra Series',
  'Arabic Grammar',
  'Spoken Arabic',
];

export default function SelfPacedCoursesPage({
  initialCourseId,
  courses,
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
}: SelfPacedCoursesPageProps) {
  const catalog = courses && courses.length > 0 ? courses : SEED_SELF_PACED_COURSES;
  const [selectedCategory, setSelectedCategory] = useState<'All' | SelfPacedCourse['category']>('All');

  // Player state when viewing a specific self-paced course
  const [activeCourseDetail, setActiveCourseDetail] = useState<SelfPacedCourse | null>(null);
  const [courseUnlocked, setCourseUnlocked] = useState(false);
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);
  const [showCheckout, setShowCheckout] = useState(false);
  const [justPurchasedPortalReady, setJustPurchasedPortalReady] = useState(false);

  // Order Ref + Email quick unlock (for guest PayPal buyers)
  const [showOrderUnlock, setShowOrderUnlock] = useState(false);
  const [unlockOrderRef, setUnlockOrderRef] = useState('');
  const [unlockEmail, setUnlockEmail] = useState('');
  const [unlockError, setUnlockError] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [initialCourseId]);

  const loadCourseAccess = async (
    courseId: string,
    orderRef = '',
    email = '',
    overrideToken?: string
  ) => {
    try {
      const qs = new URLSearchParams();
      if (orderRef) qs.set('orderRef', orderRef);
      if (email) qs.set('email', email);
      const headers: Record<string, string> = {};
      const effectiveToken = overrideToken || portalToken;
      if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;
      const resp = await fetch(
        `/api/self-paced/${encodeURIComponent(courseId)}/lessons?${qs.toString()}`,
        { headers }
      );
      const data = (await resp.json()) as {
        ok?: boolean;
        unlocked?: boolean;
        completedLessonIds?: string[];
        course?: SelfPacedCourse;
      };
      if (resp.ok && data.ok && data.course) {
        setActiveCourseDetail(data.course);
        setCourseUnlocked(Boolean(data.unlocked));
        setCompletedLessonIds(data.completedLessonIds || []);
        setActiveLessonIndex(0);
      } else {
        const fallback = catalog.find((c) => c.id === courseId) || null;
        setActiveCourseDetail(fallback);
        setCourseUnlocked(Boolean(fallback && fallback.priceUsd <= 0));
      }
    } catch {
      const fallback = catalog.find((c) => c.id === courseId) || null;
      setActiveCourseDetail(fallback);
    }
  };

  useEffect(() => {
    if (initialCourseId) {
      loadCourseAccess(initialCourseId);
      setShowCheckout(false);
    } else {
      setActiveCourseDetail(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCourseId, portalToken]);

  const filteredCatalog = useMemo(
    () =>
      selectedCategory === 'All'
        ? catalog
        : catalog.filter((c) => c.category === selectedCategory),
    [catalog, selectedCategory]
  );

  const handleVerifyOrderAccess = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeCourseDetail) return;
    setUnlockError('');
    await loadCourseAccess(
      activeCourseDetail.id,
      unlockOrderRef.trim(),
      unlockEmail.trim()
    );
    // Re-check immediately via API response
    const qs = new URLSearchParams({
      orderRef: unlockOrderRef.trim(),
      email: unlockEmail.trim(),
    });
    const resp = await fetch(
      `/api/self-paced/${encodeURIComponent(activeCourseDetail.id)}/lessons?${qs.toString()}`
    );
    const data = (await resp.json()) as { unlocked?: boolean };
    if (!data.unlocked) {
      setUnlockError(
        'No verified payment matched that Order ID and email yet. If you just paid, Admin verification activates access shortly.'
      );
    } else {
      setShowOrderUnlock(false);
    }
  };

  const handleToggleLessonDone = async (lessonId: string) => {
    if (!portalToken) return;
    const currentlyDone = completedLessonIds.includes(lessonId);
    const resp = await fetch('/api/self-paced/progress', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${portalToken}`,
      },
      body: JSON.stringify({ lessonId, completed: !currentlyDone }),
    });
    const data = (await resp.json()) as {
      ok?: boolean;
      completedLessonIds?: string[];
    };
    if (resp.ok && data.ok && data.completedLessonIds) {
      setCompletedLessonIds(data.completedLessonIds);
    }
  };

  // COURSE PLAYER VIEW
  if (initialCourseId && activeCourseDetail) {
    const lessons = activeCourseDetail.lessons;
    const currentLesson = lessons[activeLessonIndex] || lessons[0];
    const canWatchCurrent = Boolean(
      currentLesson && (courseUnlocked || currentLesson.isFreePreview)
    );
    const ytId =
      canWatchCurrent && currentLesson
        ? extractYouTubeVideoId(currentLesson.videoUrl)
        : null;

    return (
      <ComingSoonOverlay
        active={Boolean(activeCourseDetail.comingSoon) && !isPageComingSoon}
        hasAdminAccess={hasAdminAccess}
        targetType="self-paced"
        targetId={activeCourseDetail.id}
        targetLabel={activeCourseDetail.title}
        subtitle={`Upcoming Recorded Course · ${activeCourseDetail.category}`}
        backLabel="Back to Recorded Courses"
        onBack={() => onNavigate({ type: 'self-paced' })}
        browseLiveLabel="Explore Live 1-on-1 Courses"
        onBrowseLive={() => onNavigate({ type: 'live-courses' })}
        onOpenAdmin={onOpenAdmin}
      >
        <div className="bg-[var(--background)] min-h-screen py-10 lg:py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <SmartBackBar
              label="Back to Recorded Courses"
              onBack={() => onNavigate({ type: 'self-paced' })}
            />

          {/* Course Title Banner */}
          <div className="rounded-2xl bg-[var(--primary)] text-white p-6 sm:p-8 border border-[#C28E2B]/40 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold text-[#F5D68E]">
                Self-Paced Recorded Course · {activeCourseDetail.category} ·{' '}
                {activeCourseDetail.level}
              </p>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold text-white">
                {activeCourseDetail.title}
              </h1>
              <p className="mt-2 text-sm text-white/80 leading-relaxed">
                {activeCourseDetail.shortDescription}
              </p>
              <p lang="ar" className="mt-2 font-uthmani text-xl text-[#F5D68E]">
                {activeCourseDetail.arabicAccent}
              </p>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
              {courseUnlocked ? (
                <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold bg-[#F5D68E] text-[#08261E] rounded-xl">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Full Course Unlocked</span>
                </span>
              ) : (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-[#F5D68E] tabular-nums">
                      ${activeCourseDetail.priceUsd}
                    </span>
                    <span className="text-xs text-white/75">
                      One-time Lifetime Access
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCheckout((v) => !v)}
                    className="px-5 py-2.5 text-sm font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    Enroll &amp; Unlock All {lessons.length} Lessons
                  </button>
                </>
              )}
            </div>
          </div>

          {showCheckout && !courseUnlocked && (
            <PayPalCheckoutCard
              itemType="self-paced-course"
              itemId={activeCourseDetail.id}
              itemTitle={activeCourseDetail.title}
              amountUsd={activeCourseDetail.priceUsd}
              authToken={portalToken}
              paypalClientId={paypalClientId}
              paypalBusinessEmail={paypalBusinessEmail}
              paypalMeHandle={paypalMeHandle}
              paypalSandbox={paypalSandbox}
              onPaymentSuccess={({ payment, token }) => {
                if (token) {
                  onPortalAuthenticated?.(token);
                  setJustPurchasedPortalReady(true);
                }
                if (payment.status === 'Paid · Verified') {
                  loadCourseAccess(
                    activeCourseDetail.id,
                    payment.referenceId,
                    payment.payerEmail,
                    token || undefined
                  );
                }
              }}
            />
          )}

          {justPurchasedPortalReady && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-emerald-950">
                <p className="font-bold">
                  Portal Access Ready — Login Credentials Emailed
                </p>
                <p className="text-emerald-800">
                  You have been automatically signed into your Student Portal where all Academy courses, ebooks, and learning apps are available.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'portal' })}
                className="px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
              >
                Open Student Portal
              </button>
            </div>
          )}

          {/* Video Theater + Curriculum Sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-5">
              <div className="rounded-2xl overflow-hidden border border-[var(--border)] bg-white shadow-sm">
                <div className="aspect-video bg-[#08261E] flex items-center justify-center">
                  {canWatchCurrent && currentLesson ? (
                    ytId ? (
                      <iframe
                        title={currentLesson.title}
                        src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    ) : (
                      <div className="p-8 text-center text-white space-y-3 max-w-lg">
                        <PlayCircle
                          className="w-12 h-12 text-[#F5D68E] mx-auto"
                          aria-hidden="true"
                        />
                        <span className="inline-block text-xs font-bold text-[#F5D68E] uppercase">
                          {currentLesson.isFreePreview ? 'Free Preview Lesson' : 'Enrolled Lesson'}
                        </span>
                        <h2 className="text-xl font-bold text-white">
                          {currentLesson.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                          {currentLesson.summary}
                        </p>
                        {currentLesson.videoUrl && (
                          <a
                            href={currentLesson.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>Open Recorded Lesson Video</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    )
                  ) : (
                    <div className="p-8 text-center text-white space-y-3 max-w-md">
                      <Lock className="w-11 h-11 text-[#F5D68E] mx-auto" />
                      <h2 className="text-xl font-bold text-white">
                        Full Enrollment Required for This Lesson
                      </h2>
                      <p className="text-xs sm:text-sm text-white/80">
                        Preview Lesson 01 freely, or enroll via PayPal to unlock all{' '}
                        {lessons.length} modules with lifetime access.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowCheckout(true)}
                        className="px-5 py-2.5 text-sm font-bold text-[#08261E] bg-[#FFC439] rounded-xl cursor-pointer"
                      >
                        Unlock Course (${activeCourseDetail.priceUsd} USD)
                      </button>
                    </div>
                  )}
                </div>

                {currentLesson && (
                  <div className="p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#8C6218]">
                        {currentLesson.isFreePreview ? 'Free Preview · ' : ''}
                        Duration: {currentLesson.duration}
                      </span>
                      {portalToken && canWatchCurrent && (
                        <button
                          type="button"
                          onClick={() => handleToggleLessonDone(currentLesson.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                            completedLessonIds.includes(currentLesson.id)
                              ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                              : 'bg-white text-[var(--primary)] border-[var(--primary)]/40'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {completedLessonIds.includes(currentLesson.id)
                              ? 'Completed'
                              : 'Mark Lesson Completed'}
                          </span>
                        </button>
                      )}
                    </div>
                    <h2 className="text-lg sm:text-xl font-bold text-[var(--foreground)]">
                      {currentLesson.title}
                    </h2>
                    <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                      {currentLesson.summary}
                    </p>
                  </div>
                )}
              </div>

              {/* Outcomes */}
              <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-3">
                <h3 className="text-base font-bold text-[var(--foreground)]">
                  What You Will Master in This Course
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeCourseDetail.outcomes.map((out) => (
                    <li
                      key={out}
                      className="flex items-start gap-2 text-xs sm:text-sm text-[#374151]"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
                      <span>{out}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right Curriculum Modules Sidebar */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--foreground)]">
                    Course Modules ({lessons.length})
                  </h3>
                  {!courseUnlocked && (
                    <button
                      type="button"
                      onClick={() => setShowOrderUnlock((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Unlock Order</span>
                    </button>
                  )}
                </div>

                {showOrderUnlock && !courseUnlocked && (
                  <form
                    onSubmit={handleVerifyOrderAccess}
                    className="rounded-xl border border-[#EBD7A7] bg-[#FFFDF8] p-3.5 space-y-2.5 text-xs"
                  >
                    <p className="font-semibold text-[#8C6218]">
                      Already paid via PayPal? Enter your Order Reference &amp; Email:
                    </p>
                    <input
                      type="text"
                      required
                      value={unlockOrderRef}
                      onChange={(e) => setUnlockOrderRef(e.target.value)}
                      placeholder="AFQ-PAY-123456"
                      className="w-full px-3 py-1.5 rounded-lg border border-[var(--input)] bg-white"
                    />
                    <input
                      type="email"
                      required
                      value={unlockEmail}
                      onChange={(e) => setUnlockEmail(e.target.value)}
                      placeholder="Your email"
                      className="w-full px-3 py-1.5 rounded-lg border border-[var(--input)] bg-white"
                    />
                    {unlockError && <p className="text-red-700">{unlockError}</p>}
                    <button
                      type="submit"
                      className="w-full py-1.5 font-semibold text-white bg-[var(--primary)] rounded-lg cursor-pointer"
                    >
                      Verify &amp; Unlock
                    </button>
                  </form>
                )}

                <div className="space-y-2">
                  {lessons.map((lesson, idx) => {
                    const isSelected = idx === activeLessonIndex;
                    const accessible = courseUnlocked || lesson.isFreePreview;
                    const isDone = completedLessonIds.includes(lesson.id);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => setActiveLessonIndex(idx)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                          isSelected
                            ? 'bg-[var(--primary-tint)] border-[var(--primary)]/50'
                            : 'bg-[var(--background)] border-[var(--border)] hover:border-[var(--primary)]/30'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
                        ) : accessible ? (
                          <PlayCircle className="w-4 h-4 text-[#8C6218] shrink-0 mt-0.5" />
                        ) : (
                          <Lock className="w-4 h-4 text-[var(--muted-foreground)] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[var(--foreground)] leading-snug">
                            {lesson.title}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
                            <span>{lesson.duration}</span>
                            {lesson.isFreePreview && !courseUnlocked && (
                              <span className="text-[#8C6218] font-semibold">
                                Free Preview
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-2.5">
                <p className="text-xs font-bold text-[#8C6218]">
                  Prefer Live 1-on-1 Coaching?
                </p>
                <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                  Pair your recorded course with live weekly 1-on-1 feedback from an
                  Alfurqan Academy teacher.
                </p>
                <button
                  type="button"
                  onClick={onBookLiveTrial}
                  className="w-full py-2 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/35 rounded-xl hover:bg-[var(--secondary)] cursor-pointer"
                >
                  Book 2 Free Live Trial Classes
                </button>
              </div>
            </aside>
          </div>
        </div>
      </div>
      </ComingSoonOverlay>
    );
  }

  // RECORDED COURSES CATALOG VIEW
  return (
    <div className="bg-[var(--background)] min-h-screen">
      <section className="bg-white border-b border-[var(--border)] pt-8 pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SmartBackBar
            label="Back to Home"
            onBack={() => onNavigate({ type: 'home' }, 'top')}
          />

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
                {ACADEMY_BRAND_NAME} · Ready-Made Video Courses
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--primary)]">
                Self-Paced Recorded{' '}
                <span className="text-[var(--gold-heading)]">Quran &amp; Arabic Courses</span>
              </h1>
              <p className="mt-3 text-base sm:text-lg text-[var(--muted-foreground)] leading-relaxed">
                Enroll once and study anytime at your own pace—complete Noorani Qaida,
                Quran Reading With Tajweed, Iqra Books 1–6, Arabic Grammar, and Spoken
                Arabic video modules.
              </p>
            </div>

            {/* Live vs Recorded Clear Contrast Card */}
            <div className="rounded-2xl border border-[#C28E2B]/40 bg-[#FFFDF8] p-4 max-w-sm shrink-0">
              <div className="flex items-center gap-2 text-xs font-bold text-[#8C6218]">
                <Video className="w-4 h-4" />
                <span>Looking for a Personal Live Tutor?</span>
              </div>
              <p className="mt-1 text-xs text-[#374151]">
                We offer both: learn independently here with pre-recorded lessons, or join
                our 1-on-1 live classes on Zoom/Meet.
              </p>
              <button
                type="button"
                onClick={onBookLiveTrial}
                className="mt-2.5 text-xs font-bold text-[var(--primary)] underline cursor-pointer"
              >
                Switch to Live 1-on-1 Trial Booking →
              </button>
            </div>
          </div>

          {/* Category Filter */}
          <div className="mt-7 flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {cat === 'All' ? 'All Recorded Courses' : cat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCatalog.map((course) => (
            <article
              key={course.id}
              className="rounded-2xl border border-[var(--border)] bg-white overflow-hidden flex flex-col justify-between shadow-sm hover:border-[#C28E2B]/70 transition-colors"
            >
              <div>
                <div className="p-6 bg-[var(--primary)] text-white border-b-4 border-[#C28E2B]">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#F5D68E]">
                    <span className="uppercase tracking-wider">{course.category}</span>
                    {course.comingSoon ? (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                        Upcoming · Coming Soon
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {course.lessons.length} Lessons
                      </span>
                    )}
                  </div>
                  <p
                    lang="ar"
                    className="mt-2 font-uthmani text-xl text-[#F5D68E] text-right"
                  >
                    {course.arabicAccent}
                  </p>
                  <h2 className="mt-2 text-xl font-bold text-white leading-snug">
                    {course.title}
                  </h2>
                  <p className="mt-1 text-xs text-white/75">{course.totalDuration}</p>
                </div>

                <div className="p-6 space-y-3">
                  <p className="text-xs font-semibold text-[#8C6218]">
                    {course.level} · {course.instructor}
                  </p>
                  <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                    {course.shortDescription}
                  </p>
                  <ul className="space-y-1.5 pt-1">
                    {course.outcomes.slice(0, 3).map((outcome) => (
                      <li
                        key={outcome}
                        className="flex items-start gap-2 text-xs text-[#374151]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--primary)] shrink-0 mt-0.5" />
                        <span>{outcome}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-6 pt-4 border-t border-[var(--border)] bg-[#FAFBF9] flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-[var(--primary)] tabular-nums">
                      ${course.priceUsd}
                    </span>
                    {course.compareAtUsd && (
                      <span className="text-xs line-through text-[var(--muted-foreground)]">
                        ${course.compareAtUsd}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[var(--muted-foreground)]">
                    {course.comingSoon ? 'Launching Soon · Waitlist Open' : 'PayPal One-Time · Lifetime Access'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ type: 'self-paced', courseId: course.id })
                  }
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl cursor-pointer whitespace-nowrap ${
                    course.comingSoon
                      ? 'text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E]'
                      : 'text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)]'
                  }`}
                >
                  <span>{course.comingSoon ? 'Launching Soon' : 'Start / Preview'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
