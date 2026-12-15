import {
  ArrowRight,
  Award,
  BookOpen,
  Quote,
  Star,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { type CurrencyCode } from '../data/academyData';
import {
  sortFeaturedTeachers,
  type FeaturedTeacherProfile,
} from '../data/featuredTeachersData';
import { formatSimplePrice, resolveHourlyRateForCurrency } from '../utils/currencyEngine';

interface FeaturedTeachersSectionProps {
  teachers: FeaturedTeacherProfile[];
  onSelectTeacher: (teacher: FeaturedTeacherProfile) => void;
  onExploreMonthlyPlans?: () => void;
  embeddedInAccordion?: boolean;
  compactHeading?: string;
  currency?: CurrencyCode;
}

export default function FeaturedTeachersSection({
  teachers,
  onSelectTeacher,
  onExploreMonthlyPlans,
  embeddedInAccordion = false,
  compactHeading,
  currency = 'USD',
}: FeaturedTeachersSectionProps) {
  const [scholarFilter, setScholarFilter] = useState<'all' | 'male' | 'female'>('all');
  const ordered = sortFeaturedTeachers(teachers.filter((t) => t.active !== false));
  const founder = ordered.find((t) => t.isFounder) || ordered[0];
  const otherTeachers = ordered.filter((t) => founder && t.id !== founder.id);

  const visibleScholars =
    scholarFilter === 'all'
      ? otherTeachers
      : otherTeachers.filter((t) => t.gender === scholarFilter);

  const hasMaleAndFemale =
    otherTeachers.some((t) => t.gender === 'male') &&
    otherTeachers.some((t) => t.gender === 'female');

  const founderRate = founder
    ? resolveHourlyRateForCurrency(founder.hourlyRatesByCurrency, currency)
    : 0;
  const founderPriceFormatted = formatSimplePrice(founderRate, currency);

  if (ordered.length === 0 || !founder) return null;

  return (
    <section
      id={embeddedInAccordion ? undefined : 'featured-teachers'}
      className={
        embeddedInAccordion
          ? 'py-4 bg-white'
          : 'py-16 lg:py-24 bg-white border-b border-[var(--border)]'
      }
    >
      <div className={embeddedInAccordion ? '' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'}>
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[var(--border)]">
          <div className="max-w-3xl">
            <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
              Hourly 1-on-1 Mentorship · Academy Leadership &amp; Senior Scholars
            </p>
            <h2
              className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--foreground)]"
              style={{ textWrap: 'balance' }}
            >
              {compactHeading || (
                <>
                  Study Privately With Our{' '}
                  <span className="text-[var(--gold-heading)]">Founder &amp; Senior Certified Scholars</span>
                </>
              )}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              Handpicked, English-fluent Huffaz and Islamic Studies graduates trusted by families in the
              USA, UK, Canada, Singapore, Australia, and Europe. Open any instructor profile to listen
              to Tilawat samples, watch teaching demos, and book a trial in your local timezone.
            </p>
          </div>

          {onExploreMonthlyPlans && (
            <button
              type="button"
              onClick={onExploreMonthlyPlans}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[var(--primary)] border border-[var(--primary)]/35 hover:bg-[var(--primary-tint)] rounded-xl transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
            >
              <span>Prefer Standard Monthly Plans?</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* 1. FOUNDER PRIORITY CARD */}
        <article
          onClick={() => onSelectTeacher(founder)}
          className="mt-8 rounded-2xl border-2 border-[#C28E2B] bg-[#0B3B2E] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-elegant cursor-pointer hover:bg-[#093227] transition-colors"
        >
          <div className="flex flex-col sm:flex-row items-start gap-5 flex-1">
            {founder.photoUrl ? (
              <img
                src={founder.photoUrl}
                alt={founder.name}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-[#F5D68E]/60 shrink-0"
              />
            ) : (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#07261D] border-2 border-[#F5D68E]/60 text-[#F5D68E] font-bold text-2xl sm:text-3xl flex items-center justify-center shrink-0">
                {founder.initials}
              </div>
            )}

            <div className="space-y-2.5 flex-1">
              <div className="text-xs font-semibold text-[#F5D68E]">
                {founder.title} · Principal Mentor
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {founder.name}
              </h3>
              <p className="text-xs sm:text-sm text-[#E9DFC8] font-medium">
                {founder.credentials}
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-white/90">
                <span className="font-semibold text-[#F5D68E]">Core Expertise:</span>
                <span>{founder.specialties.join(' · ')}</span>
              </div>

              <div className="pt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs sm:text-sm text-white/90 border-t border-white/15">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#07261D] border border-[#F5D68E]/40 text-[#F5D68E] text-xs font-semibold tabular-nums">
                  <span>Hourly Rate:</span>
                  <strong className="text-white text-sm">{founderPriceFormatted}</strong>
                  <span className="text-[11px] text-white/70">/hr ({currency})</span>
                </div>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Award className="w-4 h-4 text-[#F5D68E]" aria-hidden="true" />
                  <strong>{founder.yearsExperience}+ Years</strong> Teaching
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users className="w-4 h-4 text-[#F5D68E]" aria-hidden="true" />
                  <strong>{founder.studentsTaught}+</strong> Students Worldwide
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Star className="w-4 h-4 text-[#F5D68E] fill-[#F5D68E]" aria-hidden="true" />
                  <strong>{founder.rating.toFixed(2)}</strong> ({founder.reviewCount} Verified Reviews)
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 shrink-0 lg:w-64">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectTeacher(founder);
              }}
              className="w-full py-3 px-4 text-xs sm:text-sm font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl transition-colors cursor-pointer text-center shadow-gold whitespace-nowrap"
            >
              Book Trial Class with Founder
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectTeacher(founder);
              }}
              className="w-full py-2.5 px-4 text-xs font-semibold text-white border border-[#F5D68E]/50 hover:bg-white/10 rounded-xl transition-colors cursor-pointer text-center whitespace-nowrap"
            >
              Visit Profile &amp; Reviews
            </button>
            <span className="text-[11px] text-center text-white/80">
              Includes Recitation Samples &amp; Timezone Schedule →
            </span>
          </div>
        </article>

        {/* 2. SENIOR CERTIFIED SCHOLARS SCANNABLE GRID */}
        {otherTeachers.length > 0 && (
          <div className="mt-10 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-[var(--foreground)]">
                  Senior Certified Scholars ({visibleScholars.length})
                </h3>
                <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                  Compare specialties, verified ratings, and parent reviews—then open any full
                  profile with audio samples.
                </p>
              </div>

              {hasMaleAndFemale && (
                <div
                  role="tablist"
                  aria-label="Filter senior scholars by gender"
                  className="inline-flex items-center gap-1 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)] self-start sm:self-auto"
                >
                  {(
                    [
                      { id: 'all', label: `All Scholars (${otherTeachers.length})` },
                      {
                        id: 'male',
                        label: `Male (${otherTeachers.filter((t) => t.gender === 'male').length})`,
                      },
                      {
                        id: 'female',
                        label: `Female (${otherTeachers.filter((t) => t.gender === 'female').length})`,
                      },
                    ] as const
                  ).map((tab) => {
                    const isActive = scholarFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setScholarFilter(tab.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {visibleScholars.map((teacher) => {
                const highlightReview = teacher.reviews?.[0];
                const teacherRate = resolveHourlyRateForCurrency(
                  teacher.hourlyRatesByCurrency,
                  currency
                );
                const teacherPriceFormatted = formatSimplePrice(teacherRate, currency);

                return (
                  <article
                    key={teacher.id}
                    onClick={() => onSelectTeacher(teacher)}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--background)] hover:border-[#C28E2B] hover:bg-white p-6 transition-colors duration-150 cursor-pointer"
                  >
                    <div>
                      <div className="flex items-start gap-3.5 pb-4 border-b border-[var(--border)]">
                        {teacher.photoUrl ? (
                          <img
                            src={teacher.photoUrl}
                            alt={teacher.name}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            className="w-16 h-16 rounded-2xl object-cover border border-[#C28E2B]/50 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-2xl bg-[var(--primary)] text-[#F5D68E] font-bold text-lg flex items-center justify-center shrink-0">
                            {teacher.initials}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#8C6218]">
                            <span>
                              {teacher.gender === 'female' ? 'Female Scholar' : 'Male Scholar'} ·{' '}
                              {teacher.yearsExperience}+ Yrs Exp
                            </span>
                            <span className="inline-flex items-center gap-1 font-bold text-[var(--foreground)] tabular-nums shrink-0">
                              <Star className="w-3.5 h-3.5 text-[#C28E2B] fill-[#C28E2B]" aria-hidden="true" />
                              {teacher.rating.toFixed(2)}
                            </span>
                          </div>
                          <h4 className="mt-1 text-lg font-bold text-[var(--foreground)] leading-snug">
                            {teacher.name}
                          </h4>
                          <p className="text-xs text-[var(--primary)] font-semibold mt-0.5">
                            {teacher.title}
                          </p>
                        </div>
                      </div>

                      {/* Hourly Rate + Verified Trust Strip (Clean Unboxed Dividers) */}
                      <div className="mt-4 py-3 border-y border-[var(--border)] grid grid-cols-3 gap-3 text-xs tabular-nums">
                        <div>
                          <span className="text-[var(--muted-foreground)] block text-[11px]">
                            1-on-1 Hourly Rate
                          </span>
                          <span className="font-bold text-[var(--primary)] text-sm">
                            {teacherPriceFormatted}
                            <span className="text-[11px] font-normal text-[var(--muted-foreground)]">
                              /hr
                            </span>
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--muted-foreground)] block text-[11px]">
                            Students Taught
                          </span>
                          <span className="font-bold text-[var(--foreground)]">
                            {teacher.studentsTaught}+
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[var(--muted-foreground)] block text-[11px]">
                            Verified Reviews
                          </span>
                          <span className="font-bold text-[#8C6218]">
                            {teacher.reviewCount} Reviews
                          </span>
                        </div>
                      </div>

                      {/* Expertise / Courses Taught */}
                      <div className="mt-4">
                        <p className="text-xs font-semibold text-[var(--foreground)] inline-flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                          <span>Core Expertise &amp; Courses</span>
                        </p>
                        <p className="mt-1 text-xs sm:text-sm text-[#374151] leading-relaxed font-medium">
                          {teacher.specialties.join(' · ')}
                        </p>
                      </div>

                      {/* Highlighted Parent/Student Quote */}
                      {highlightReview && (
                        <div className="mt-4 pt-3 border-t border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                          <div className="flex items-start gap-1.5">
                            <Quote className="w-3.5 h-3.5 text-[#C28E2B] shrink-0 mt-0.5" aria-hidden="true" />
                            <p className="line-clamp-2 italic leading-relaxed text-[#374151]">
                              &ldquo;{highlightReview.quote}&rdquo;
                            </p>
                          </div>
                          <p className="mt-1 font-semibold text-[var(--primary)] pl-5">
                            — {highlightReview.authorName} ({highlightReview.location})
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2.5">
                      <span className="text-[11px] text-[var(--muted-foreground)] font-medium">
                        Includes Tilawat Audio &amp; Schedule
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTeacher(teacher);
                          }}
                          className="py-2 px-3.5 text-xs font-semibold text-[var(--primary)] bg-white border border-[var(--primary)]/35 hover:bg-[var(--primary-tint)] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Visit Profile
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTeacher(teacher);
                          }}
                          className="py-2 px-3.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Book Trial Class
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom Cross-Link Callout to Standard Monthly Plans */}
        {onExploreMonthlyPlans && (
          <div className="mt-8 rounded-2xl border-2 border-[#C28E2B] bg-[#0B3B2E] px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-elegant text-white">
            <div className="text-xs sm:text-sm text-white/95 leading-relaxed">
              <strong className="text-[#F5D68E] text-sm sm:text-base font-bold block sm:inline mr-1">
                Looking for an Ongoing Family Package?
              </strong>{' '}
              Compare our affordable 2, 3, 4, or 5 days/week monthly tuition plans starting at $35/mo.
            </div>
            <button
              type="button"
              onClick={onExploreMonthlyPlans}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-gold"
            >
              <span>View Monthly Fee Plans</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
