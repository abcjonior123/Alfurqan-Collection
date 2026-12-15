import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Check,
  PlayCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { COURSES, type CourseCategory } from '../data/academyData';
import CourseReviewsCarousel from './CourseReviewsCarousel';
import type { PageRoute } from './Header';
import { SmartBackBar } from './SmartNavigationControls';

interface LiveCoursesPageProps {
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onSelectCourseForTrial: (courseId: string) => void;
}

const CATEGORY_TABS: { id: CourseCategory; label: string }[] = [
  { id: 'all', label: `All Live Courses (${COURSES.length})` },
  { id: 'quran', label: 'Quran & Tajweed' },
  { id: 'arabic', label: 'Arabic Language' },
  { id: 'islamic', label: 'Islamic Studies' },
  { id: 'short', label: 'Short Islamic Courses' },
];

export default function LiveCoursesPage({
  onNavigate,
  onSelectCourseForTrial,
}: LiveCoursesPageProps) {
  const [activeCategory, setActiveCategory] = useState<CourseCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COURSES.filter((course) => {
      if (activeCategory !== 'all' && !course.category.includes(activeCategory)) {
        return false;
      }
      if (!q) return true;
      return (
        course.title.toLowerCase().includes(q) ||
        course.description.toLowerCase().includes(q) ||
        course.audience.toLowerCase().includes(q) ||
        course.outcome.toLowerCase().includes(q) ||
        course.highlights.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery]);

  return (
    <div className="bg-[var(--background)] min-h-screen pb-16">
      <SmartBackBar
        label="Back to Home"
        onBack={() => onNavigate({ type: 'home' }, 'top')}
      />

      {/* Editorial Page Header */}
      <section className="bg-white border-b border-[var(--border)] pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-semibold text-[#8C6218]">
                1-on-1 Live Teacher Sessions · Kids, Adults &amp; Families
              </p>
              <h1
                className="mt-1.5 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--foreground)] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                All Live 1-on-1{' '}
                <span className="text-[var(--gold-heading)]">Quran, Arabic &amp; Islamic Courses</span>
              </h1>
              <p className="mt-3 text-base text-[var(--muted-foreground)] leading-relaxed">
                Browse our complete catalog of {COURSES.length} structured one-to-one
                programs taught live by certified male and female scholars. Every track
                includes flexible 30, 40, or 60-minute sessions and 2 free trial classes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onSelectCourseForTrial(COURSES[0]?.id || 'quran-reading')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors cursor-pointer shadow-elegant"
              >
                <span>Book 2 Free Trials</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'home' }, 'tuition')}
                className="px-4 py-3 text-sm font-semibold text-[var(--primary)] border border-[var(--primary)]/35 bg-white hover:border-[#C28E2B] rounded-xl transition-colors cursor-pointer"
              >
                View Tuition Plans
              </button>
            </div>
          </div>

          {/* Search + Category Filter Bar */}
          <div className="mt-8 pt-6 border-t border-[var(--border)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Filter live courses by category"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[var(--primary-tint)] rounded-xl border border-[var(--primary)]/20"
            >
              {CATEGORY_TABS.map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(tab.id)}
                    className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[var(--primary)] text-white'
                        : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search
                className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Tajweed, Hifz, Arabic..."
                className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Complete Course Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        {filteredCourses.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-white p-10 text-center space-y-3">
            <p className="text-base font-semibold text-[var(--foreground)]">
              No live courses match &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] rounded-lg cursor-pointer"
            >
              Show All {COURSES.length} Live Courses
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => (
              <article
                key={course.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-7 transition-colors duration-150 hover:border-[#C28E2B]/70"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#C28E2B]/25">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#9E6E19] tabular-nums">
                        {course.number}.
                      </span>
                      {course.isShortCourse && (
                        <span className="text-xs font-semibold text-[#8C6218]">
                          Short Course
                        </span>
                      )}
                    </div>
                    <span
                      lang="ar"
                      className="font-uthmani text-xl text-[var(--primary)] leading-relaxed text-right"
                    >
                      {course.arabicTitle}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[var(--muted-foreground)]">
                    <span>{course.audience}</span>
                    <span aria-hidden="true" className="text-[#C28E2B]">
                      ·
                    </span>
                    <span>{course.durationNote}</span>
                  </div>

                  <h2 className="mt-2.5 text-xl font-bold tracking-tight text-[var(--foreground)]">
                    {course.title}
                  </h2>

                  <p className="mt-2.5 text-sm text-[var(--muted-foreground)] leading-relaxed">
                    {course.description}
                  </p>

                  <p className="mt-4 text-xs sm:text-sm font-semibold text-[var(--primary)]">
                    Outcome: {course.outcome}
                  </p>

                  <ul className="mt-4 space-y-2 text-sm text-[#374151]">
                    {course.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-5 border-t border-[var(--border)] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'course', courseId: course.id })}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] hover:text-[var(--primary-deep)] underline underline-offset-4 decoration-[#C28E2B]/70 whitespace-nowrap shrink-0 cursor-pointer py-1"
                  >
                    <BookOpenCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Course Details</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectCourseForTrial(course.id)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Book Free Trial</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Secondary Cross-Navigation Strip: Self-Paced & Interactive Learning App */}
        <div className="mt-12 rounded-2xl border border-[#C28E2B]/40 bg-[#FFFDF7] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold text-[#8C6218]">
              Also Available Alongside Live 1-on-1 Classes
            </p>
            <h3 className="mt-1 text-lg sm:text-xl font-bold text-[var(--foreground)]">
              Want Daily Self-Paced Practice or Video Lessons?
            </h3>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Practice Spoken Arabic across 100 interactive levels or study our recorded
              Qaida, Tajweed, and Iqra courses anytime.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'interactive' })}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#8C6218] border border-[#C28E2B] bg-white hover:bg-[#FFF6DB] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Open Learning App</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'self-paced' })}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <PlayCircle className="w-4 h-4" aria-hidden="true" />
              <span>Browse Recorded Courses →</span>
            </button>
          </div>
        </div>
      </section>

      <div className="mt-10">
        <CourseReviewsCarousel />
      </div>
    </div>
  );
}
