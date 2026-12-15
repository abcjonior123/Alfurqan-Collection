import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  PlayCircle,
  Search,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { COURSES } from '../data/academyData';
import type { FeaturedTeacherProfile } from '../data/featuredTeachersData';
import {
  BLOG_ARTICLES,
  DEFAULT_BLOG_CATEGORIES,
  type BlogArticle,
  type BlogBlock,
  type BlogCategory,
  type BlogCategoryOption,
} from '../data/blogData';
import type { EbookItem, SelfPacedCourse } from '../data/catalogData';
import type { InteractiveCourse } from '../data/interactiveCoursesData';
import type { PageRoute } from './Header';
import { SmartBackBar } from './SmartNavigationControls';

interface BlogPageProps {
  initialArticleId?: string;
  articles?: BlogArticle[];
  blogCategories?: BlogCategoryOption[];
  selfPacedCourses?: SelfPacedCourse[];
  ebooks?: EbookItem[];
  interactiveCourses?: InteractiveCourse[];
  featuredTeachers?: FeaturedTeacherProfile[];
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onBookTrialForCourse: (courseId: string) => void;
}

export default function BlogPage({
  initialArticleId,
  articles,
  blogCategories,
  selfPacedCourses = [],
  ebooks = [],
  interactiveCourses = [],
  featuredTeachers = [],
  onNavigate,
  onBookTrialForCourse,
}: BlogPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<BlogCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const allArticles = articles && articles.length > 0 ? articles : BLOG_ARTICLES;

  const categoryTabs: { id: BlogCategory; label: string }[] = useMemo(() => {
    const base =
      blogCategories && blogCategories.length > 0
        ? blogCategories
        : DEFAULT_BLOG_CATEGORIES;
    const seen = new Set(base.map((c) => c.id));
    const extras: BlogCategoryOption[] = [];
    for (const art of allArticles) {
      if (art.category && !seen.has(art.category)) {
        seen.add(art.category);
        extras.push({ id: art.category, label: art.categoryLabel || art.category });
      }
    }
    return [{ id: 'all', label: 'All Articles' }, ...base, ...extras];
  }, [blogCategories, allArticles]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [initialArticleId]);

  const activeArticle: BlogArticle | undefined = useMemo(
    () =>
      initialArticleId
        ? allArticles.find((a) => a.id === initialArticleId || a.slug === initialArticleId)
        : undefined,
    [initialArticleId, allArticles]
  );

  // Inject clean Article & FAQPage JSON-LD schema into <head> when viewing an article
  useEffect(() => {
    const existing = document.getElementById('afq-blog-jsonld');
    if (!activeArticle) {
      existing?.remove();
      return;
    }

    const articleSchema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: activeArticle.seoTitle || activeArticle.title,
      description: activeArticle.seoDescription,
      author: {
        '@type': 'Person',
        name: activeArticle.author,
      },
      publisher: {
        '@type': 'Organization',
        name: 'Alfurqan Academy',
      },
      keywords: activeArticle.seoKeywords || activeArticle.focusKeyword || activeArticle.categoryLabel,
    };
    if (activeArticle.canonicalUrl) {
      articleSchema.mainEntityOfPage = activeArticle.canonicalUrl;
    }
    if (activeArticle.ogImageUrl) {
      articleSchema.image = activeArticle.ogImageUrl;
    }

    const graphs: Record<string, unknown>[] = [articleSchema];
    if (activeArticle.faqItems && activeArticle.faqItems.length > 0) {
      graphs.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: activeArticle.faqItems.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      });
    }

    const script =
      (existing as HTMLScriptElement | null) || document.createElement('script');
    script.id = 'afq-blog-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(graphs.length === 1 ? graphs[0] : graphs);
    if (!existing) document.head.appendChild(script);

    return () => {
      document.getElementById('afq-blog-jsonld')?.remove();
    };
  }, [activeArticle]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allArticles.filter((article) => {
      const matchesCategory =
        selectedCategory === 'all' || article.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.excerpt.toLowerCase().includes(q) ||
        article.categoryLabel.toLowerCase().includes(q) ||
        article.author.toLowerCase().includes(q) ||
        (article.focusKeyword || '').toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery, allArticles]);

  const renderEmbeddedPromoBlock = (block: BlogBlock, fallbackCourseId: string) => {
    if (block.type === 'live-course') {
      const course =
        COURSES.find((c) => c.id === block.targetId) ||
        COURSES.find((c) => c.id === fallbackCourseId) ||
        COURSES[0];
      return (
        <div
          key={block.id}
          className="rounded-2xl border border-[#C28E2B]/50 bg-[#FFFDF7] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6218]">
              Live 1-on-1 Program · {course.format}
            </p>
            <h3 className="text-lg font-bold text-[var(--foreground)]">
              {block.customHeading || course.title}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
              {block.customNote || course.description}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onBookTrialForCourse(course.id)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
            >
              Book 2 Free Trials
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'course', courseId: course.id })}
              className="px-3.5 py-2 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/35 rounded-xl hover:bg-[var(--primary-tint)] cursor-pointer whitespace-nowrap"
            >
              View Details
            </button>
          </div>
        </div>
      );
    }

    if (block.type === 'recorded-course') {
      const rec =
        selfPacedCourses.find((c) => c.id === block.targetId) || selfPacedCourses[0];
      if (!rec) return null;
      return (
        <div
          key={block.id}
          className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary-tint)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)] inline-flex items-center gap-1.5">
              <PlayCircle className="w-3.5 h-3.5" />
              Pre-Recorded Self-Paced Course · {rec.lessons.length} Lessons
            </p>
            <h3 className="text-lg font-bold text-[var(--foreground)]">
              {block.customHeading || rec.title}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
              {block.customNote || rec.shortDescription}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'self-paced', courseId: rec.id })}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>Open Recorded Course ({rec.priceUsd === 0 ? 'Free' : `$${rec.priceUsd}`})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      );
    }

    if (block.type === 'ebook') {
      const eb = ebooks.find((e) => e.id === block.targetId) || ebooks[0];
      if (!eb) return null;
      return (
        <div
          key={block.id}
          className="rounded-2xl border border-[#C28E2B]/40 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6218] inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Printable Study Workbook PDF · {eb.pagesCount} Pages
            </p>
            <h3 className="text-lg font-bold text-[var(--foreground)]">
              {block.customHeading || eb.title}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
              {block.customNote || eb.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'ebooks' })}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>Get Ebook ({eb.priceUsd === 0 ? 'Free PDF' : `$${eb.priceUsd}`})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      );
    }

    if (block.type === 'interactive-course') {
      const ic =
        interactiveCourses.find((c) => c.id === block.targetId) ||
        interactiveCourses[0];
      if (!ic) return null;
      return (
        <div
          key={block.id}
          className="rounded-2xl border border-[var(--primary)] bg-[var(--primary)] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Interactive Learning App · Free Starter Lessons
            </p>
            <h3 className="text-lg font-bold">
              {block.customHeading || ic.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#E6EFEA]">
              {block.customNote || ic.summary}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'interactive', courseId: ic.id })}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>Launch Learning App</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      );
    }

    if (block.type === 'teacher-card') {
      const teacher =
        featuredTeachers.find(
          (t) => t.id === block.targetId || t.slug === block.targetId
        ) || featuredTeachers[0];
      if (!teacher) return null;
      return renderTeacherSpotlightCard(
        teacher,
        block.id,
        block.customHeading,
        block.customNote
      );
    }

    return null;
  };

  const renderTeacherSpotlightCard = (
    teacher: FeaturedTeacherProfile,
    keyId: string,
    customHeading?: string,
    customNote?: string
  ) => (
    <div
      key={keyId}
      className={`rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 ${
        teacher.isFounder
          ? 'bg-[#0B3B2E] text-white border-[#C28E2B] shadow-elegant'
          : 'bg-white text-[var(--foreground)] border-[#C28E2B]/50 shadow-sm'
      }`}
    >
      <div className="flex items-start gap-4">
        {teacher.photoUrl ? (
          <img
            src={teacher.photoUrl}
            alt={teacher.name}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-[#C28E2B]/60 shrink-0"
          />
        ) : (
          <div
            className={`w-16 h-16 rounded-2xl font-bold text-lg flex items-center justify-center shrink-0 ${
              teacher.isFounder
                ? 'bg-[#08261E] text-[#F5D68E] border border-[#F5D68E]/50'
                : 'bg-[var(--primary)] text-[#F5D68E]'
            }`}
          >
            {teacher.initials}
          </div>
        )}
        <div className="space-y-1.5">
          <p
            className={`text-[11px] font-bold uppercase tracking-wider ${
              teacher.isFounder ? 'text-[#F5D68E]' : 'text-[#8C6218]'
            }`}
          >
            {teacher.isFounder ? 'Study Directly With the Founder' : 'Featured 1-on-1 Scholar'} ·{' '}
            {teacher.title}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {customHeading || teacher.name}
          </h3>
          <p
            className={`text-xs sm:text-sm leading-relaxed ${
              teacher.isFounder ? 'text-white/85' : 'text-[var(--muted-foreground)]'
            }`}
          >
            {customNote || teacher.specialties.join(' · ')}
          </p>
          <div
            className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums ${
              teacher.isFounder ? 'text-[#F5D68E]' : 'text-[var(--primary)]'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              {teacher.yearsExperience}+ Yrs Experience
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              {teacher.studentsTaught}+ Students
            </span>
            <span className="inline-flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              {teacher.rating.toFixed(2)} ({teacher.reviewCount})
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate({ type: 'tutor', slug: teacher.slug })}
          className={`px-5 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
            teacher.isFounder
              ? 'bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E]'
              : 'bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white'
          }`}
        >
          {teacher.isFounder ? 'Book Free Trial With Founder →' : 'View Profile & Book Trial →'}
        </button>
      </div>
    </div>
  );

  const renderParagraphWithShortcodes = (para: string, keyPrefix: string) => {
    const match = /\[\[teacher:([a-zA-Z0-9_-]+)\]\]/.exec(para);
    if (!match) {
      return (
        <p key={keyPrefix} className="text-sm sm:text-base text-[#374151] leading-relaxed">
          {para}
        </p>
      );
    }
    const cleanText = para.replace(match[0], '').trim();
    const targetKey = match[1].toLowerCase();
    const matchedTeacher = featuredTeachers.find(
      (t) => t.id.toLowerCase() === targetKey || t.slug.toLowerCase() === targetKey
    );
    return (
      <div key={keyPrefix} className="space-y-4">
        {cleanText && (
          <p className="text-sm sm:text-base text-[#374151] leading-relaxed">{cleanText}</p>
        )}
        {matchedTeacher &&
          renderTeacherSpotlightCard(matchedTeacher, `${keyPrefix}-sc-${matchedTeacher.id}`)}
      </div>
    );
  };

  if (activeArticle) {
    const relatedCourse =
      COURSES.find((c) => c.id === activeArticle.relatedCourseId) ?? COURSES[0];
    const otherArticles = allArticles
      .filter((a) => a.id !== activeArticle.id)
      .slice(0, 3);

    const hasCustomBlocks =
      Array.isArray(activeArticle.blocks) && activeArticle.blocks.length > 0;

    return (
      <div className="bg-[var(--background)]">
        {/* Article Hero Header */}
        <section className="bg-white border-b border-[var(--border)] pt-8 pb-12 lg:pt-12 lg:pb-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <SmartBackBar
              label="Back to All Articles"
              onBack={() => onNavigate({ type: 'blog' })}
            />

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-medium text-[#8C6218]">
              <span>{activeArticle.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{activeArticle.readTime}</span>
              <span aria-hidden="true">·</span>
              <span>{activeArticle.publishedAt}</span>
              {activeArticle.focusKeyword && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Topic: {activeArticle.focusKeyword}</span>
                </>
              )}
            </div>

            <h1
              className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--foreground)] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {activeArticle.title}
            </h1>

            <p className="mt-3 text-sm text-[var(--muted-foreground)]">
              By {activeArticle.author}
            </p>

            <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--background)] px-6 py-5">
              <p
                lang="ar"
                className="font-uthmani text-2xl sm:text-3xl text-[var(--primary)] text-right"
              >
                {activeArticle.arabicAccent}
              </p>
            </div>

            <p className="mt-6 text-base sm:text-lg text-[#374151] leading-relaxed">
              {activeArticle.excerpt}
            </p>
          </div>
        </section>

        {/* Article Body (Modular Drag-and-Drop Blocks OR Legacy Sections) */}
        <section className="py-12 lg:py-16 border-b border-[var(--border)]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            {hasCustomBlocks ? (
              <div className="space-y-6">
                {activeArticle.blocks!.map((block) => {
                  if (block.type === 'section') {
                    return (
                      <article
                        key={block.id}
                        className="rounded-2xl border border-[var(--border)] bg-white p-7 sm:p-9 space-y-3.5"
                      >
                        {block.heading && (
                          <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)]">
                            {block.heading}
                          </h2>
                        )}
                        {(block.paragraphs || []).map((para, idx) =>
                          renderParagraphWithShortcodes(para, `${block.id}-p-${idx}`)
                        )}
                        {block.bullets && block.bullets.length > 0 && (
                          <ul className="pt-2 space-y-2.5">
                            {block.bullets.map((bullet, bIdx) => (
                              <li
                                key={bIdx}
                                className="flex items-start gap-2.5 text-sm sm:text-base text-[#374151]"
                              >
                                <CheckCircle2
                                  className="w-4 h-4 text-[var(--primary)] shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    );
                  }
                  return renderEmbeddedPromoBlock(block, relatedCourse.id);
                })}
              </div>
            ) : (
              <article className="rounded-2xl border border-[var(--border)] bg-white p-7 sm:p-10 space-y-8">
                {activeArticle.sections.map((section, sIdx) => (
                  <div key={section.heading} className="space-y-3.5">
                    <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)]">
                      {section.heading}
                    </h2>
                    {section.paragraphs.map((para, pIdx) =>
                      renderParagraphWithShortcodes(para, `sec-${sIdx}-p-${pIdx}`)
                    )}
                    {section.bullets && section.bullets.length > 0 && (
                      <ul className="pt-2 space-y-2.5">
                        {section.bullets.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex items-start gap-2.5 text-sm sm:text-base text-[#374151]"
                          >
                            <CheckCircle2
                              className="w-4 h-4 text-[var(--primary)] shrink-0 mt-1"
                              aria-hidden="true"
                            />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </article>
            )}

            {/* Pinned Article Featured Teacher / Founder Spotlight Card (when selected or auto-matched to author) */}
            {(() => {
              const pinnedTeacher = activeArticle.featuredTeacherId
                ? featuredTeachers.find(
                    (t) =>
                      t.id === activeArticle.featuredTeacherId ||
                      t.slug === activeArticle.featuredTeacherId
                  )
                : featuredTeachers.find((t) =>
                    activeArticle.author.toLowerCase().includes(t.name.toLowerCase())
                  );
              const alreadyInlineBlock = activeArticle.blocks?.some(
                (b) => b.type === 'teacher-card' && b.targetId === pinnedTeacher?.id
              );
              if (!pinnedTeacher || alreadyInlineBlock) return null;
              return renderTeacherSpotlightCard(
                pinnedTeacher,
                `pinned-teacher-${pinnedTeacher.id}`
              );
            })()}

            {/* Article SEO FAQ Section */}
            {activeArticle.faqItems && activeArticle.faqItems.length > 0 && (
              <div className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8C6218]">
                    Frequently Asked Questions
                  </p>
                  <h2 className="text-xl font-bold text-[var(--foreground)]">
                    Common Questions About This Guide
                  </h2>
                </div>
                <div className="divide-y divide-[var(--border)]">
                  {activeArticle.faqItems.map((faq, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={idx} className="py-3.5">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          className="w-full flex items-center justify-between gap-4 text-left font-bold text-sm sm:text-base text-[var(--foreground)] cursor-pointer"
                        >
                          <span>{faq.question}</span>
                          <ChevronDown
                            className={`w-4 h-4 text-[var(--primary)] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <p className="mt-2 text-sm text-[#374151] leading-relaxed">
                            {faq.answer}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Related Course Conversion Banner */}
            <div className="rounded-2xl bg-[var(--primary)] text-white p-7 sm:p-9 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <p className="text-xs font-semibold text-[#F5D68E]">
                  Recommended Course · {relatedCourse.format}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-white">
                  Study {relatedCourse.title} 1-on-1 Online
                </h2>
                <p className="text-sm text-white/85 leading-relaxed">
                  {relatedCourse.heroSubheadline}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onBookTrialForCourse(relatedCourse.id)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Book 2 Free Trials</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ type: 'course', courseId: relatedCourse.id })
                  }
                  className="inline-flex items-center justify-center px-5 py-2.5 text-xs sm:text-sm font-semibold text-white border border-white/30 hover:bg-white/10 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  View Course Syllabus
                </button>
              </div>
            </div>

            {/* Continue Reading Strip */}
            <div className="pt-4">
              <h2 className="text-lg font-bold text-[var(--foreground)] mb-4">
                Continue Reading
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {otherArticles.map((next) => (
                  <button
                    key={next.id}
                    type="button"
                    onClick={() => onNavigate({ type: 'blog', articleId: next.id })}
                    className="text-left rounded-2xl border border-[var(--border)] bg-white p-5 hover:border-[var(--primary)]/50 transition-colors flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#8C6218]">
                        {next.categoryLabel} · {next.readTime}
                      </p>
                      <h3 className="mt-2 text-base font-bold text-[var(--foreground)] leading-snug">
                        {next.title}
                      </h3>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
                      <span>Read Article</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="bg-[var(--background)]">
      {/* Blog Index Hero */}
      <section className="bg-white border-b border-[var(--border)] pt-8 pb-12 lg:pt-12 lg:pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SmartBackBar
            label="Back to Home"
            onBack={() => onNavigate({ type: 'home' }, 'top')}
          />

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
                Alfurqan Academy Journal
              </p>
              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--primary)]"
                style={{ textWrap: 'balance' }}
              >
                Islamic, Quran &amp;{' '}
                <span className="text-[var(--gold-heading)]">Arabic Learning Guides</span>
              </h1>
              <p className="mt-3 text-base sm:text-lg text-[var(--muted-foreground)] leading-relaxed">
                Practical articles on Fiqh, Noorani Qaida timelines, Tajweed rules for
                Salah, Hifz scheduling alongside school, and understanding Quranic Arabic.
              </p>
            </div>

            <div className="w-full lg:w-80">
              <label htmlFor="blog-search" className="sr-only">
                Search blog articles
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="blog-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Fiqh, Tajweed, Hifz, Arabic..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>
            </div>
          </div>

          {/* Dynamic Category Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Filter articles by topic"
            className="mt-8 flex flex-wrap gap-2"
          >
            {categoryTabs.map((category) => {
              const isSelected = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Articles Grid */}
      <section className="py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {filteredArticles.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-white p-10 text-center space-y-4">
              <BookOpen
                className="w-8 h-8 text-[var(--primary)] mx-auto"
                aria-hidden="true"
              />
              <h2 className="text-xl font-bold text-[var(--foreground)]">
                No articles matched &ldquo;{searchQuery}&rdquo;
              </h2>
              <p className="text-sm text-[var(--muted-foreground)]">
                Try clearing your search or switching back to All Articles.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredArticles.map((article) => (
                <article
                  key={article.id}
                  className="rounded-2xl border border-[var(--border)] bg-white p-6 flex flex-col justify-between hover:border-[var(--primary)]/50 transition-colors"
                >
                  <div>
                    <div className="pb-4 mb-4 border-b border-[var(--border)]">
                      <p
                        lang="ar"
                        className="font-uthmani text-xl text-[var(--primary)] text-right truncate"
                      >
                        {article.arabicAccent}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#8C6218]">
                      <span>{article.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{article.readTime}</span>
                      <span aria-hidden="true">·</span>
                      <span>{article.publishedAt}</span>
                    </div>

                    <h2 className="mt-2.5 text-lg sm:text-xl font-bold text-[var(--foreground)] leading-snug">
                      {article.title}
                    </h2>

                    <p className="mt-2.5 text-sm text-[var(--muted-foreground)] leading-relaxed">
                      {article.excerpt}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[var(--border)] flex items-center justify-between gap-3">
                    <span className="text-xs text-[var(--muted-foreground)] truncate">
                      {article.author.split('·')[0].trim()}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({ type: 'blog', articleId: article.id })
                      }
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] hover:text-[var(--primary-deep)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Read Article</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Bottom Free Trial Invitation */}
          <div className="mt-14 rounded-2xl bg-[var(--primary)] text-white p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#F5D68E]">
                Live 1-on-1 Classes · Plans from $35/Month
              </p>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold text-white">
                Turn Reading Into Consistent Family Practice
              </h2>
              <p className="mt-2 text-sm sm:text-base text-white/85">
                Start with 2 free evaluation classes via Zoom, Teams, or Google Meet with
                an English-fluent male or female tutor.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onBookTrialForCourse('quran-reading')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Book 2 Free Trials</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
