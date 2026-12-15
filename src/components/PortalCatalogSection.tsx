import {
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  PlayCircle,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TuitionPlan } from '../data/academyData';
import type { EbookItem, SelfPacedCourse } from '../data/catalogData';
import type { AppSubscriptionPlan, InteractiveCourse } from '../data/interactiveCoursesData';
import { resolveClassroomHref } from '../utils/classroomLinks';
import type { PageRoute } from './Header';
import PayPalCheckoutCard from './PayPalCheckoutCard';
import type { ClassSchedule, PublicPortalUser } from './PortalPage';

export type CatalogSectionKind =
  | 'live-classes'
  | 'recorded-courses'
  | 'learning-app'
  | 'ebooks';

export interface PortalCatalogPayload {
  selfPacedCourses: SelfPacedCourse[];
  ebooks: EbookItem[];
  appSubscriptionPlans: AppSubscriptionPlan[];
  interactiveCourses: InteractiveCourse[];
  livePlans: TuitionPlan[];
  paymentConfig?: {
    paypalClientId?: string;
    paypalBusinessEmail?: string;
    paypalMeHandle?: string;
    paypalSandbox?: boolean;
  };
}

interface PortalCatalogSectionProps {
  section: CatalogSectionKind;
  role: 'student' | 'parent';
  user: PublicPortalUser;
  childrenList?: PublicPortalUser[];
  initialChildFilterId?: string;
  schedules: ClassSchedule[];
  availablePlans: TuitionPlan[];
  catalog?: PortalCatalogPayload;
  enrolledCourses: SelfPacedCourse[];
  token: string;
  paypalClientId?: string;
  paypalBusinessEmail?: string;
  paypalMeHandle?: string;
  paypalSandbox?: boolean;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onOpenSelfPacedCourse?: (courseId: string) => void;
  onRefreshPortal: () => Promise<void>;
  onStatusMessage: (message: string) => void;
}

function safeDownloadHref(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^\/api\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed)) return trimmed;
  return resolveClassroomHref(trimmed);
}

function planNameMatches(userPlanName: string | undefined, plan: TuitionPlan): boolean {
  if (!userPlanName) return false;
  const lower = userPlanName.toLowerCase();
  return lower.includes(plan.name.toLowerCase());
}

export default function PortalCatalogSection({
  section,
  role,
  user,
  childrenList = [],
  initialChildFilterId = 'all',
  schedules,
  availablePlans,
  catalog,
  enrolledCourses,
  token,
  paypalClientId,
  paypalBusinessEmail,
  paypalMeHandle,
  paypalSandbox,
  onNavigate,
  onOpenSelfPacedCourse,
  onRefreshPortal,
  onStatusMessage,
}: PortalCatalogSectionProps) {
  const [targetChildId, setTargetChildId] = useState<string>(() => {
    if (role === 'student') return user.id;
    if (initialChildFilterId && initialChildFilterId !== 'all') return initialChildFilterId;
    return childrenList[0]?.id || user.id;
  });

  useEffect(() => {
    if (role === 'student') {
      setTargetChildId(user.id);
    } else if (initialChildFilterId && initialChildFilterId !== 'all') {
      setTargetChildId(initialChildFilterId);
    } else if (childrenList.length > 0 && !childrenList.some((c) => c.id === targetChildId) && targetChildId !== user.id) {
      setTargetChildId(childrenList[0].id);
    }
  }, [role, user.id, initialChildFilterId, childrenList, targetChildId]);

  const [checkoutItem, setCheckoutItem] = useState<{
    itemType: 'tuition' | 'self-paced-course' | 'app-subscription' | 'ebook';
    itemId: string;
    itemTitle: string;
    amountUsd: number;
  } | null>(null);
  const [claimingFreeEbookId, setClaimingFreeEbookId] = useState<string | null>(null);

  const payCfg = catalog?.paymentConfig;
  const resolvedPaypalClientId = payCfg?.paypalClientId || paypalClientId;
  const resolvedPaypalEmail = payCfg?.paypalBusinessEmail || paypalBusinessEmail;
  const resolvedPaypalMe = payCfg?.paypalMeHandle || paypalMeHandle;
  const resolvedPaypalSandbox = payCfg?.paypalSandbox ?? paypalSandbox;

  // Family accounts whose entitlements count as purchased in this view
  const accountPool: PublicPortalUser[] =
    role === 'student' ? [user] : [...childrenList, user];
  const selectedBeneficiary =
    accountPool.find((acc) => acc.id === targetChildId) || childrenList[0] || user;

  const handleClaimFreeEbook = async (ebook: EbookItem) => {
    if (!token) return;
    setClaimingFreeEbookId(ebook.id);
    onStatusMessage('');
    try {
      const res = await fetch('/api/ebooks/claim-free', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ebookId: ebook.id,
          studentId: selectedBeneficiary.id,
          fullName: selectedBeneficiary.fullName || user.fullName,
          email: user.email,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusMessage(data.error || 'Could not add free ebook.');
        return;
      }
      await onRefreshPortal();
      onStatusMessage(
        `"${ebook.title}" added to ${
          role === 'parent' ? `${selectedBeneficiary.fullName}'s` : 'your'
        } Ebook library.`
      );
    } catch {
      onStatusMessage('Network error adding free ebook.');
    } finally {
      setClaimingFreeEbookId(null);
    }
  };

  const beneficiaryBanner =
    role === 'parent' && accountPool.length > 0 ? (
      <div className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6218]">
            Family Catalog Account
          </p>
          <p className="text-xs text-[var(--muted-foreground)]">
            Purchases &amp; new enrollments will unlock for the selected account below:
          </p>
        </div>
        <select
          value={selectedBeneficiary.id}
          onChange={(e) => {
            setTargetChildId(e.target.value);
            setCheckoutItem(null);
          }}
          className="px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--input)] bg-white text-[var(--foreground)]"
        >
          {childrenList.map((ch) => (
            <option key={ch.id} value={ch.id}>
              Child: {ch.fullName}
            </option>
          ))}
          <option value={user.id}>Parent Account ({user.fullName})</option>
        </select>
      </div>
    ) : null;

  const checkoutModalPanel = checkoutItem ? (
    <div className="rounded-2xl border-2 border-[#C28E2B] bg-[#FFFDF7] p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
            Instant Portal Unlock · {selectedBeneficiary.fullName}
          </p>
          <h3 className="text-lg font-bold text-[var(--foreground)]">
            Complete Purchase: {checkoutItem.itemTitle}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setCheckoutItem(null)}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-[var(--border)] rounded-lg cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>
      <PayPalCheckoutCard
        itemType={checkoutItem.itemType}
        itemId={checkoutItem.itemId}
        itemTitle={checkoutItem.itemTitle}
        amountUsd={checkoutItem.amountUsd}
        studentId={selectedBeneficiary.id}
        defaultPayerName={user.fullName}
        defaultPayerEmail={user.email}
        authToken={token}
        paypalClientId={resolvedPaypalClientId}
        paypalBusinessEmail={resolvedPaypalEmail}
        paypalMeHandle={resolvedPaypalMe}
        paypalSandbox={resolvedPaypalSandbox}
        onPaymentSuccess={() => {
          const title = checkoutItem.itemTitle;
          setCheckoutItem(null);
          onStatusMessage(`${title} unlocked cleanly for ${selectedBeneficiary.fullName}!`);
          void onRefreshPortal();
        }}
      />
    </div>
  ) : null;

  // =========================================================================
  // 1. LIVE 1-ON-1 CLASSES SECTION
  // =========================================================================
  if (section === 'live-classes') {
    const livePlans = catalog?.livePlans || availablePlans;
    const activeEnrolledAccounts = accountPool.filter((acc) => {
      const hasSchedule = schedules.some((s) => s.studentId === acc.id && s.active !== false);
      const hasPaidStatus =
        acc.tuitionStatus === 'Active · Paid' || acc.tuitionStatus === 'Trial Active';
      const hasLivePlan =
        Boolean(acc.tuitionPlanName) &&
        acc.tuitionPlanName !== 'Digital Access & Academy Membership';
      return hasSchedule || (acc.role === 'student' && (hasPaidStatus || hasLivePlan));
    });

    const availableToBuyPlans: TuitionPlan[] = [];
    const purchasedLivePlans: TuitionPlan[] = [];

    for (const plan of livePlans) {
      const ownedBySomeAccount = activeEnrolledAccounts.some((acc) =>
        planNameMatches(acc.tuitionPlanName, plan)
      );
      if (ownedBySomeAccount) {
        purchasedLivePlans.push(plan);
      } else {
        availableToBuyPlans.push(plan);
      }
    }

    return (
      <div className="space-y-6">
        {beneficiaryBanner}
        {checkoutModalPanel}

        {/* TOP SECTION: PURCHASED / ACTIVE LIVE PROGRAMS */}
        <div className="rounded-2xl border-2 border-[var(--primary)]/35 bg-[#F8FCF9] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Active &amp; Purchased Live Programs
              </p>
              <h2 className="text-xl font-bold text-[var(--foreground)]">
                Your Enrolled Live 1-on-1 Classes ({activeEnrolledAccounts.length})
              </h2>
            </div>
          </div>

          {activeEnrolledAccounts.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              No active Live 1-on-1 plan enrolled yet. Choose a live schedule plan below to begin
              live classes with a dedicated teacher.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeEnrolledAccounts.map((acc) => {
                const accSchedules = schedules.filter(
                  (s) => s.studentId === acc.id && s.active !== false
                );
                const matchingPlan = purchasedLivePlans.find((p) =>
                  planNameMatches(acc.tuitionPlanName, p)
                );
                const renewUsd =
                  acc.customMonthlyFeeUsd && acc.customMonthlyFeeUsd > 0
                    ? acc.customMonthlyFeeUsd
                    : matchingPlan?.baseMonthlyUsd30 || 45;
                return (
                  <div
                    key={acc.id}
                    className="rounded-xl border border-[var(--primary)]/30 bg-white p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--foreground)]">
                          {acc.fullName}
                        </span>
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-[#EEF7F3] text-[var(--primary)] border border-[var(--primary)]/20">
                          {acc.tuitionStatus || 'Active'}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[var(--primary)]">
                        {acc.tuitionPlanName || matchingPlan?.name || 'Live 1-on-1 Program'}
                      </h3>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {acc.courseTitle || '1-on-1 Quran & Tajweed'} ·{' '}
                        {accSchedules.length > 0
                          ? `${accSchedules.length} Active Weekly Slot${accSchedules.length > 1 ? 's' : ''}`
                          : 'Schedule ready'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
                      {acc.permanentMeetingCode && (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({
                              type: 'classroom',
                              roomCode: acc.permanentMeetingCode!,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Enter Live Studio</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setTargetChildId(acc.id);
                          setCheckoutItem({
                            itemType: 'tuition',
                            itemId: matchingPlan?.id || 'custom-renewal',
                            itemTitle: `${acc.tuitionPlanName || 'Monthly Live Tuition'} — ${acc.fullName}`,
                            amountUsd: renewUsd,
                          });
                        }}
                        className="px-3.5 py-2 text-xs font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl cursor-pointer"
                      >
                        Renew / Pay Tuition (${renewUsd})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* BOTTOM SECTION: OTHER AVAILABLE LIVE PLANS */}
        {availableToBuyPlans.length > 0 && (
          <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                Other Live Class Plans
              </p>
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Available Live 1-on-1 Plans to Enroll or Upgrade
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {availableToBuyPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-[var(--foreground)]">{plan.name}</h4>
                      <span className="text-sm font-bold text-[var(--primary)] tabular-nums">
                        ${plan.baseMonthlyUsd30}/mo
                      </span>
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {plan.classesPerWeek} Live 1-on-1 Classes / Week · Dedicated Ustadha / Ustadh
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCheckoutItem({
                        itemType: 'tuition',
                        itemId: plan.id,
                        itemTitle: `${plan.name} (${plan.classesPerWeek} Days/Week Live 1-on-1)`,
                        amountUsd: plan.baseMonthlyUsd30,
                      })
                    }
                    className="px-3.5 py-2 text-xs font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl cursor-pointer"
                  >
                    Enroll {role === 'parent' ? `for ${selectedBeneficiary.fullName}` : ''} (${plan.baseMonthlyUsd30})
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. RECORDED SELF-PACED COURSES SECTION
  // =========================================================================
  if (section === 'recorded-courses') {
    const allCourses = catalog?.selfPacedCourses || enrolledCourses;
    const completedSet = new Set(selectedBeneficiary.completedLessonIds || user.completedLessonIds || []);

    const purchasedCoursesWithOwners = allCourses
      .map((course) => {
        const owners = accountPool.filter((acc) =>
          (acc.enrolledSelfPacedIds || []).includes(course.id)
        );
        return { course, owners };
      })
      .filter((item) => item.owners.length > 0);

    const purchasedIds = new Set(purchasedCoursesWithOwners.map((x) => x.course.id));
    const unpurchasedCourses = allCourses.filter((c) => !purchasedIds.has(c.id));

    return (
      <div className="space-y-6">
        {beneficiaryBanner}
        {checkoutModalPanel}

        {/* TOP SECTION: ALREADY PURCHASED RECORDED COURSES */}
        <div className="rounded-2xl border-2 border-[var(--primary)]/35 bg-[#F8FCF9] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Already Purchased · Ready to Watch
              </p>
              <h2 className="text-xl font-bold text-[var(--foreground)]">
                My Purchased Recorded Courses ({purchasedCoursesWithOwners.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'self-paced' })}
              className="text-xs sm:text-sm font-semibold text-[#8C6218] hover:underline cursor-pointer"
            >
              Open Full Course Store →
            </button>
          </div>

          {purchasedCoursesWithOwners.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              No recorded courses purchased yet. Browse our available recorded video courses below.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {purchasedCoursesWithOwners.map(({ course, owners }) => {
                const doneCount = course.lessons.filter((l) => completedSet.has(l.id)).length;
                const percent =
                  course.lessons.length > 0
                    ? Math.round((doneCount / course.lessons.length) * 100)
                    : 0;
                return (
                  <div
                    key={course.id}
                    className="rounded-xl border border-[var(--primary)]/30 bg-white p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                        <span className="text-[#8C6218]">{course.category}</span>
                        <span className="px-2 py-0.5 rounded-md font-bold bg-[#EEF7F3] text-[var(--primary)] tabular-nums">
                          Purchased ✓ · {doneCount}/{course.lessons.length} ({percent}%)
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[var(--foreground)]">
                        {course.title}
                      </h3>
                      {role === 'parent' && (
                        <p className="text-[11px] font-medium text-[var(--primary)]">
                          Unlocked for: {owners.map((o) => o.fullName).join(', ')}
                        </p>
                      )}
                      <p className="text-xs text-[var(--muted-foreground)] line-clamp-2">
                        {course.shortDescription}
                      </p>
                      <div className="h-2 rounded-md bg-[var(--secondary)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--primary)]"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenSelfPacedCourse
                          ? onOpenSelfPacedCourse(course.id)
                          : onNavigate({ type: 'self-paced', courseId: course.id })
                      }
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Open Course Player</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* BOTTOM SECTION: OTHER RECORDED COURSES AVAILABLE TO BUY */}
        {unpurchasedCourses.length > 0 && (
          <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                Explore More Recorded Video Courses
              </p>
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Other Self-Paced Courses Available to Purchase ({unpurchasedCourses.length})
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {unpurchasedCourses.map((course) => (
                <div
                  key={course.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span className="text-[#8C6218]">{course.category}</span>
                      <span className="px-2 py-0.5 rounded-md font-bold bg-[#FFF5DF] text-[#8C6218] tabular-nums">
                        ${course.priceUsd} USD
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-[var(--foreground)]">{course.title}</h4>
                    <p className="text-xs text-[var(--muted-foreground)] line-clamp-2">
                      {course.shortDescription}
                    </p>
                  </div>
                  {course.comingSoon ? (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-500 bg-slate-100 rounded-xl"
                    >
                      Coming Soon
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCheckoutItem({
                            itemType: 'self-paced-course',
                            itemId: course.id,
                            itemTitle: course.title,
                            amountUsd: course.priceUsd,
                          })
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Buy Course (${course.priceUsd})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'self-paced', courseId: course.id })}
                        className="px-3 py-2 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 bg-white rounded-xl cursor-pointer"
                      >
                        Preview
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 3. INTERACTIVE LEARNING APP SECTION
  // =========================================================================
  if (section === 'learning-app') {
    const appPlans = catalog?.appSubscriptionPlans || [];
    const activeAccounts = accountPool.filter(
      (acc) => acc.appSubscriptionPlan === 'monthly' || acc.appSubscriptionPlan === 'yearly'
    );
    const activePlansList = appPlans.filter((p) =>
      activeAccounts.some((acc) => acc.appSubscriptionPlan === p.billingCycle)
    );
    const unpurchasedPlansList = appPlans.filter(
      (p) => !activeAccounts.some((acc) => acc.appSubscriptionPlan === p.billingCycle)
    );

    return (
      <div className="space-y-6">
        {beneficiaryBanner}
        {checkoutModalPanel}

        {/* TOP SECTION: ACTIVE APP SUBSCRIPTION & LAUNCH */}
        <div className="rounded-2xl border-2 border-[var(--primary)]/35 bg-[#F8FCF9] p-6 space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-[#0B3B2E] to-[#08261E] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#F5D68E] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Active Learning App Access
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Arabic Alphabet, Tajweed Mastery &amp; Spoken Arabic Interactive App
              </h2>
              <p className="text-xs text-white/80 tabular-nums">
                {selectedBeneficiary.fullName}:{' '}
                <strong className="text-[#F5D68E]">
                  {selectedBeneficiary.interactiveXp || 0} XP
                </strong>{' '}
                ·{' '}
                <strong>
                  {selectedBeneficiary.appSubscriptionPlan &&
                  selectedBeneficiary.appSubscriptionPlan !== 'none'
                    ? `${selectedBeneficiary.appSubscriptionPlan} Pass Active ✓`
                    : 'Free Starter Access'}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'interactive' })}
              className="px-4 py-2.5 text-xs font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Open Learning App →
            </button>
          </div>

          {activeAccounts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activePlansList.map((appPlan) => {
                const owners = activeAccounts.filter(
                  (acc) => acc.appSubscriptionPlan === appPlan.billingCycle
                );
                return (
                  <div
                    key={appPlan.id}
                    className="rounded-xl border border-[var(--primary)]/30 bg-white p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[var(--foreground)]">
                          {appPlan.name}
                        </h3>
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-[#EEF7F3] text-[var(--primary)]">
                          Active ✓
                        </span>
                      </div>
                      {role === 'parent' && (
                        <p className="text-[11px] font-medium text-[var(--primary)]">
                          Active for: {owners.map((o) => o.fullName).join(', ')}
                        </p>
                      )}
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {appPlan.features.slice(0, 3).join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'interactive' })}
                      className="px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                    >
                      Launch Full App →
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* BOTTOM SECTION: OTHER APP SUBSCRIPTION PLANS */}
        {unpurchasedPlansList.length > 0 && (
          <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                Other Subscription Options
              </p>
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Unlock or Upgrade Interactive App Pass
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {unpurchasedPlansList.map((appPlan) => (
                <div
                  key={appPlan.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-[var(--foreground)]">{appPlan.name}</h4>
                      <span className="text-sm font-bold text-[var(--primary)] tabular-nums">
                        ${appPlan.priceUsd} / {appPlan.billingCycle}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {appPlan.features.slice(0, 3).join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCheckoutItem({
                        itemType: 'app-subscription',
                        itemId: appPlan.id,
                        itemTitle: appPlan.name,
                        amountUsd: appPlan.priceUsd,
                      })
                    }
                    className="px-3.5 py-2 text-xs font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl cursor-pointer"
                  >
                    Unlock App Pass (${appPlan.priceUsd})
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 4. DIGITAL EBOOKS SECTION
  // =========================================================================
  const allEbooks = catalog?.ebooks || [];
  const purchasedEbooksWithOwners = allEbooks
    .map((eb) => {
      const owners = accountPool.filter((acc) => (acc.enrolledEbookIds || []).includes(eb.id));
      return { eb, owners };
    })
    .filter((x) => x.owners.length > 0);
  const ownedEbookIdsSet = new Set(purchasedEbooksWithOwners.map((x) => x.eb.id));
  const otherEbooks = allEbooks.filter((eb) => !ownedEbookIdsSet.has(eb.id));

  return (
    <div className="space-y-6">
      {beneficiaryBanner}
      {checkoutModalPanel}

      {/* TOP SECTION: ALREADY PURCHASED / OWNED EBOOKS */}
      <div className="rounded-2xl border-2 border-[var(--primary)]/35 bg-[#F8FCF9] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)] inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              Already Purchased · Ready to Download
            </p>
            <h2 className="text-xl font-bold text-[var(--foreground)]">
              My Ebook Library ({purchasedEbooksWithOwners.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'ebooks' })}
            className="text-xs sm:text-sm font-semibold text-[#8C6218] hover:underline cursor-pointer"
          >
            Open Ebooks Store →
          </button>
        </div>

        {purchasedEbooksWithOwners.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)]">
            No ebooks claimed or purchased yet. Browse available ebooks and free guides below.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {purchasedEbooksWithOwners.map(({ eb, owners }) => {
              const dl = safeDownloadHref(eb.downloadUrl);
              return (
                <div
                  key={eb.id}
                  className="rounded-xl border border-[var(--primary)]/30 bg-white p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-[#8C6218]">{eb.category}</span>
                      <span className="px-2 py-0.5 rounded-md font-bold bg-[#EEF7F3] text-[var(--primary)]">
                        Purchased ✓
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[var(--foreground)]">{eb.title}</h3>
                    {role === 'parent' && (
                      <p className="text-[11px] font-medium text-[var(--primary)]">
                        Unlocked for: {owners.map((o) => o.fullName).join(', ')}
                      </p>
                    )}
                    <p className="text-xs text-[var(--muted-foreground)] line-clamp-2">
                      {eb.description}
                    </p>
                  </div>
                  {dl ? (
                    <a
                      href={dl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download PDF Ebook</span>
                    </a>
                  ) : (
                    <span className="text-xs text-[var(--muted-foreground)]">
                      Download link active via email
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* BOTTOM SECTION: OTHER ACADEMY EBOOKS */}
      {otherEbooks.length > 0 && (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
              Explore More Digital Ebooks
            </p>
            <h3 className="text-lg font-bold text-[var(--foreground)]">
              Other Academy Ebooks &amp; Tajweed Guides ({otherEbooks.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {otherEbooks.map((eb) => {
              const isFree = eb.priceUsd === 0;
              return (
                <div
                  key={eb.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-[#8C6218]">{eb.category}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-bold tabular-nums ${
                          isFree
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-[#FFF5DF] text-[#8C6218]'
                        }`}
                      >
                        {isFree ? 'Free' : `$${eb.priceUsd}`}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[var(--foreground)]">{eb.title}</h4>
                    <p className="text-xs text-[var(--muted-foreground)] line-clamp-2">
                      {eb.description}
                    </p>
                  </div>
                  {isFree ? (
                    <button
                      type="button"
                      disabled={claimingFreeEbookId === eb.id}
                      onClick={() => void handleClaimFreeEbook(eb)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {claimingFreeEbookId === eb.id ? 'Adding...' : 'Add Free Ebook'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setCheckoutItem({
                          itemType: 'ebook',
                          itemId: eb.id,
                          itemTitle: eb.title,
                          amountUsd: eb.priceUsd,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Buy Ebook (${eb.priceUsd})</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
