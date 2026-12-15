import { Award, ChevronDown, ChevronUp, ShieldCheck, UserCheck } from 'lucide-react';
import { useState } from 'react';
import {
  FOUNDER_PROFILE,
  TUTORS,
  type TutorGender,
} from '../data/academyData';

interface TutorsAndTrustSectionProps {
  onSelectTutorGenderForTrial: (gender: 'male' | 'female') => void;
  onOpenAboutPage: () => void;
  onBookTrialWithFounder?: () => void;
}

const GENDER_FILTERS: { id: TutorGender; label: string }[] = [
  { id: 'all', label: `All Teachers (${TUTORS.length})` },
  {
    id: 'male',
    label: `Male Tutors (${TUTORS.filter((t) => t.gender === 'male').length})`,
  },
  {
    id: 'female',
    label: `Female Tutors (${TUTORS.filter((t) => t.gender === 'female').length})`,
  },
];

const TEACHING_PILLARS = [
  {
    icon: Award,
    title: 'Huffaz & Islamic Studies Graduates',
    description:
      'Every teacher holds formal Islamic education, Tajweed mastery, or higher degrees in Education, Arabic, and Islamic Sciences.',
  },
  {
    icon: ShieldCheck,
    title: 'Patient, Zero-Judgment Approach',
    description:
      'Understanding child psychology and adult beginner hesitations—making every 1-on-1 lesson encouraging and easy to follow.',
  },
  {
    icon: UserCheck,
    title: 'Free Tutor Match Guarantee',
    description:
      'Prefer a female teacher for sisters or kids, or want to switch instructors? We match and adjust tutors anytime at zero cost.',
  },
];

export default function TutorsAndTrustSection({
  onSelectTutorGenderForTrial,
  onOpenAboutPage,
  onBookTrialWithFounder,
}: TutorsAndTrustSectionProps) {
  const [genderFilter, setGenderFilter] = useState<TutorGender>('all');
  const [showAllTutors, setShowAllTutors] = useState(false);

  const filteredTutors =
    genderFilter === 'all'
      ? TUTORS
      : TUTORS.filter((tutor) => tutor.gender === genderFilter);

  const visibleTutors =
    genderFilter === 'all' && !showAllTutors
      ? filteredTutors.slice(0, 6)
      : filteredTutors;
  const hiddenTutorCount = filteredTutors.length - visibleTutors.length;

  return (
    <section
      id="tutors"
      className="py-16 lg:py-24 bg-white border-b border-[var(--border)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header + Male/Female Interactive Filter */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-[var(--border)]">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
              Meet Our Faculty
            </p>
            <h2
              className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--foreground)]"
              style={{ textWrap: 'balance' }}
            >
              Qualified Male &amp; Female Quran Teachers{' '}
              <span className="text-[var(--gold-heading)]">Fluent in English</span>
            </h2>
            <p className="mt-3 text-base text-[var(--muted-foreground)] leading-relaxed">
              Founded by Muhammad Usman in April 2016, Alfurqan Academy brings together
              dedicated Huffaz and Islamic Studies educators serving families across the
              USA, UK, Canada, Australia, Singapore, and worldwide.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter tutors by gender"
            className="inline-flex items-center gap-1 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)] self-start lg:self-auto"
          >
            {GENDER_FILTERS.map((filter) => {
              const isActive = genderFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setGenderFilter(filter.id)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                    isActive
                      ? 'bg-[var(--primary)] text-white'
                      : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Founder Editorial Strip */}
        <div className="mt-8 rounded-2xl border border-[#C28E2B]/40 bg-[var(--primary)] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-elegant">
          <div className="flex items-start gap-4 max-w-3xl">
            <div className="w-14 h-14 rounded-2xl bg-[#08261E] border border-[#F5D68E]/40 text-[#F5D68E] font-bold text-lg flex items-center justify-center shrink-0">
              MU
            </div>
            <div>
              <p className="text-xs font-semibold text-[#F5D68E]">
                {FOUNDER_PROFILE.role}
              </p>
              <h3 className="mt-0.5 text-lg font-bold text-white">
                {FOUNDER_PROFILE.name}
              </h3>
              <p className="text-xs font-medium text-[#F5D68E]/90 mt-0.5">
                {FOUNDER_PROFILE.credentials}
              </p>
              <p className="mt-2 text-sm text-white/85 leading-relaxed">
                {FOUNDER_PROFILE.summary}
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-stretch gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onBookTrialWithFounder || onOpenAboutPage}
              className="px-5 py-3 text-sm font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl transition-colors whitespace-nowrap cursor-pointer shadow-gold text-center"
            >
              Book a Trial Class with Founder
            </button>
            <button
              type="button"
              onClick={onOpenAboutPage}
              className="text-xs font-semibold text-white/85 hover:text-[#F5D68E] underline underline-offset-4 text-center cursor-pointer whitespace-nowrap"
            >
              About Academy &amp; Leadership
            </button>
          </div>
        </div>

        {/* Clean 3-Column Faculty Grid */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {visibleTutors.map((tutor) => (
            <article
              key={tutor.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--background)] overflow-hidden transition-colors duration-150 hover:border-[#C28E2B]/65 hover:bg-white"
            >
              <div className="p-6">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
                  <div className="w-12 h-12 rounded-xl bg-[var(--primary)] text-[#F5D68E] font-bold text-sm flex items-center justify-center shrink-0">
                    {tutor.initials}
                  </div>
                  <div className="text-right text-xs">
                    <span className="font-medium text-[#8C6218]">
                      {tutor.gender === 'female' ? 'Female Instructor' : 'Male Instructor'}
                    </span>
                    <div className="text-[var(--muted-foreground)] tabular-nums">
                      {tutor.experience}
                    </div>
                  </div>
                </div>

                <h3 className="mt-4 text-lg font-bold text-[var(--foreground)]">
                  {tutor.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-[var(--primary)]">
                  {tutor.credential}
                </p>

                <p className="mt-3 text-sm text-[var(--muted-foreground)] leading-relaxed">
                  {tutor.bio}
                </p>

                <div className="mt-4 pt-3 border-t border-[var(--border)]">
                  <p className="text-xs font-semibold text-[var(--foreground)] mb-1">
                    Subjects Taught
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                    {tutor.canTeach.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-[var(--border)] bg-white">
                <button
                  type="button"
                  onClick={() => onSelectTutorGenderForTrial(tutor.gender)}
                  className="w-full py-2.5 px-3 text-xs sm:text-sm font-semibold text-[var(--primary)] border border-[var(--primary)]/25 hover:bg-[var(--primary)] hover:text-white rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                >
                  Request Trial With {tutor.gender === 'female' ? 'Female Tutor' : 'Male Tutor'}
                </button>
              </div>
            </article>
          ))}
        </div>

        {/* Clean Expand Toggle for Full 7-Tutor Faculty */}
        {genderFilter === 'all' && filteredTutors.length > 6 && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAllTutors((prev) => !prev)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-[var(--primary)] bg-[var(--primary-tint)] hover:bg-[#E7F3EE] border border-[var(--primary)]/25 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              {showAllTutors ? (
                <>
                  <span>Show Featured 6 Tutors</span>
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>
                    View All {filteredTutors.length} Faculty Members (+{hiddenTutorCount} more)
                  </span>
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        )}

        {/* Institutional Trust & Pedagogy Row */}
        <div className="mt-12 pt-10 border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-3 gap-8">
          {TEACHING_PILLARS.map((item) => {
            const IconComponent = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center text-[var(--primary)] shrink-0">
                  <IconComponent className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--foreground)]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-[var(--muted-foreground)] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
