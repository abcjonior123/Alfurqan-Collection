import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { CustomSitePage } from '../../server/store';
import { ACADEMY_BRAND_NAME, ACADEMY_ICON_URL } from '../data/catalogData';

export type PageRoute =
  | { type: 'home' }
  | { type: 'book-trial' }
  | { type: 'live-courses' }
  | { type: 'course'; courseId: string }
  | { type: 'tutor'; slug: string }
  | { type: 'self-paced'; courseId?: string }
  | { type: 'interactive'; courseId?: string }
  | { type: 'videos' }
  | { type: 'ebooks' }
  | { type: 'blog'; articleId?: string }
  | { type: 'about' }
  | { type: 'contact' }
  | { type: 'privacy' }
  | { type: 'cookies' }
  | { type: 'terms' }
  | { type: 'disclaimer' }
  | { type: 'portal' }
  | { type: 'manager' }
  | { type: 'coordinator' }
  | { type: 'accountant' }
  | { type: 'admin' }
  | { type: 'classroom'; roomCode?: string }
  | { type: 'invoice'; invoiceId: string }
  | { type: 'custom-page'; slug: string };

interface HeaderProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onBookTrial: () => void;
  hiddenPages?: string[];
  customPages?: CustomSitePage[];
}

export default function Header({
  currentRoute,
  onNavigate,
  onBookTrial,
  hiddenPages = [],
  customPages = [],
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const hiddenSet = new Set(hiddenPages);

  const rawNavItems: { key: string; label: string; route: PageRoute; sectionId?: string }[] = [
    { key: 'live-courses', label: 'Live Courses', route: { type: 'live-courses' } },
    { key: 'self-paced', label: 'Recorded Courses', route: { type: 'self-paced' } },
    { key: 'interactive', label: 'Learning App', route: { type: 'interactive' } },
    { key: 'videos', label: 'Videos', route: { type: 'videos' } },
    { key: 'ebooks', label: 'Ebooks', route: { type: 'ebooks' } },
    { key: 'tuition', label: 'Tuition', route: { type: 'home' }, sectionId: 'tuition' },
    { key: 'blog', label: 'Blog', route: { type: 'blog' } },
  ];

  const customNavItems: { key: string; label: string; route: PageRoute; sectionId?: string }[] =
    customPages
      .filter((p) => p.visible)
      .map((p) => ({
        key: `custom-${p.slug}`,
        label: p.title,
        route: { type: 'custom-page', slug: p.slug },
      }));

  const navItems = [...rawNavItems.filter((item) => !hiddenSet.has(item.key)), ...customNavItems];

  const handleNavClick = (item: { route: PageRoute; sectionId?: string }) => {
    setMobileMenuOpen(false);
    onNavigate(item.route, item.sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[var(--background)]/95 backdrop-blur-md border-b border-[#C28E2B]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Official Alfurqan Academy Icon + Single-line Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick({ route: { type: 'home' }, sectionId: 'top' })}
          className="flex items-center gap-2.5 text-[var(--primary)] whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded-md py-1"
          aria-label={`${ACADEMY_BRAND_NAME} Home`}
        >
          <img
            src={ACADEMY_ICON_URL}
            alt={`${ACADEMY_BRAND_NAME} icon`}
            width={32}
            height={32}
            decoding="async"
            className="w-8 h-8 rounded-lg object-contain shrink-0"
          />
          <span className="text-base sm:text-lg font-bold tracking-tight text-[var(--foreground)] whitespace-nowrap shrink-0">
            {ACADEMY_BRAND_NAME}
          </span>
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden xl:flex items-center gap-4 2xl:gap-5 text-sm font-medium text-[var(--muted-foreground)]"
        >
          {navItems.map((item) => {
            const isActive =
              (item.route.type === 'live-courses' &&
                (currentRoute.type === 'live-courses' || currentRoute.type === 'course')) ||
              (item.route.type === 'self-paced' && currentRoute.type === 'self-paced') ||
              (item.route.type === 'interactive' && currentRoute.type === 'interactive') ||
              (item.route.type === 'videos' && currentRoute.type === 'videos') ||
              (item.route.type === 'ebooks' && currentRoute.type === 'ebooks') ||
              (item.route.type === 'blog' && currentRoute.type === 'blog') ||
              (item.route.type === 'custom-page' &&
                currentRoute.type === 'custom-page' &&
                currentRoute.slug === item.route.slug);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`hover:text-[var(--primary)] transition-colors duration-150 whitespace-nowrap shrink-0 relative py-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded ${
                  isActive ? 'text-[var(--primary)] font-semibold' : ''
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Portal Login + Primary Trial CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick({ route: { type: 'portal' } })}
            className={`hidden sm:inline-flex items-center justify-center px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              currentRoute.type === 'portal'
                ? 'bg-[#C28E2B] text-white border-[#C28E2B]'
                : 'text-[var(--primary)] border-[var(--primary)]/35 bg-white hover:border-[#C28E2B] hover:text-[#8C6218]'
            }`}
          >
            Portal Login
          </button>

          <button
            type="button"
            onClick={onBookTrial}
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C28E2B] focus-visible:ring-offset-2"
          >
            Book Free Trial
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[var(--border)] bg-[var(--background)] px-4 py-4 space-y-2 max-h-[calc(100dvh-4.5rem)] overflow-y-auto gold-scrollbar">
          <nav aria-label="Mobile navigation" className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item)}
                className="text-left px-3 py-2.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--secondary)] rounded-lg transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            {!hiddenSet.has('about') && (
              <button
                type="button"
                onClick={() => handleNavClick({ route: { type: 'about' } })}
                className="text-left px-3 py-2.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--secondary)] rounded-lg transition-colors cursor-pointer"
              >
                About Us
              </button>
            )}
            {!hiddenSet.has('contact') && (
              <button
                type="button"
                onClick={() => handleNavClick({ route: { type: 'contact' } })}
                className="text-left px-3 py-2.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--secondary)] rounded-lg transition-colors cursor-pointer"
              >
                Contact
              </button>
            )}
          </nav>
          <div className="pt-2 border-t border-[var(--border)] space-y-2">
            <button
              type="button"
              onClick={() => handleNavClick({ route: { type: 'portal' } })}
              className="w-full py-2.5 px-4 text-sm font-semibold text-[var(--primary)] border border-[var(--primary)]/35 bg-white rounded-lg transition-colors cursor-pointer"
            >
              Student, Teacher &amp; Parent Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onBookTrial();
              }}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg transition-colors cursor-pointer"
            >
              Book 2 Free Trial Classes
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
