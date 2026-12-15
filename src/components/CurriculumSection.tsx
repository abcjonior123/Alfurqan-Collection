import {
  ArrowUpRight,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronUp,
  PlayCircle,
} from 'lucide-react';
import { useState } from 'react';
import { COURSES, type CourseCategory } from '../data/academyData';
import type { SelfPacedCourse } from '../data/catalogData';

interface CurriculumSectionProps {
  onSelectCourseForTrial: (courseId: string) => void;
  onViewCoursePage: (courseId: string) => void;
  onOpenAllLiveCourses?: () => void;
  onOpenSelfPaced?: () => void;
  selfPacedCourses?: SelfPacedCourse[];
  onSelectSelfPacedCourse?: (courseId: string) => void;
}

const FILTER_TABS: { id: CourseCategory; label: string }[] = [
  { id: 'all', label: `All Courses (${COURSES.length})` },
  { id: 'quran', label: 'Quran & Tajweed' },
  { id: 'arabic', label: 'Arabic Language' },
  { id: 'islamic', label: 'Islamic Studies' },
  { id: 'short', label: 'Short Islamic Courses' },
];

export default function CurriculumSection({
  onSelectCourseForTrial,
  onViewCoursePage,
  onOpenAllLiveCourses,
  onOpenSelfPaced,
  selfPacedCourses = [],
  onSelectSelfPacedCourse,
}: CurriculumSectionProps) {
  const [activeCategory, setActiveCategory] = useState<CourseCategory>('all');
  const [showAllLive, setShowAllLive] = useState(false);

  const filteredCourses =
    activeCategory === 'all'
      ? COURSES
      : COURSES.filter((course) => course.category.includes(activeCategory));

  const visibleLiveCourses =
    activeCategory === 'all' && !showAllLive
      ? filteredCourses.slice(0, 6)
      : filteredCourses;
  const hiddenLiveCount = filteredCourses.length - visibleLiveCourses.length;

  return (
    <section
      id="courses"
      className="py-16 lg:py-24 bg-white border-b border-[var(--border)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header + Segmented Subject Filter */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[var(--border)]">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
              One-to-One Structured Curriculum
            </p>
            <h2
              className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--foreground)]"
              style={{ textWrap: 'balance' }}
            >
              Quran, Arabic &amp; Islamic Courses{' '}
              <span className="text-[var(--gold-heading)]">Built for Lasting Mastery</span>
            </h2>
            <p className="mt-3 text-base text-[var(--muted-foreground)] leading-relaxed">
              Filter by subject to compare our 1-on-1 live tracks in Quran Reading, Tajweed,
              Hifz, Arabic, and short essentials—or explore self-paced video courses below.
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-3">
            {/* Interactive Category Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter courses by subject"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[var(--primary-tint)] rounded-xl border border-[var(--primary)]/20"
            >
              {FILTER_TABS.map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(tab.id)}
                    className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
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

            {onOpenAllLiveCourses && (
              <button
                type="button"
                onClick={onOpenAllLiveCourses}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--primary)] hover:text-[var(--primary-deep)] underline underline-offset-4 decoration-[#C28E2B]/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Open Full Live Courses Directory</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Clean Scannable 3-Column Course Grid */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {visibleLiveCourses.map((course) => (
            <article
              key={course.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5 sm:p-6 transition-colors duration-150 hover:border-[#C28E2B]/70 hover:bg-white"
            >
              <div>
                {/* Editorial Number & Uthmani Arabic Track Title */}
                <div className="flex items-baseline justify-between gap-4 pb-3.5 border-b border-[var(--border)]">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#8C6218]">
                    <span className="text-sm font-bold text-[#9E6E19] tabular-nums">
                      {String(course.number).padStart(2, '0')}.
                    </span>
                    {course.isShortCourse && (
                      <>
                        <span aria-hidden="true" className="text-[#C28E2B]">
                          ·
                        </span>
                        <span>Short Track</span>
                      </>
                    )}
                  </div>
                  <span
                    lang="ar"
                    className="font-uthmani text-xl text-[var(--primary)] leading-relaxed text-right"
                  >
                    {course.arabicTitle}
                  </span>
                </div>

                {/* Unboxed Metadata */}
                <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[var(--muted-foreground)]">
                  <span>{course.audience}</span>
                  <span aria-hidden="true" className="text-[#C28E2B]">
                    ·
                  </span>
                  <span>{course.durationNote}</span>
                </div>

                <h3 className="mt-2 text-xl font-bold tracking-tight text-[var(--foreground)]">
                  {course.title}
                </h3>

                <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
                  {course.description}
                </p>

                <p className="mt-3.5 text-xs sm:text-sm font-semibold text-[var(--primary)]">
                  Outcome: {course.outcome}
                </p>

                <ul className="mt-3.5 space-y-2 text-sm text-[#374151]">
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

              <div className="mt-6 pt-4 border-t border-[var(--border)] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onViewCoursePage(course.id)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] hover:text-[var(--primary-deep)] underline underline-offset-4 decoration-[#C28E2B]/70 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded py-1"
                >
                  <BookOpenCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Course Details</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectCourseForTrial(course.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <span>Book Trial</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>

        {/* Clean Expand / Collapse Control for Remaining Short Courses */}
        {activeCategory === 'all' && filteredCourses.length > 6 && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAllLive((prev) => !prev)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-[var(--primary)] bg-[var(--primary-tint)] hover:bg-[#E7F3EE] border border-[var(--primary)]/25 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              {showAllLive ? (
                <>
                  <span>Show Top 6 Core Courses</span>
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>
                    Show All {filteredCourses.length} Live Courses (+{hiddenLiveCount} Short Tracks)
                  </span>
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        )}

        {/* Self-Paced Recorded Courses Grid */}
        {(onOpenSelfPaced || selfPacedCourses.length > 0) && (
          <div className="mt-12 rounded-2xl border border-[#C28E2B]/35 bg-[#FFFDF7] p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#C28E2B]/20">
              <div>
                <p className="text-xs font-semibold text-[#8C6218]">
                  Prefer Self-Paced Study Alongside or Instead of Live Sessions?
                </p>
                <h3 className="mt-0.5 text-lg sm:text-xl font-bold text-[var(--foreground)]">
                  Pre-Recorded Video Courses · Study Anytime at Your Own Pace
                </h3>
              </div>
              {onOpenSelfPaced && (
                <button
                  type="button"
                  onClick={onOpenSelfPaced}
                  className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl shrink-0 cursor-pointer whitespace-nowrap self-start lg:self-auto transition-colors"
                >
                  Browse Recorded Courses →
                </button>
              )}
            </div>

            {selfPacedCourses.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                {selfPacedCourses.map((course) => {
                  const lessonCount = course.lessons?.length || 0;
                  return (
                    <article
                      key={course.id}
                      className="rounded-2xl border border-[var(--border)] bg-white p-5 flex flex-col justify-between hover:border-[#C28E2B]/70 transition-colors"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border)]">
                          <span className="text-xs font-semibold text-[#8C6218]">
                            {course.category}
                            {course.comingSoon ? ' · Upcoming' : ''}
                          </span>
                          <span
                            lang="ar"
                            className="font-uthmani text-lg text-[var(--primary)]"
                          >
                            {course.arabicAccent}
                          </span>
                        </div>
                        <h4 className="mt-3 text-base font-bold text-[var(--foreground)] leading-snug">
                          {course.title}
                        </h4>
                        <p className="mt-1.5 text-xs text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                          {course.shortDescription}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
                        <div className="text-xs tabular-nums">
                          {course.comingSoon ? (
                            <span className="font-bold text-[#8C6218]">Coming Soon</span>
                          ) : (
                            <>
                              <span className="font-bold text-[var(--primary)] text-sm">
                                {course.priceUsd === 0 ? 'Free' : `$${course.priceUsd}`}
                              </span>
                              <span className="text-[var(--muted-foreground)]">
                                {' '}
                                · {lessonCount} lessons
                              </span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectSelfPacedCourse
                              ? onSelectSelfPacedCourse(course.id)
                              : onOpenSelfPaced?.()
                          }
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            course.comingSoon
                              ? 'text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E]'
                              : 'text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)]'
                          }`}
                        >
                          <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{course.comingSoon ? 'Launching Soon' : 'Open Course'}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}

                {/* Symmetrical Directory Card when course count leaves a clean CTA slot */}
                {onOpenSelfPaced && selfPacedCourses.length % 3 === 2 && (
                  <div className="rounded-2xl border border-[#C28E2B]/40 bg-[var(--primary)] text-white p-5 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-semibold text-[#F5D68E]">
                        Full Digital Library
                      </p>
                      <h4 className="mt-2 text-lg font-bold text-white leading-snug">
                        Lifetime Access &amp; Student Portal Sync
                      </h4>
                      <p className="mt-2 text-xs text-white/85 leading-relaxed">
                        Every recorded course includes structured video lessons, printable PDF
                        worksheets, and instant portal progress tracking.
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-white/15">
                      <button
                        type="button"
                        onClick={onOpenSelfPaced}
                        className="w-full py-2.5 px-4 text-xs font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Explore All Recorded Courses →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
