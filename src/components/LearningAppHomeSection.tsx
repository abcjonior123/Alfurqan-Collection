import {
  ArrowRight,
  Headphones,
  Layers,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { InteractiveCourse } from '../data/interactiveCoursesData';

interface LearningAppHomeSectionProps {
  courses: InteractiveCourse[];
  onOpenLearningApp: () => void;
  onOpenCourse: (courseId: string) => void;
}

export default function LearningAppHomeSection({
  courses,
  onOpenLearningApp,
  onOpenCourse,
}: LearningAppHomeSectionProps) {
  if (courses.length === 0) return null;

  const gridColsClass =
    courses.length === 1
      ? 'grid-cols-1 max-w-4xl'
      : courses.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <section
      id="learning-app"
      className="py-16 lg:py-20 bg-[#FFFDF7] border-b border-[var(--border)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header + Main App CTA */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#C28E2B]/25">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold text-[#8C6218] inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#C28E2B]" aria-hidden="true" />
              <span>Interactive Mobile-Style Learning App</span>
            </p>
            <h2
              className="mt-1.5 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--foreground)]"
              style={{ textWrap: 'balance' }}
            >
              Interactive Courses with{' '}
              <span className="text-[var(--gold-heading)]">Voice, Pictures &amp; Level Roadmaps</span>
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              Practice step by step like a dedicated language app—with illustrated scene
              cards, age-matched Arabic voice audio, Al-Noor Family dialogues, speaking checks,
              and 200-level roadmaps. Start Levels 1–3 free anytime.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenLearningApp}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-auto shadow-elegant"
          >
            <span>Open Learning App</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Clean Responsive Showcase Grid */}
        <div className={`mt-8 grid ${gridColsClass} gap-5 items-stretch`}>
          {courses.map((course) => {
            const totalLevels = course.totalLevelsCount ?? (course.levels?.length || 0);
            const freeLessonsCount =
              course.freeLessonsCount ??
              (course.levels || []).reduce(
                (acc, lvl) => acc + (lvl.lessons || []).filter((l) => l.isFree).length,
                0
              );
            return (
              <article
                key={course.id}
                className="rounded-2xl border border-[#C28E2B]/45 bg-gradient-to-br from-[#0B3B2E] to-[#145443] text-white p-6 flex flex-col justify-between shadow-elegant"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-3 pb-3.5 border-b border-white/15">
                    <span className="text-xs font-semibold text-[#F5D68E]">
                      {course.category || 'Interactive App'}
                    </span>
                    <span lang="ar" className="font-naskh text-xl text-[#F5D68E]">
                      {course.arabicTitle}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-white/80 tabular-nums">
                    <span>{totalLevels} Interactive Levels</span>
                    <span aria-hidden="true" className="text-[#F5D68E]">
                      ·
                    </span>
                    <span>
                      {course.comingSoon
                        ? 'Upcoming · Launching Soon'
                        : freeLessonsCount > 0
                        ? `${freeLessonsCount} Free Starter Lessons`
                        : 'Levels 1–3 Free'}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-xl font-bold text-white leading-snug">
                    {course.title}
                  </h3>

                  <p className="mt-2 text-xs sm:text-sm text-white/85 leading-relaxed line-clamp-3">
                    {course.summary}
                  </p>

                  <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#F5D68E]">
                    <span className="inline-flex items-center gap-1">
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Arabic Audio</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Picture Flashcards</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Family Dialogues</span>
                    </span>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-white/15 flex items-center justify-between gap-3">
                  <span className="text-xs text-white/75 truncate">
                    {course.comingSoon ? 'Coming Soon' : course.badgeText}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenCourse(course.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-lg cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span>{course.comingSoon ? 'Launching Soon' : 'Start Roadmap'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
