import { ArrowRight, Check, CheckCircle2, ChevronDown } from 'lucide-react';
import { useRef, useState } from 'react';
import { COURSES, type CourseItem, type TuitionPlan } from '../data/academyData';
import type { FeaturedTeacherProfile } from '../data/featuredTeachersData';
import CourseReviewsCarousel from './CourseReviewsCarousel';
import FeaturedTeachersSection from './FeaturedTeachersSection';
import type { PageRoute } from './Header';
import { SmartBackBar } from './SmartNavigationControls';
import TuitionSection from './TuitionSection';

interface CourseDetailPageProps {
  course: CourseItem;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onBookTrialForCourse: (courseId: string) => void;
  featuredTeachers?: FeaturedTeacherProfile[];
  currency?: string;
  onCurrencyChange?: (nextCurrency: string) => void;
  detectedCountryName?: string;
  isManualCurrencyOverride?: boolean;
  tuitionPlans?: TuitionPlan[];
  familyDiscountPercent?: number;
  onSelectPlanForTrial?: (planName: string) => void;
  onGoBack?: () => void;
}

const ARABIC_ROOT_FAMILY = [
  { arabic: 'كَتَبَ', translit: 'kataba', meaning: 'he wrote' },
  { arabic: 'كِتَاب', translit: 'kitāb', meaning: 'book' },
  { arabic: 'كَاتِب', translit: 'kātib', meaning: 'writer' },
  { arabic: 'مَكْتَبَة', translit: 'maktabah', meaning: 'library' },
];

export default function CourseDetailPage({
  course,
  onNavigate,
  onBookTrialForCourse,
  featuredTeachers = [],
  currency = 'USD',
  onCurrencyChange,
  detectedCountryName,
  isManualCurrencyOverride = false,
  tuitionPlans,
  familyDiscountPercent = 10,
  onSelectPlanForTrial,
  onGoBack,
}: CourseDetailPageProps) {
  const [openAccordion, setOpenAccordion] = useState<'teachers' | 'monthly' | null>(null);
  const teachersAccordionRef = useRef<HTMLDivElement | null>(null);
  const monthlyAccordionRef = useRef<HTMLDivElement | null>(null);

  const toggleAccordionSection = (target: 'teachers' | 'monthly', forceOpen = false) => {
    setOpenAccordion((prev) => {
      const next = !forceOpen && prev === target ? null : target;
      if (next) {
        window.requestAnimationFrame(() => {
          window.setTimeout(() => {
            const node =
              next === 'teachers'
                ? teachersAccordionRef.current
                : monthlyAccordionRef.current;
            node?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 50);
        });
      }
      return next;
    });
  };

  const otherCourses = COURSES.filter((c) => c.id !== course.id).slice(0, 4);
  const showRootShowcase =
    course.id === 'arabic-grammar' || course.id === 'understand-quran';

  const courseTeachers = featuredTeachers.filter(
    (t) =>
      t.active !== false &&
      (t.isFounder || t.courseIds.includes(course.id))
  );
  const visibleTeachersForCourse =
    courseTeachers.length > 0 ? courseTeachers : featuredTeachers.filter((t) => t.active !== false);

  return (
    <div className="bg-[var(--background)]">
      {/* Breadcrumb & Hero */}
      <section className="border-b border-[var(--border)] bg-white pt-8 pb-14 lg:pt-12 lg:pb-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SmartBackBar
            label="Back to Previous View"
            onBack={() => (onGoBack ? onGoBack() : onNavigate({ type: 'live-courses' }))}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-8">
              <p
                lang="ar"
                className="font-uthmani text-2xl sm:text-3xl text-[var(--primary)] mb-3"
              >
                {course.arabicTitle}
              </p>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-medium text-[#8C6218] mb-3">
                <span>{course.audience}</span>
                <span aria-hidden="true">·</span>
                <span>{course.format}</span>
                <span aria-hidden="true">·</span>
                <span>{course.durationNote}</span>
              </div>

              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--foreground)] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {course.title}
              </h1>

              <p className="mt-4 text-base sm:text-lg text-[var(--muted-foreground)] leading-relaxed max-w-2xl">
                {course.heroSubheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onBookTrialForCourse(course.id)}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-sm sm:text-base font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors cursor-pointer shadow-elegant"
                >
                  <span>Book 2 Free Trial Classes</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                  Plans from $35/month · 10% Family Discount on all plans
                </span>
              </div>
            </div>

            {/* Right Outcome Summary Card */}
            <aside className="lg:col-span-4 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 space-y-4">
              <div className="text-xs font-semibold text-[#8C6218]">
                Course Snapshot
              </div>
              <div>
                <div className="text-xs text-[var(--muted-foreground)]">Target Outcome</div>
                <div className="mt-0.5 text-base font-bold text-[var(--foreground)]">
                  {course.outcome}
                </div>
              </div>
              <div className="pt-4 border-t border-[var(--border)] space-y-2.5">
                {course.highlights.map((h) => (
                  <div key={h} className="flex items-start gap-2.5 text-sm text-[#374151]">
                    <Check
                      className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Course Curriculum Structure */}
      <section className="py-14 lg:py-20 border-b border-[var(--border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
              Complete Course Structure
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
              What You Will Learn Step by Step
            </h2>
            <p className="mt-2.5 text-base text-[var(--muted-foreground)]">
              Every module is taught 1-on-1 at your pace using live screen sharing and our
              Digital Pen Tablet method.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {course.modules.map((mod) => (
              <article
                key={mod.code}
                className="rounded-2xl border border-[var(--border)] bg-white p-6 flex flex-col justify-between"
              >
                <div>
                  <span className="text-xs font-bold text-[var(--primary)] tabular-nums">
                    {mod.code}
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-[var(--foreground)]">
                    {mod.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                    {mod.summary}
                  </p>
                  <ul className="mt-4 pt-4 border-t border-[var(--border)] space-y-2.5 text-sm text-[#374151]">
                    {mod.topics.map((topic) => (
                      <li key={topic} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{topic}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>

          {/* Optional Arabic Root Word Family Showcase (for Arabic Grammar & Understand Quran) */}
          {showRootShowcase && (
            <div className="mt-12 rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[var(--border)]">
                <div>
                  <p className="text-xs font-semibold text-[#8C6218]">
                    Learning in Context · Root Word Method
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-[var(--foreground)]">
                    One Arabic Root (<span lang="ar" className="font-uthmani">ك ت ب</span>) Unlocks an Entire Family of Meanings
                  </h3>
                </div>
                <span className="text-xs text-[var(--muted-foreground)]">
                  Root Concept: Writing
                </span>
              </div>

              <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
                {ARABIC_ROOT_FAMILY.map((word) => (
                  <div
                    key={word.translit}
                    className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 text-center"
                  >
                    <p
                      lang="ar"
                      className="font-uthmani text-2xl sm:text-3xl text-[var(--primary)]"
                    >
                      {word.arabic}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">
                      {word.translit}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">{word.meaning}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Why Study With Us + Who Is This Course For */}
      <section className="py-14 lg:py-20 bg-white border-b border-[var(--border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6">
            <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
              Why Study With Alfurqan Academy
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
              Why Families Choose Us for {course.title}
            </h2>
            <ul className="mt-6 space-y-4">
              {course.whyChoosePoints.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 text-sm sm:text-base text-[var(--foreground)]"
                >
                  <CheckCircle2
                    className="w-5 h-5 text-[var(--primary)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
              Ideal Learner Fit
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
              Who Should Enroll in This Track?
            </h2>
            <div className="mt-6 space-y-4">
              {course.whoIsItFor.map((persona) => (
                <div
                  key={persona.title}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-5"
                >
                  <h3 className="text-base font-bold text-[var(--foreground)]">
                    {persona.title}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)] leading-relaxed">
                    {persona.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Auto-Sliding Course & Family Reviews Carousel */}
      <CourseReviewsCarousel courseTitle={course.title} />

      {/* Direct CTA Banner + Other Courses */}
      <section className="py-14 lg:py-18 bg-[var(--background)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[var(--primary)] text-white p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#F5D68E]">
                2 Free Trial Classes · 10% Family Discount
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-white">
                Ready to Start {course.title}?
              </h2>
              <p className="mt-2 text-sm sm:text-base text-white/85">
                Experience two live 1-on-1 evaluation sessions with a male or female tutor
                in your local timezone (USA, UK, Canada, Australia, Singapore &amp; worldwide) before subscribing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onBookTrialForCourse(course.id)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Claim 2 Free Trials Now</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-12">
            <h3 className="text-lg font-bold text-[var(--foreground)] mb-4">
              Explore More Courses
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {otherCourses.map((other) => (
                <button
                  key={other.id}
                  type="button"
                  onClick={() => onNavigate({ type: 'course', courseId: other.id })}
                  className="text-left rounded-xl border border-[var(--border)] bg-white p-4 hover:border-[var(--primary)]/50 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#8C6218]">
                    {other.number}. {other.isShortCourse ? 'Short Course' : 'Full Track'}
                  </div>
                  <div className="mt-1 text-sm font-bold text-[var(--foreground)]">
                    {other.title}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Closed-By-Default Collapsible Learning Options Tabs */}
          <div className="mt-12 space-y-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#8C6218]">
                Compare Study Options
              </p>
              <h3 className="mt-1 text-xl sm:text-2xl font-bold text-[var(--foreground)]">
                Choose Hourly Mentorship or Monthly Tuition Packages
              </h3>
            </div>

            {/* Accordion 1: Experienced Teachers & Founder */}
            <div
              ref={teachersAccordionRef}
              className="scroll-mt-24 rounded-2xl border border-[#C28E2B]/45 bg-white overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={openAccordion === 'teachers'}
                onClick={() => toggleAccordionSection('teachers')}
                className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7EF] transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                    Hourly 1-on-1 Coaching · Direct Booking
                  </p>
                  <h4 className="mt-0.5 text-base sm:text-lg font-bold text-[var(--foreground)]">
                    Experienced Teachers &amp; Founder ({visibleTeachersForCourse.length})
                  </h4>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-[var(--primary)] shrink-0 transition-transform ${
                    openAccordion === 'teachers' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {openAccordion === 'teachers' && (
                <div className="px-4 sm:px-6 pb-6 border-t border-[var(--border)]">
                  <FeaturedTeachersSection
                    teachers={visibleTeachersForCourse}
                    currency={currency}
                    onSelectTeacher={(teacher) =>
                      onNavigate({ type: 'tutor', slug: teacher.slug })
                    }
                    onExploreMonthlyPlans={() => toggleAccordionSection('monthly', true)}
                    embeddedInAccordion
                    compactHeading={`Recommended Scholars for ${course.title}`}
                  />
                </div>
              )}
            </div>

            {/* Accordion 2: Monthly Fee Packages */}
            <div
              ref={monthlyAccordionRef}
              className="scroll-mt-24 rounded-2xl border border-[#C28E2B]/45 bg-white overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={openAccordion === 'monthly'}
                onClick={() => toggleAccordionSection('monthly')}
                className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7EF] transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                    Standard 2–5 Days/Week Plans · {familyDiscountPercent}% Family Discount
                  </p>
                  <h4 className="mt-0.5 text-base sm:text-lg font-bold text-[var(--foreground)]">
                    Monthly Fee Packages
                  </h4>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-[var(--primary)] shrink-0 transition-transform ${
                    openAccordion === 'monthly' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {openAccordion === 'monthly' && (
                <div className="px-4 sm:px-6 pb-6 border-t border-[var(--border)] bg-[var(--background)]">
                  <TuitionSection
                    currency={currency}
                    onCurrencyChange={onCurrencyChange || (() => {})}
                    onSelectPlanForTrial={(planLabel) => {
                      if (onSelectPlanForTrial) {
                        onSelectPlanForTrial(planLabel);
                      } else {
                        onBookTrialForCourse(course.id);
                      }
                    }}
                    onExploreFeaturedTeachers={() => toggleAccordionSection('teachers', true)}
                    detectedCountryName={detectedCountryName}
                    isManualCurrencyOverride={isManualCurrencyOverride}
                    plans={tuitionPlans}
                    familyDiscountPercent={familyDiscountPercent}
                    embeddedInAccordion
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
