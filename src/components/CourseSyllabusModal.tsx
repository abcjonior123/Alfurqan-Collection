import { BookOpen, Check, Clock, Users, X } from 'lucide-react';
import { useEffect } from 'react';
import type { CourseItem } from '../data/academyData';

interface CourseSyllabusModalProps {
  course: CourseItem | null;
  instructorName?: string;
  onClose: () => void;
  onBookTrial?: () => void;
  zIndexClass?: string;
}

export default function CourseSyllabusModal({
  course,
  instructorName,
  onClose,
  onBookTrial,
  zIndexClass = 'z-[60]',
}: CourseSyllabusModalProps) {
  useEffect(() => {
    if (!course) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [course, onClose]);

  if (!course) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${course.title} Syllabus`}
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-black/65 backdrop-blur-xs p-2.5 sm:p-4 overflow-y-auto`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl sm:rounded-3xl border border-[#C28E2B]/55 bg-white shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#0B3B2E] text-white px-5 py-4 sm:px-6 sm:py-5 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
              <span>Course Syllabus</span>
              {instructorName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Taught by {instructorName}</span>
                </>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
              <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                {course.title}
              </h3>
              <span lang="ar" className="font-uthmani text-xl text-[#F5D68E]">
                {course.arabicTitle}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close course syllabus popup"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 overflow-y-auto">
          {/* Quick Info Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-[var(--border)] bg-[#FAF7EF] p-4 text-xs">
            <div className="flex items-start gap-2">
              <Users className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-semibold text-[var(--foreground)]">Ideal Students</div>
                <div className="text-[var(--muted-foreground)] mt-0.5">{course.audience}</div>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-[#8C6218] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-semibold text-[var(--foreground)]">Pacing &amp; Format</div>
                <div className="text-[var(--muted-foreground)] mt-0.5">{course.durationNote}</div>
              </div>
            </div>
          </div>

          {/* Overview & Learning Outcome */}
          <div className="space-y-3">
            <p className="text-sm text-[#374151] leading-relaxed">{course.description}</p>
            <div className="rounded-xl border border-[var(--primary)]/20 bg-[var(--primary-tint)] px-4 py-3 text-xs sm:text-sm font-semibold text-[var(--primary)]">
              Target Outcome: {course.outcome}
            </div>
          </div>

          {/* Key Highlights */}
          <div>
            <h4 className="text-sm font-bold text-[var(--foreground)] mb-2.5">
              Core Learning Milestones
            </h4>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-[#374151]">
              {course.highlights.map((hl) => (
                <li key={hl} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{hl}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Structured Modules */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              <h4 className="text-sm font-bold text-[var(--foreground)]">
                Detailed Curriculum Breakdown ({course.modules.length} Modules)
              </h4>
            </div>
            <div className="space-y-3">
              {course.modules.map((mod, idx) => (
                <div
                  key={mod.title}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4"
                >
                  <h5 className="text-sm font-bold text-[var(--foreground)]">
                    <span className="text-[#8C6218] tabular-nums mr-1.5">0{idx + 1}.</span>
                    {mod.title}
                  </h5>
                  <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-[var(--muted-foreground)]">
                    {mod.topics.map((topic) => (
                      <li key={topic} className="flex items-start gap-2">
                        <span className="text-[#C28E2B] font-bold" aria-hidden="true">
                          •
                        </span>
                        <span>{topic}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-[var(--border)] bg-[#FAF7EF] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-[var(--muted-foreground)]">
            {instructorName
              ? `1-on-1 syllabus taught personally by ${instructorName}`
              : 'Live 1-on-1 Digital Pen Tablet instruction'}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--foreground)] bg-white border border-[var(--border)] hover:bg-[var(--secondary)] rounded-xl cursor-pointer"
            >
              Close
            </button>
            {onBookTrial && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBookTrial();
                }}
                className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
              >
                Book Free Trial Class →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
